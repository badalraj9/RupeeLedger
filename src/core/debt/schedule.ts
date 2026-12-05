import { AuditBuilder } from '../audit/builder';
import { addMonths, daysFromCivil } from '../date/civil';
import { divRoundHalfEven } from '../math/round';
import type { IsoDate, Loan, LoanPrepayment, LoanSchedule, Paise, Result } from '../types';
import { calculateLoanInterest } from './interest';

const MONTHLY_RATE_DENOMINATOR = 10_000n * 12n;

function unsupported<T>(reason: string): Result<T> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

export function calculateEmi(
  loan: Pick<Loan, 'principal' | 'annualRate' | 'tenureMonths'>,
): Result<Paise> {
  if (loan.principal < 0n || loan.annualRate < 0n || loan.tenureMonths <= 0n) {
    return unsupported('Principal and annual rate must be non-negative; tenure must be positive.');
  }

  // R-302: keep the monthly rate rational and round only the final EMI to paise.
  let emiPaise: Paise;
  if (loan.annualRate === 0n) {
    emiPaise = divRoundHalfEven(loan.principal, loan.tenureMonths);
  } else {
    const ratePower = (MONTHLY_RATE_DENOMINATOR + loan.annualRate) ** loan.tenureMonths;
    const basePower = MONTHLY_RATE_DENOMINATOR ** loan.tenureMonths;
    emiPaise = divRoundHalfEven(
      loan.principal * loan.annualRate * ratePower,
      MONTHLY_RATE_DENOMINATOR * (ratePower - basePower),
    );
  }

  const auditSteps = new AuditBuilder().addStep({
    stepId: 'DEBT.EMI.CALCULATION',
    ruleId: 'R-302',
    statuteRef: null,
    description: 'Calculate the level EMI from the exact rational monthly rate.',
    inputs: {
      principalPaise: loan.principal.toString(),
      annualRateBps: loan.annualRate.toString(),
      tenureMonths: loan.tenureMonths.toString(),
    },
    formula: 'halfEven(P * r * (1 + r)^n / ((1 + r)^n - 1)); r = annualRateBps / 120000; zero rate: halfEven(P / n)',
    result: emiPaise.toString(),
    verified: true,
  }).build();
  return { status: 'OK', result: emiPaise, auditSteps };
}

function paymentDateFor(loan: Loan, monthIndex: bigint): IsoDate {
  // R-302: derive each date from the original EMI day to prevent February clamp drift.
  const januaryAnchor = `${loan.startDate.slice(0, 4)}-01-${loan.emiDay.toString().padStart(2, '0')}`;
  return addMonths(januaryAnchor, BigInt(loan.startDate.slice(5, 7)) - 1n + monthIndex);
}

function calendarMonthIndex(value: IsoDate): bigint {
  return BigInt(value.slice(0, 4)) * 12n + BigInt(value.slice(5, 7)) - 1n;
}

function validateSchedule(loan: Loan, prepayments: LoanPrepayment[]): string | undefined {
  if (loan.principal < 0n || loan.annualRate < 0n || loan.tenureMonths <= 0n) {
    return 'Principal and annual rate must be non-negative; tenure must be positive.';
  }
  if (loan.emiDay < 1n || loan.emiDay > 31n) return 'EMI day must be between 1 and 31.';
  if (loan.emi !== undefined && loan.emi <= 0n) return 'A supplied EMI must be positive.';
  try {
    daysFromCivil(loan.startDate);
    paymentDateFor(loan, loan.tenureMonths);
    for (const prepayment of prepayments) {
      daysFromCivil(prepayment.date);
      if (prepayment.amount < 0n) return 'Prepayments must be non-negative.';
      const monthIndex = calendarMonthIndex(prepayment.date) - calendarMonthIndex(loan.startDate);
      if (
        monthIndex < 1n || monthIndex > loan.tenureMonths ||
        paymentDateFor(loan, monthIndex) !== prepayment.date
      ) return 'Prepayments are supported only on EMI dates within the loan tenure.';
    }
  } catch (error) {
    if (error instanceof RangeError) return 'Schedule dates must be valid ISO civil dates within the four-digit year range.';
    throw error;
  }
  const interestValidation = calculateLoanInterest({
    openingBalance: loan.principal,
    fromDate: loan.startDate,
    toDate: loan.startDate,
    annualRate: loan.annualRate,
    rateChanges: loan.rateChanges,
  });
  return interestValidation.status === 'OK' ? undefined : interestValidation.reason;
}

export function buildSchedule(loan: Loan, prepayments: LoanPrepayment[] = []): Result<LoanSchedule> {
  const validationReason = validateSchedule(loan, prepayments);
  if (validationReason !== undefined) return unsupported(validationReason);

  const auditBuilder = new AuditBuilder();
  let emiPaise = loan.emi;
  if (emiPaise === undefined) {
    const emiOutcome = calculateEmi(loan);
    if (emiOutcome.status !== 'OK' || emiOutcome.result === undefined) {
      return { status: emiOutcome.status, reason: emiOutcome.reason ?? 'EMI calculation failed.', auditSteps: emiOutcome.auditSteps };
    }
    emiPaise = emiOutcome.result;
    for (const step of emiOutcome.auditSteps) auditBuilder.addStep(step);
  } else {
    auditBuilder.addStep({
      stepId: 'DEBT.EMI.SUPPLIED', ruleId: 'R-302', statuteRef: null,
      description: 'Use the supplied EMI until the final clearing payment.',
      inputs: { emiPaise: emiPaise.toString() }, formula: 'regular EMI = supplied EMI',
      result: emiPaise.toString(), verified: true,
    });
  }

  const rows: LoanSchedule['rows'] = [];
  let openingPaise = loan.principal;
  let previousDate = loan.startDate;
  let totalInterestPaise = 0n;
  for (let monthIndex = 1n; monthIndex <= loan.tenureMonths && openingPaise > 0n; monthIndex += 1n) {
    const date = paymentDateFor(loan, monthIndex);
    const interestOutcome = calculateLoanInterest({
      openingBalance: openingPaise, fromDate: previousDate, toDate: date,
      annualRate: loan.annualRate, rateChanges: loan.rateChanges,
    });
    if (interestOutcome.status !== 'OK' || interestOutcome.result === undefined) {
      return { status: interestOutcome.status, reason: interestOutcome.reason ?? 'Period interest calculation failed.', auditSteps: auditBuilder.build() };
    }
    for (const step of interestOutcome.auditSteps) auditBuilder.addStep(step);
    const interestPaise = interestOutcome.result.totalInterest;
    const duePaise = openingPaise + interestPaise;
    const finalPeriod = monthIndex === loan.tenureMonths;
    const paymentPaise = finalPeriod || emiPaise >= duePaise ? duePaise : emiPaise;
    if (paymentPaise < interestPaise) {
      return {
        status: 'UNSUPPORTED', reason: 'EMI does not cover period interest; negative amortization is unsupported.',
        auditSteps: auditBuilder.build(),
      };
    }
    const regularPrincipalPaise = paymentPaise - interestPaise;
    const remainingPaise = openingPaise - regularPrincipalPaise;
    const requestedPrepayPaise = prepayments.reduce(
      (sum, prepayment) => sum + (prepayment.date === date ? prepayment.amount : 0n), 0n,
    );
    const prepayPaise = requestedPrepayPaise < remainingPaise ? requestedPrepayPaise : remainingPaise;
    const principalPaise = regularPrincipalPaise + prepayPaise;
    const closingPaise = openingPaise - principalPaise;
    rows.push({ date, opening: openingPaise, interest: interestPaise, principal: principalPaise, prepay: prepayPaise, closing: closingPaise });
    totalInterestPaise += interestPaise;
    auditBuilder.addStep({
      stepId: 'DEBT.SCHEDULE.PAYMENT', ruleId: 'R-302', statuteRef: null,
      description: 'Apply the EMI, then capped prepayment; clear the balance at the final tenure date.',
      inputs: {
        loanId: loan.loanId, date, openingPaise: openingPaise.toString(),
        interestPaise: interestPaise.toString(), regularEmiPaise: emiPaise.toString(),
        actualPaymentBeforePrepayPaise: paymentPaise.toString(),
        requestedPrepayPaise: requestedPrepayPaise.toString(), prepayPaise: prepayPaise.toString(),
        finalTenurePeriod: finalPeriod.toString(),
      },
      formula: 'principal = EMI principal + capped prepay; closing = opening - principal; prepay is a subset of principal',
      result: `principalPaise=${principalPaise};closingPaise=${closingPaise}`, verified: true,
    });
    openingPaise = closingPaise;
    previousDate = date;
  }
  const principalRepaidPaise = rows.reduce((sum, row) => sum + row.principal, 0n);
  auditBuilder.addStep({
    stepId: 'DEBT.SCHEDULE.TOTAL', ruleId: 'R-302', statuteRef: null,
    description: 'Record repayment conservation and the payoff date.',
    inputs: { loanId: loan.loanId, originalPrincipalPaise: loan.principal.toString(), principalRepaidPaise: principalRepaidPaise.toString(), closingPaise: openingPaise.toString() },
    formula: 'sum(row.principal) = original principal; final closing = 0',
    result: `interestPaise=${totalInterestPaise};payoffDate=${previousDate}`, verified: true,
  });
  return { status: 'OK', result: { rows, totalInterest: totalInterestPaise, payoffDate: previousDate }, auditSteps: auditBuilder.build() };
}
