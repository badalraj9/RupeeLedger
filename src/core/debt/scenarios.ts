import { AuditBuilder } from '../audit/builder';
import { addMonths, daysFromCivil } from '../date/civil';
import { applyBps } from '../math/rate';
import { divRoundHalfEven } from '../math/round';
import { computeTax } from '../tax/compute';
import type {
  Bps, DebtPortfolio, DebtPortfolioInput, Loan, LoanFees, LoanSchedule,
  Paise, Result, ScenarioAssumptions, ScenarioComparison, TaxInput,
} from '../types';
import { calculateLoanInterest } from './interest';
import { buildSchedule, calculateEmi } from './schedule';

interface LoanState {
  loan: Loan;
  balance: Paise;
  emi: Paise;
  originalEmi: Paise;
  rows: LoanSchedule['rows'];
  interest: Paise;
  payoffDate: string;
  penaltyBps: Bps;
}

function unsupported<T>(reason: string): Result<T> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

function propagate<T>(outcome: Result<unknown>): Result<T> {
  return { status: outcome.status === 'OK' ? 'UNSUPPORTED' : outcome.status,
    reason: outcome.reason ?? 'A supporting debt calculation failed.', auditSteps: outcome.auditSteps };
}

function compareText(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function paymentDate(loan: Loan, month: bigint): string {
  const anchor = `${loan.startDate.slice(0, 4)}-01-${loan.emiDay.toString().padStart(2, '0')}`;
  return addMonths(anchor, BigInt(loan.startDate.slice(5, 7)) - 1n + month);
}

function activeRate(loan: Loan, date: string): Bps {
  let rate = loan.annualRate;
  const changes = [...loan.rateChanges].sort((left, right) => compareText(left.from, right.from));
  for (const change of changes) {
    if (change.from > date) break;
    rate = change.annualRate;
  }
  return rate;
}

function prepaymentUnits(balance: Paise, cash: Paise, penaltyBps: Bps): Paise {
  let low = 0n;
  let high = balance;
  // R-305: search integer paise so rounded fees never push spending above available cash.
  while (low < high) {
    let middle = low + divRoundHalfEven(high - low, 2n);
    if (middle === low) middle += 1n;
    if (middle + applyBps(middle, penaltyBps) <= cash) low = middle;
    else high = middle - 1n;
  }
  return low;
}

function allocatePrepayments(
  states: LoanState[], cash: Paise, date: string, input: DebtPortfolioInput,
  allocations: DebtPortfolio['allocations'], audit: AuditBuilder,
): Paise {
  const ordered = states.filter((state) => state.balance > 0n).sort((left, right) => {
    const leftKey = input.strategy === 'SNOWBALL' ? left.balance : activeRate(left.loan, date);
    const rightKey = input.strategy === 'SNOWBALL' ? right.balance : activeRate(right.loan, date);
    if (leftKey !== rightKey) {
      return input.strategy === 'SNOWBALL' ? (leftKey < rightKey ? -1 : 1) : (leftKey > rightKey ? -1 : 1);
    }
    return compareText(left.loan.loanId, right.loan.loanId);
  });
  let remaining = cash;
  for (const state of ordered) {
    if (remaining === 0n) break;
    const principal = prepaymentUnits(state.balance, remaining, state.penaltyBps);
    if (principal === 0n) continue;
    const penalty = applyBps(principal, state.penaltyBps);
    state.balance -= principal;
    remaining -= principal + penalty;
    allocations.push({ date, loanId: state.loan.loanId, principal, penalty });
    const row = state.rows.at(-1);
    if (row !== undefined && row.date === date) {
      row.prepay += principal;
      row.principal += principal;
      row.closing = state.balance;
    } else {
      state.rows.push({ date, opening: state.balance + principal, interest: 0n,
        principal, prepay: principal, closing: state.balance });
    }
    if (state.balance === 0n) state.payoffDate = date;
    audit.addStep({
      stepId: 'DEBT.PORTFOLIO.PREPAYMENT', ruleId: 'R-305', statuteRef: null,
      description: 'Apply affordable principal prepayment and its half-even-rounded penalty.',
      inputs: { date, loanId: state.loan.loanId, strategy: input.strategy ?? 'AVALANCHE',
        principalPaise: principal.toString(), penaltyBps: state.penaltyBps.toString(), penaltyPaise: penalty.toString() },
      formula: 'spend = prepaid principal + halfEven(principal * penaltyBps / 10000)',
      result: `balancePaise=${state.balance};cashRemainingPaise=${remaining}`, verified: true,
    });
  }
  return remaining;
}

function feesFor(loanId: string, fees: LoanFees[]): LoanFees | undefined {
  return fees.find((fee) => fee.loanId === loanId);
}

function recalculateEmis(states: LoanState[], month: bigint, date: string, audit: AuditBuilder): Result<Paise> {
  let total = 0n;
  for (const state of states) {
    if (state.balance === 0n) continue;
    const remainingMonths = state.loan.tenureMonths - month;
    const outcome = calculateEmi({ principal: state.balance,
      annualRate: activeRate(state.loan, date), tenureMonths: remainingMonths });
    if (outcome.status !== 'OK' || outcome.result === undefined) return propagate(outcome);
    state.emi = outcome.result;
    total += state.emi;
    for (const step of outcome.auditSteps) audit.addStep({ ...step,
      inputs: { ...step.inputs, loanId: state.loan.loanId, effectiveDate: date } });
  }
  return { status: 'OK', result: total, auditSteps: [] };
}

export function simulateDebtPortfolio(loans: Loan[], input: DebtPortfolioInput): Result<DebtPortfolio> {
  if (loans.length === 0) return unsupported('At least one loan is required.');
  if (input.horizonMonths <= 0n || input.surplus < 0n || (input.lumpSum ?? 0n) < 0n) {
    return unsupported('Horizon must be positive; surplus and lump sum must be non-negative.');
  }
  if (input.annualReturnBps < 0n) return unsupported('Negative investment returns are unsupported by this model.');
  const orderedLoans = [...loans].sort((left, right) => compareText(left.loanId, right.loanId));
  const first = orderedLoans[0];
  if (first === undefined) return unsupported('At least one loan is required.');
  const states: LoanState[] = [];
  const fees = input.fees ?? [];
  const feeIds = new Set<string>();
  for (const fee of fees) {
    if (feeIds.has(fee.loanId) || !loans.some((loan) => loan.loanId === fee.loanId)) {
      return unsupported('Fee entries must reference distinct existing loan IDs.');
    }
    feeIds.add(fee.loanId);
    if (fee.processingFee < 0n || fee.prepaymentPenaltyBps < 0n) return unsupported('Loan fees must be non-negative.');
  }
  let lastLoanId: string | undefined;
  let maximumTenure = 0n;
  let originalEmis = 0n;
  let totalFees = 0n;
  for (const loan of orderedLoans) {
    if (lastLoanId === loan.loanId || loan.loanId.length === 0) return unsupported('Loan IDs must be non-empty and unique.');
    lastLoanId = loan.loanId;
    if (loan.startDate !== first.startDate || loan.emiDay !== first.emiDay) {
      return unsupported('Mixed start dates or EMI days are unsupported; loans must share a payment calendar.');
    }
    const validation = buildSchedule(loan);
    if (validation.status !== 'OK' || validation.result === undefined) return propagate(validation);
    const emiOutcome = loan.emi === undefined ? calculateEmi(loan) : { status: 'OK' as const, result: loan.emi, auditSteps: [] };
    if (emiOutcome.status !== 'OK' || emiOutcome.result === undefined) return propagate(emiOutcome);
    const fee = feesFor(loan.loanId, fees);
    totalFees += fee?.processingFee ?? 0n;
    states.push({ loan, balance: loan.principal, emi: emiOutcome.result, originalEmi: emiOutcome.result,
      rows: [], interest: 0n, payoffDate: loan.startDate, penaltyBps: fee?.prepaymentPenaltyBps ?? 0n });
    originalEmis += loan.principal === 0n ? 0n : emiOutcome.result;
    if (loan.tenureMonths > maximumTenure) maximumTenure = loan.tenureMonths;
  }
  let horizon: string;
  try {
    horizon = paymentDate(first, input.horizonMonths);
    daysFromCivil(horizon);
  } catch (error) {
    if (error instanceof RangeError) return unsupported('The horizon exceeds the supported civil-date range.');
    throw error;
  }
  if (totalFees > (input.lumpSum ?? 0n)) return unsupported('Initial lump sum cannot cover upfront processing fees.');
  const audit = new AuditBuilder();
  audit.addStep({ stepId: 'DEBT.PORTFOLIO.ASSUMPTIONS', ruleId: 'R-303', statuteRef: null,
    description: 'Use an equal monthly budget and explicit common payment calendar.',
    inputs: { mode: input.mode, horizon, surplusPaise: input.surplus.toString(), originalEmisPaise: originalEmis.toString(),
      lumpSumPaise: (input.lumpSum ?? 0n).toString(), processingFeesPaise: totalFees.toString(), annualReturnBps: input.annualReturnBps.toString() },
    formula: 'monthly budget = original EMIs + surplus; contributions at month end; processing fees at inception',
    result: (originalEmis + input.surplus).toString(), verified: true });
  let investment = (input.lumpSum ?? 0n) - totalFees;
  const allocations: DebtPortfolio['allocations'] = [];
  if (input.mode !== 'INDEX') investment = allocatePrepayments(states, investment, first.startDate, input, allocations, audit);
  let invested = investment;
  let latestNewEmi = states.reduce((sum, state) => sum + (state.balance > 0n ? state.emi : 0n), 0n);
  if (input.mode === 'EMI' && allocations.length > 0) {
    const recalculated = recalculateEmis(states, 0n, first.startDate, audit);
    if (recalculated.status !== 'OK' || recalculated.result === undefined) return propagate(recalculated);
    latestNewEmi = recalculated.result;
  }
  let horizonGross = 0n;
  let horizonInvested = 0n;
  let horizonOutstanding = 0n;
  const simulationMonths = maximumTenure > input.horizonMonths ? maximumTenure : input.horizonMonths;
  let previousDate = first.startDate;
  for (let month = 1n; month <= simulationMonths; month += 1n) {
    const date = paymentDate(first, month);
    if (month <= input.horizonMonths) investment += divRoundHalfEven(investment * input.annualReturnBps, 120_000n);
    let cash = originalEmis + input.surplus;
    const freedEmis = states.reduce((sum, state) => sum + (state.balance === 0n ? state.originalEmi : 0n), 0n);
    for (const state of states) {
      if (state.balance === 0n) continue;
      const interestOutcome = calculateLoanInterest({ openingBalance: state.balance, fromDate: previousDate,
        toDate: date, annualRate: state.loan.annualRate, rateChanges: state.loan.rateChanges });
      if (interestOutcome.status !== 'OK' || interestOutcome.result === undefined) return propagate(interestOutcome);
      for (const step of interestOutcome.auditSteps) audit.addStep({ ...step,
        inputs: { ...step.inputs, loanId: state.loan.loanId, scenario: input.mode } });
      const interest = interestOutcome.result.totalInterest;
      const due = state.balance + interest;
      const payment = month === state.loan.tenureMonths || state.emi >= due ? due : state.emi;
      if (payment < interest) return unsupported('EMI does not cover period interest; negative amortization is unsupported.');
      if (payment > cash) return unsupported('Monthly budget cannot cover required EMIs or final clearing payments.');
      cash -= payment;
      const principal = payment - interest;
      state.rows.push({ date, opening: state.balance, interest, principal, prepay: 0n, closing: state.balance - principal });
      state.balance -= principal;
      state.interest += interest;
      if (state.balance === 0n) state.payoffDate = date;
    }
    if (input.mode !== 'INDEX') {
      const prepayBudget = input.surplus + (input.rollFreedEmis === true ? freedEmis : 0n);
      const available = cash < prepayBudget ? cash : prepayBudget;
      const allocationStart = allocations.length;
      const remaining = allocatePrepayments(states, available, date, input, allocations, audit);
      cash -= available - remaining;
      if (input.mode === 'EMI' && allocations.length > allocationStart) {
        const recalculated = recalculateEmis(states, month, date, audit);
        if (recalculated.status !== 'OK' || recalculated.result === undefined) return propagate(recalculated);
        latestNewEmi = recalculated.result;
      }
    }
    if (month <= input.horizonMonths) {
      investment += cash;
      invested += cash;
    }
    audit.addStep({ stepId: 'DEBT.PORTFOLIO.MONTH', ruleId: 'R-303', statuteRef: null,
      description: 'Apply regular payments and surplus, then invest unused monthly cash.',
      inputs: { date, mode: input.mode, freedEmisPaise: freedEmis.toString(),
        contributionPaise: (month <= input.horizonMonths ? cash : 0n).toString(),
        withinInvestmentHorizon: (month <= input.horizonMonths).toString() },
      formula: 'investment = previous investment + halfEven(previous investment * annualReturnBps / 120000) + unused cash',
      result: `investmentPaise=${investment};outstandingPaise=${states.reduce((sum, state) => sum + state.balance, 0n)}`, verified: true });
    if (month === input.horizonMonths) {
      horizonGross = investment;
      horizonInvested = invested;
      horizonOutstanding = states.reduce((sum, state) => sum + state.balance, 0n);
    }
    previousDate = date;
  }
  const payoffDate = states.reduce((latest, state) => state.payoffDate > latest ? state.payoffDate : latest, first.startDate);
  const penaltyTotal = allocations.reduce((sum, allocation) => sum + allocation.penalty, 0n);
  const result: DebtPortfolio = { horizon, gross: horizonGross, invested: horizonInvested, outstanding: horizonOutstanding,
    totalInterest: states.reduce((sum, state) => sum + state.interest, 0n), totalFees: totalFees + penaltyTotal,
    payoffDate, newEmi: latestNewEmi,
    schedules: states.map((state) => ({ loanId: state.loan.loanId, schedule: {
      rows: state.rows, totalInterest: state.interest, payoffDate: state.payoffDate } })), allocations };
  return { status: 'OK', result, auditSteps: audit.build() };
}

function taxTotal(input: TaxInput): Result<Paise> {
  const newOutcome = computeTax({ ...input, regime: input.regime === 'COMPARE' ? 'NEW' : input.regime });
  if (newOutcome.status !== 'OK' || newOutcome.result === undefined) return propagate(newOutcome);
  if (input.regime !== 'COMPARE') return { status: 'OK', result: newOutcome.result.totalTax, auditSteps: newOutcome.auditSteps };
  const oldOutcome = computeTax({ ...input, regime: 'OLD' });
  if (oldOutcome.status !== 'OK' || oldOutcome.result === undefined) return propagate(oldOutcome);
  const selectedTax = newOutcome.result.totalTax <= oldOutcome.result.totalTax
    ? newOutcome.result.totalTax : oldOutcome.result.totalTax;
  return { status: 'OK', result: selectedTax,
    auditSteps: [...newOutcome.auditSteps, ...oldOutcome.auditSteps] };
}

export function compareScenarios(loans: Loan[], surplus: Paise, assumptions: ScenarioAssumptions): Result<ScenarioComparison> {
  if (surplus < 0n) return unsupported('Monthly surplus must be non-negative.');
  const audit = new AuditBuilder();
  const baselineTax = taxTotal(assumptions.tax);
  if (baselineTax.status !== 'OK' || baselineTax.result === undefined) return propagate(baselineTax);
  let tax = assumptions.tax;
  let monthlySurplus = surplus;
  if (assumptions.employerNpsOption !== undefined) {
    if (assumptions.employerNpsOption < 0n) return unsupported('Employer NPS must be non-negative.');
    tax = { ...tax, employerNps: assumptions.employerNpsOption };
    const npsTax = taxTotal(tax);
    if (npsTax.status !== 'OK' || npsTax.result === undefined) return propagate(npsTax);
    const delta = divRoundHalfEven(baselineTax.result - npsTax.result - (tax.employerNps - assumptions.tax.employerNps), 12n);
    monthlySurplus += delta;
    for (const step of baselineTax.auditSteps) audit.addStep(step);
    for (const step of npsTax.auditSteps) audit.addStep(step);
    audit.addStep({ stepId: 'DEBT.NPS.TAKE_HOME', ruleId: 'R-104', statuteRef: null,
      description: 'At fixed CTC, extra employer NPS replaces cash compensation; feed take-home change into surplus.',
      inputs: { oldNpsPaise: assumptions.tax.employerNps.toString(), newNpsPaise: tax.employerNps.toString(),
        taxBeforePaise: baselineTax.result.toString(), taxAfterPaise: npsTax.result.toString() },
      formula: 'monthly delta = halfEven((taxBefore - taxAfter - extra annual employer NPS) / 12)',
      result: delta.toString(), verified: false });
  }
  const adjustedBaseline = taxTotal(tax);
  if (adjustedBaseline.status !== 'OK' || adjustedBaseline.result === undefined) return propagate(adjustedBaseline);
  const outcomes: Array<{ mode: 'TENURE' | 'EMI' | 'INDEX'; portfolio: DebtPortfolio; tax: Paise; net: Paise }> = [];
  for (const mode of ['TENURE', 'EMI', 'INDEX'] as const) {
    const outcome = simulateDebtPortfolio(loans, { mode, surplus: monthlySurplus,
      horizonMonths: assumptions.horizonMonths, annualReturnBps: assumptions.annualReturnBps,
      ...(assumptions.lumpSum === undefined ? {} : { lumpSum: assumptions.lumpSum }),
      ...(assumptions.fees === undefined ? {} : { fees: assumptions.fees }) });
    if (outcome.status !== 'OK' || outcome.result === undefined) return propagate(outcome);
    const portfolio = outcome.result;
    const gain = portfolio.gross > portfolio.invested ? portfolio.gross - portfolio.invested : 0n;
    const terminalTax = taxTotal({ ...tax, ltcgEquityGross: tax.ltcgEquityGross + gain });
    if (terminalTax.status !== 'OK' || terminalTax.result === undefined) return propagate(terminalTax);
    const incrementalTax = terminalTax.result - adjustedBaseline.result;
    const net = portfolio.gross - incrementalTax - portfolio.outstanding;
    for (const step of outcome.auditSteps) audit.addStep({ ...step, inputs: { ...step.inputs, scenario: mode } });
    for (const step of terminalTax.auditSteps) audit.addStep({ ...step, inputs: { ...step.inputs, scenario: mode } });
    audit.addStep({ stepId: 'DEBT.SCENARIO.HORIZON', ruleId: 'R-303', statuteRef: null,
      description: 'Compare liquid wealth at the common horizon; all terminal gains use the explicit LTCG model.',
      inputs: { scenario: mode, horizon: portfolio.horizon, grossPaise: portfolio.gross.toString(),
        investedPaise: portfolio.invested.toString(), gainsPaise: gain.toString(), outstandingPaise: portfolio.outstanding.toString(),
        incrementalTaxPaise: incrementalTax.toString(), baselineTaxPaise: adjustedBaseline.result.toString(),
        totalLifetimeInterestPaise: portfolio.totalInterest.toString() },
      formula: 'net position = gross investment - (tax with terminal LTCG - baseline tax) - outstanding loan; includes recent contributions as LTCG by model assumption',
      result: net.toString(), verified: terminalTax.auditSteps.every((step) => step.verified) && assumptions.employerNpsOption === undefined });
    outcomes.push({ mode, portfolio, tax: incrementalTax, net });
  }
  const tenure = outcomes[0];
  const emi = outcomes[1];
  const index = outcomes[2];
  if (tenure === undefined || emi === undefined || index === undefined) return unsupported('Scenario results are incomplete.');
  let best = tenure;
  for (const candidate of outcomes) if (candidate.net > best.net) best = candidate;
  audit.addStep({ stepId: 'DEBT.SCENARIO.WINNER', ruleId: 'R-303', statuteRef: null,
    description: 'Choose highest net position; ties go to TENURE, EMI, then INDEX.', inputs: {},
    formula: 'max(net position); stable scenario priority TENURE, EMI, INDEX', result: best.mode,
    verified: audit.build().every((step) => step.verified) });
  return { status: 'OK', result: { horizon: tenure.portfolio.horizon,
    tenureReduction: { totalInterest: tenure.portfolio.totalInterest, payoffDate: tenure.portfolio.payoffDate, netPosition: tenure.net },
    emiReduction: { totalInterest: emi.portfolio.totalInterest, newEmi: emi.portfolio.newEmi, netPosition: emi.net },
    indexDeployment: { gross: index.portfolio.gross, taxOnExit: index.tax, netPosition: index.net },
    winner: best.mode }, auditSteps: audit.build() };
}
