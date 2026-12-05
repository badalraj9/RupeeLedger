import { AuditBuilder } from '../audit/builder';
import type { DebtStrategy, Loan, MultiLoanComparison, Paise, Result } from '../types';
import { simulateDebtPortfolio } from './scenarios';

export function compareMultiLoan(
  loans: Loan[], surplus: Paise, strategy: DebtStrategy,
): Result<MultiLoanComparison> {
  if (strategy !== 'AVALANCHE' && strategy !== 'SNOWBALL') {
    return { status: 'UNSUPPORTED', reason: 'Strategy must be AVALANCHE or SNOWBALL.', auditSteps: [] };
  }
  const horizonMonths = loans.reduce((maximum, loan) => loan.tenureMonths > maximum ? loan.tenureMonths : maximum, 0n);
  const outcome = simulateDebtPortfolio(loans, {
    mode: 'TENURE', surplus, strategy, rollFreedEmis: true,
    horizonMonths, annualReturnBps: 0n,
  });
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    return { status: outcome.status, reason: outcome.reason ?? 'Multi-loan simulation failed.', auditSteps: outcome.auditSteps };
  }
  const portfolio = outcome.result;
  const audit = new AuditBuilder();
  audit.addStep({
    stepId: 'DEBT.MULTI_LOAN.STRATEGY', ruleId: 'R-304', statuteRef: null,
    description: 'Pay every regular EMI before allocating surplus; roll freed EMIs from the following month.',
    inputs: { strategy, surplusPaise: surplus.toString(), horizon: portfolio.horizon,
      loanIds: portfolio.schedules.map((entry) => entry.loanId).join(',') },
    formula: strategy === 'AVALANCHE'
      ? 'highest effective annual rate first; tie by loanId; spill excess to the next loan'
      : 'smallest balance after regular EMIs first; tie by loanId; spill excess to the next loan',
    result: strategy, verified: true,
  });
  for (const step of outcome.auditSteps) audit.addStep(step);
  for (const allocation of portfolio.allocations) {
    audit.addStep({ stepId: 'DEBT.MULTI_LOAN.ALLOCATION', ruleId: 'R-304', statuteRef: null,
      description: 'Record an allocation in chronological strategy order.',
      inputs: { date: allocation.date, loanId: allocation.loanId, strategy },
      formula: 'apply remaining surplus to the first eligible loan under the selected strategy',
      result: allocation.principal.toString(), verified: true });
  }
  audit.addStep({ stepId: 'DEBT.MULTI_LOAN.RESULT', ruleId: 'R-304', statuteRef: null,
    description: 'Report lifetime interest, payoff and unused cash at the original longest tenure.',
    inputs: { totalInterestPaise: portfolio.totalInterest.toString(), unusedCashPaise: portfolio.gross.toString() },
    formula: 'unused cash = common budget cash left after all principal and interest payments; no investment return',
    result: `payoffDate=${portfolio.payoffDate};strategy=${strategy}`, verified: true });
  return { status: 'OK', result: { strategy, totalInterest: portfolio.totalInterest,
    payoffDate: portfolio.payoffDate, unusedCash: portfolio.gross,
    schedules: portfolio.schedules, allocations: portfolio.allocations }, auditSteps: audit.build() };
}
