import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calculateLoanInterest } from '../../src/core/debt/interest';
import type { LoanInterestInput, LoanInterestResult } from '../../src/core/types';
import { daysBetween } from '../../src/core/date/civil';
import { loadVectorFixtures, type DebtInterestVector } from '../../src/tests-support/vector-loader';

const propertyOptions = { numRuns: 100, seed: 60060 };

function interestInput(overrides: Partial<LoanInterestInput> = {}): LoanInterestInput {
  return {
    openingBalance: 100_000_000n,
    fromDate: '2027-01-01',
    toDate: '2027-02-01',
    annualRate: 900n,
    rateChanges: [],
    ...overrides,
  };
}

function requireInterest(input: LoanInterestInput): LoanInterestResult {
  const outcome = calculateLoanInterest(input);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error(outcome.reason ?? 'Expected ACT/365 interest calculation to succeed.');
  }
  return outcome.result;
}

describe('calculateLoanInterest', () => {
  it('reproduces TV-15 with exact paise rounding', () => {
    const vector = loadVectorFixtures().find(
      (fixture): fixture is DebtInterestVector => fixture.kind === 'debt-interest',
    );
    if (vector === undefined) throw new Error('Expected TV-15 in the vector fixtures.');
    const result = requireInterest(
      interestInput({
        openingBalance: BigInt(vector.input.principalPaise),
        annualRate: BigInt(vector.input.annualRateBps),
      }),
    );

    expect(daysBetween('2027-01-01', '2027-02-01')).toBe(BigInt(vector.input.days));
    expect(result.totalInterest.toString()).toBe(vector.expected.interestPaise);
    expect(result.segments).toEqual([
      {
        from: '2027-01-01',
        to: '2027-02-01',
        annualRate: 900n,
        days: 31n,
        interest: 764_384n,
      },
    ]);
  });

  it('uses the fixed 365-day denominator across a leap-year span', () => {
    const result = requireInterest(
      interestInput({ fromDate: '2024-01-01', toDate: '2025-01-01' }),
    );

    expect(result.segments[0]?.days).toBe(366n);
    expect(result.totalInterest).toBe(9_024_658n);
  });

  it('splits interest at effective rate-change dates and rounds each segment', () => {
    const result = requireInterest(
      interestInput({
        fromDate: '2026-01-01',
        toDate: '2026-01-31',
        rateChanges: [{ from: '2026-01-11', annualRate: 1_000n }],
      }),
    );

    expect(result.segments.map(({ days, annualRate, interest }) => ({ days, annualRate, interest }))).toEqual([
      { days: 10n, annualRate: 900n, interest: 246_575n },
      { days: 20n, annualRate: 1_000n, interest: 547_945n },
    ]);
    expect(result.totalInterest).toBe(794_520n);
  });

  it('sorts changes, uses the latest prior rate at the period start, and ignores changes at or after the end', () => {
    const result = requireInterest(
      interestInput({
        fromDate: '2026-01-11',
        toDate: '2026-01-31',
        rateChanges: [
          { from: '2026-01-31', annualRate: 1_200n },
          { from: '2026-01-11', annualRate: 1_100n },
          { from: '2026-01-01', annualRate: 1_000n },
        ],
      }),
    );

    expect(result.segments).toEqual([
      {
        from: '2026-01-11',
        to: '2026-01-31',
        annualRate: 1_100n,
        days: 20n,
        interest: 602_740n,
      },
    ]);
  });

  it('returns deterministic audit steps and verified R-301 provenance', () => {
    const first = calculateLoanInterest(interestInput());
    const second = calculateLoanInterest(interestInput());

    expect(first).toEqual(second);
    expect(first.auditSteps.map((step) => step.stepId)).toEqual([
      'DEBT.INTEREST.SEGMENT',
      'DEBT.INTEREST.TOTAL',
    ]);
    expect(first.auditSteps.every((step) => step.ruleId === 'R-301' && step.verified)).toBe(true);
  });

  it('returns zero interest and an audit total for a zero-day period', () => {
    const outcome = calculateLoanInterest(
      interestInput({ fromDate: '2027-01-01', toDate: '2027-01-01' }),
    );

    expect(outcome.status).toBe('OK');
    expect(outcome.result?.segments).toEqual([]);
    expect(outcome.result?.totalInterest).toBe(0n);
    expect(outcome.auditSteps).toHaveLength(1);
  });

  it('rejects invalid date ranges, rates, balances, and duplicate change dates', () => {
    const cases = [
      interestInput({ fromDate: '2027-02-01', toDate: '2027-01-01' }),
      interestInput({ fromDate: '2027-02-30' }),
      interestInput({ openingBalance: -1n }),
      interestInput({ annualRate: -1n }),
      interestInput({ rateChanges: [{ from: '2027-01-15', annualRate: -1n }] }),
      interestInput({
        rateChanges: [
          { from: '2027-01-15', annualRate: 900n },
          { from: '2027-01-15', annualRate: 1_000n },
        ],
      }),
      interestInput({ rateChanges: [{ from: 'not-a-date', annualRate: 900n }] }),
    ];

    for (const input of cases) {
      const outcome = calculateLoanInterest(input);
      expect(outcome.status).toBe('UNSUPPORTED');
      expect(outcome.reason).toBeDefined();
      expect(outcome.auditSteps).toEqual([]);
    }
  });

  it('is invariant to rate-change input order', () => {
    const rateChanges = [
      { from: '2026-01-20', annualRate: 1_100n },
      { from: '2026-01-11', annualRate: 1_000n },
      { from: '2026-01-01', annualRate: 950n },
    ];
    const input = interestInput({ fromDate: '2026-01-01', toDate: '2026-01-31', rateChanges });
    const expected = calculateLoanInterest(input);
    const permutations = [
      rateChanges,
      [rateChanges[0]!, rateChanges[2]!, rateChanges[1]!],
      [rateChanges[1]!, rateChanges[0]!, rateChanges[2]!],
      [rateChanges[1]!, rateChanges[2]!, rateChanges[0]!],
      [rateChanges[2]!, rateChanges[0]!, rateChanges[1]!],
      [rateChanges[2]!, rateChanges[1]!, rateChanges[0]!],
    ];

    fc.assert(
      fc.property(fc.constantFrom(...permutations), (permutedChanges) => {
        expect(calculateLoanInterest({ ...input, rateChanges: permutedChanges })).toEqual(expected);
        return true;
      }),
      propertyOptions,
    );
  });
});
