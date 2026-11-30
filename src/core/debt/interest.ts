import { AuditBuilder } from '../audit/builder';
import { daysBetween } from '../date/civil';
import { divRoundHalfEven } from '../math/round';
import type {
  AuditStep,
  LoanInterestInput,
  LoanInterestResult,
  LoanInterestSegment,
  LoanRateChange,
  Paise,
  Result,
} from '../types';

const BPS_DENOMINATOR = 10_000n;
const ACT_365_DENOMINATOR = BPS_DENOMINATOR * 365n;

function unsupported(reason: string): Result<LoanInterestResult> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

function compareRateChanges(
  left: LoanRateChange,
  right: LoanRateChange,
) {
  if (left.from !== right.from) return left.from < right.from ? -1 : 1;
  return left.annualRate < right.annualRate ? -1 : left.annualRate > right.annualRate ? 1 : 0;
}

function interestSegmentAudit(
  segment: LoanInterestSegment,
  openingBalancePaise: Paise,
): AuditStep {
  return {
    stepId: 'DEBT.INTEREST.SEGMENT',
    ruleId: 'R-301',
    statuteRef: null,
    description: 'Calculate ACT/365 interest for one constant-rate civil-date segment.',
    inputs: {
      fromDate: segment.from,
      toDate: segment.to,
      openingBalancePaise: openingBalancePaise.toString(),
      annualRateBps: segment.annualRate.toString(),
      days: segment.days.toString(),
    },
    formula: 'divRoundHalfEven(openingBalancePaise * annualRateBps * days, 10000 * 365)',
    result: segment.interest.toString(),
    verified: true,
  };
}

export function calculateLoanInterest(input: LoanInterestInput): Result<LoanInterestResult> {
  if (input.openingBalance < 0n) {
    return unsupported('Opening balance must be non-negative.');
  }
  if (input.annualRate < 0n) {
    return unsupported('Annual rate must be non-negative.');
  }

  let periodDays: bigint;
  try {
    periodDays = daysBetween(input.fromDate, input.toDate);
  } catch (error) {
    if (error instanceof RangeError) return unsupported('Interest dates must be valid ISO civil dates.');
    throw error;
  }
  if (periodDays < 0n) {
    return unsupported('Interest end date must not precede its start date.');
  }

  for (const change of input.rateChanges) {
    if (change.annualRate < 0n) {
      return unsupported('Rate changes must use non-negative annual rates.');
    }
    try {
      daysBetween(input.fromDate, change.from);
    } catch (error) {
      if (error instanceof RangeError) {
        return unsupported('Rate-change dates must be valid ISO civil dates.');
      }
      throw error;
    }
  }

  const rateChanges = [...input.rateChanges].sort(compareRateChanges);
  for (let index = 1; index < rateChanges.length; index += 1) {
    const previousChange = rateChanges[index - 1];
    const change = rateChanges[index];
    if (previousChange !== undefined && change !== undefined && previousChange.from === change.from) {
      return unsupported(`Multiple rate changes share ${change.from}.`);
    }
  }

  let annualRate = input.annualRate;
  let cursor = input.fromDate;
  const segments: LoanInterestResult['segments'] = [];
  for (const change of rateChanges) {
    if (change.from <= input.fromDate) {
      annualRate = change.annualRate;
      continue;
    }
    if (change.from >= input.toDate) break;

    const days = daysBetween(cursor, change.from);
    segments.push({
      from: cursor,
      to: change.from,
      annualRate,
      days,
      interest: divRoundHalfEven(
        input.openingBalance * annualRate * days,
        ACT_365_DENOMINATOR,
      ),
    });
    cursor = change.from;
    annualRate = change.annualRate;
  }

  if (cursor < input.toDate) {
    const days = daysBetween(cursor, input.toDate);
    segments.push({
      from: cursor,
      to: input.toDate,
      annualRate,
      days,
      interest: divRoundHalfEven(
        input.openingBalance * annualRate * days,
        ACT_365_DENOMINATOR,
      ),
    });
  }

  const totalInterest = segments.reduce((sum, segment) => sum + segment.interest, 0n);
  const auditBuilder = new AuditBuilder();
  for (const segment of segments) {
    auditBuilder.addStep(interestSegmentAudit(segment, input.openingBalance));
  }
  auditBuilder.addStep({
    stepId: 'DEBT.INTEREST.TOTAL',
    ruleId: 'R-301',
    statuteRef: null,
    description: 'Sum half-even-rounded interest across the period’s constant-rate segments.',
    inputs: {
      fromDate: input.fromDate,
      toDate: input.toDate,
      openingBalancePaise: input.openingBalance.toString(),
      periodDays: periodDays.toString(),
      segmentCount: segments.length.toString(),
    },
    formula: 'totalInterest = sum(segment interest)',
    result: totalInterest.toString(),
    verified: true,
  });

  return {
    status: 'OK',
    result: { segments, totalInterest },
    auditSteps: auditBuilder.build(),
  };
}
