import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compareScenarios, simulateDebtPortfolio } from '../../src/core/debt/scenarios';
import { serialize } from '../../src/core/audit/serialize';
import type { DebtPortfolio, DebtPortfolioInput, Loan, ScenarioAssumptions, TaxInput } from '../../src/core/types';

function loan(overrides: Partial<Loan> = {}): Loan {
  return { loanId: 'HOME', principal: 100_000n, annualRate: 365n, startDate: '2027-01-01',
    emiDay: 1n, tenureMonths: 2n, emi: 51_000n, rateChanges: [], ...overrides };
}

function tax(overrides: Partial<TaxInput> = {}): TaxInput {
  return { regime: 'NEW', ageBand: 'BELOW_60', grossSalary: 0n, basicDa: 0n,
    hraReceived: 0n, rentPaid: 0n, metro: false, employerNps: 0n, otherNormalIncome: 0n,
    stcgEquity: 0n, ltcgEquityGross: 0n, sec123: 0n, sec126: 0n, homeLoanInterest: 0n,
    surchargeEnabled: false, roundingMode: 'NONE', ...overrides };
}

function assumptions(overrides: Partial<ScenarioAssumptions> = {}): ScenarioAssumptions {
  return { horizonMonths: 2n, annualReturnBps: 0n, tax: tax(), ...overrides };
}

function portfolio(loans: Loan[], input: Partial<DebtPortfolioInput> = {}): DebtPortfolio {
  const outcome = simulateDebtPortfolio(loans, { mode: 'TENURE', surplus: 10_000n,
    horizonMonths: 2n, annualReturnBps: 0n, ...input });
  if (outcome.status !== 'OK' || outcome.result === undefined) throw new Error(outcome.reason);
  return outcome.result;
}

describe('compareScenarios', () => {
  it('matches a hand-computed two-period common-budget comparison', () => {
    const outcome = compareScenarios([loan()], 10_000n, assumptions());
    expect(outcome.status).toBe('OK');
    expect(outcome.result).toEqual({
      horizon: '2027-03-01',
      tenureReduction: { totalInterest: 420n, payoffDate: '2027-03-01', netPosition: 21_580n },
      emiReduction: { totalInterest: 420n, newEmi: 39_430n, netPosition: 21_580n },
      indexDeployment: { gross: 21_552n, taxOnExit: 0n, netPosition: 21_552n }, winner: 'TENURE',
    });
  });

  it('compounds before month-end deposits and invests freed payments after payoff', () => {
    const outcome = compareScenarios([loan({ principal: 200n, annualRate: 0n, emi: 100n })], 100n,
      assumptions({ annualReturnBps: 12_000n }));
    expect(outcome.result?.tenureReduction.netPosition).toBe(200n);
    expect(outcome.result?.emiReduction.netPosition).toBe(200n);
    expect(outcome.result?.indexDeployment.gross).toBe(210n);
    expect(outcome.result?.winner).toBe('INDEX');
  });

  it('uses the same horizon before and after loan payoff, with stable ties', () => {
    const input = loan({ principal: 120_000n, annualRate: 0n, emi: 10_000n, tenureMonths: 12n });
    const short = compareScenarios([input], 2_000n, assumptions({ horizonMonths: 6n }));
    expect(short.result?.tenureReduction.netPosition).toBe(-48_000n);
    expect(short.result?.emiReduction.netPosition).toBe(-48_000n);
    expect(short.result?.indexDeployment.netPosition).toBe(-48_000n);
    expect(short.result?.winner).toBe('TENURE');
    const long = compareScenarios([input], 2_000n, assumptions({ horizonMonths: 14n }));
    expect(long.result?.tenureReduction.netPosition).toBe(48_000n);
    expect(long.result?.indexDeployment.netPosition).toBe(48_000n);
  });

  it('recalculates EMI over the original remaining tenure after prepayments', () => {
    const result = portfolio([loan({ principal: 900_000n, annualRate: 0n, emi: 300_000n, tenureMonths: 3n })],
      { mode: 'EMI', surplus: 100_000n, horizonMonths: 3n });
    expect(result.newEmi).toBe(150_000n);
    expect(result.schedules[0]?.schedule.rows.map((row) => row.principal - row.prepay)).toEqual([300_000n, 250_000n, 150_000n]);
    expect(result.gross).toBe(300_000n);
  });

  it('taxes terminal investment gains incrementally, including rebate loss in the full tax engine', () => {
    const outcome = compareScenarios([loan({ principal: 0n, annualRate: 0n, emi: 1n })], 125_000_000n,
      assumptions({ annualReturnBps: 12_000n, tax: tax({ grossSalary: 127_500_000n }) }));
    expect(outcome.result?.indexDeployment.gross).toBe(262_500_000n);
    expect(outcome.result?.indexDeployment.taxOnExit).toBe(6_240_000n);
    expect(outcome.result?.indexDeployment.netPosition).toBe(256_260_000n);
    expect(outcome.auditSteps.find((step) => step.stepId === 'DEBT.SCENARIO.HORIZON')?.formula).toContain('recent contributions as LTCG');
  });

  it('supports COMPARE tax baselines and preserves audit provenance', () => {
    const outcome = compareScenarios([loan()], 10_000n, assumptions({ tax: tax({ regime: 'COMPARE' }) }));
    expect(outcome.status).toBe('OK');
    expect(outcome.result?.indexDeployment.taxOnExit).toBe(0n);
    expect(outcome.auditSteps.some((step) => !step.verified)).toBe(true);
  });

  it('feeds the fixed-CTC NPS take-home delta into surplus and keeps NPS provenance unverified', () => {
    const outcome = compareScenarios([loan()], 10_000n, assumptions({
      tax: tax({ basicDa: 1_000_000n }), employerNpsOption: 12_000n,
    }));
    const step = outcome.auditSteps.find((item) => item.stepId === 'DEBT.NPS.TAKE_HOME');
    expect(outcome.status).toBe('OK');
    expect(step?.result).toBe('-1000');
    expect(step?.verified).toBe(false);
    expect(outcome.auditSteps.find((item) => item.stepId === 'DEBT.PORTFOLIO.ASSUMPTIONS')?.inputs.surplusPaise).toBe('9000');
    expect(compareScenarios([loan()], 100n, assumptions({ employerNpsOption: 12_000n })).status).toBe('UNSUPPORTED');
    expect(compareScenarios([loan()], 100n, assumptions({ employerNpsOption: -1n })).status).toBe('UNSUPPORTED');
  });

  it('applies initial lump sums, affordable penalties and processing fees exactly', () => {
    const result = portfolio([loan()], { lumpSum: 10_001n,
      fees: [{ loanId: 'HOME', processingFee: 1n, prepaymentPenaltyBps: 1_000n }] });
    expect(result.allocations[0]).toEqual({ date: '2027-01-01', loanId: 'HOME', principal: 9_091n, penalty: 909n });
    expect(result.totalFees).toBeGreaterThan(1n);
    const rows = result.schedules[0]?.schedule.rows ?? [];
    expect(rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(100_000n);
    expect(rows.at(-1)?.closing).toBe(0n);
    const full = portfolio([loan()], { lumpSum: 200_000n, annualReturnBps: 0n });
    expect(full.payoffDate).toBe('2027-01-01');
    expect(full.gross).toBe(222_000n);
  });

  it('handles floating rates and independent month-end date clamping', () => {
    const result = portfolio([loan({ startDate: '2024-01-10', emiDay: 31n, emi: 60_000n,
      rateChanges: [{ from: '2024-02-15', annualRate: 730n }] })]);
    expect(result.schedules[0]?.schedule.rows.map((row) => row.date)).toEqual(['2024-02-29', '2024-03-31']);
    expect(result.horizon).toBe('2024-03-31');
  });

  it('calculates absent EMIs and recalculates EMI after an inception lump sum', () => {
    const input: Loan = { loanId: 'HOME', principal: 120_000n, annualRate: 0n,
      startDate: '2027-01-01', emiDay: 1n, tenureMonths: 12n, rateChanges: [] };
    const result = portfolio([input], { mode: 'EMI', surplus: 0n, lumpSum: 60_000n, horizonMonths: 12n });
    expect(result.newEmi).toBe(5_000n);
    expect(result.gross).toBe(60_000n);
    expect(result.schedules[0]?.schedule.rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(120_000n);
  });

  it('is deterministic over input loan, fee and rate-change permutations', () => {
    const inputs = [loan({ loanId: 'B', rateChanges: [{ from: '2027-02-01', annualRate: 600n }, { from: '2027-01-01', annualRate: 400n }] }), loan({ loanId: 'A' })];
    const config = assumptions({ fees: [{ loanId: 'B', processingFee: 0n, prepaymentPenaltyBps: 0n }, { loanId: 'A', processingFee: 0n, prepaymentPenaltyBps: 0n }] });
    const expected = compareScenarios(inputs, 20_000n, config);
    expect(expected.status).toBe('OK');
    expect(serialize(compareScenarios([...inputs].reverse().map((item) => ({ ...item, rateChanges: [...item.rateChanges].reverse() })), 20_000n,
      { ...config, fees: [...(config.fees ?? [])].reverse() }))).toBe(serialize(expected));
  });

  it('returns unsupported for invalid budgets, calendars, fees and terminal tax cases', () => {
    const invalid = [
      simulateDebtPortfolio([], { mode: 'TENURE', surplus: 0n, horizonMonths: 1n, annualReturnBps: 0n }),
      compareScenarios([loan(), loan()], 0n, assumptions()),
      compareScenarios([loan({ loanId: '' })], 0n, assumptions()),
      compareScenarios([loan(), loan({ loanId: 'B', emiDay: 2n })], 0n, assumptions()),
      compareScenarios([loan()], -1n, assumptions()),
      compareScenarios([loan()], 0n, assumptions({ horizonMonths: 0n })),
      compareScenarios([loan()], 0n, assumptions({ horizonMonths: 999_999n })),
      compareScenarios([loan()], 0n, assumptions({ annualReturnBps: -1n })),
      compareScenarios([loan()], 0n, assumptions({ lumpSum: -1n })),
      compareScenarios([loan({ principal: -1n })], 0n, assumptions()),
      compareScenarios([loan()], 0n, assumptions({ fees: [{ loanId: 'UNKNOWN', processingFee: 0n, prepaymentPenaltyBps: 0n }] })),
      compareScenarios([loan()], 0n, assumptions({ fees: [{ loanId: 'HOME', processingFee: 1n, prepaymentPenaltyBps: 0n }] })),
      compareScenarios([loan()], 0n, assumptions({ fees: [{ loanId: 'HOME', processingFee: -1n, prepaymentPenaltyBps: 0n }] })),
      compareScenarios([loan({ emi: 30_000n })], 0n, assumptions()),
      compareScenarios([loan()], 0n, assumptions({ tax: tax({ roundingMode: 'STATUTORY_10' }) })),
    ];
    for (const outcome of invalid) {
      expect(outcome.status).toBe('UNSUPPORTED');
      expect(outcome.reason).toBeDefined();
    }
  });

  it('conserves each loan principal and common-budget cash at zero return in seeded cases', () => {
    fc.assert(fc.property(fc.bigInt({ min: 100n, max: 100_000n }), fc.bigInt({ min: 0n, max: 1_000n }), (principal, surplus) => {
      const input = loan({ principal, annualRate: 0n, tenureMonths: 4n, emi: principal });
      const result = portfolio([input], { surplus, horizonMonths: 4n });
      expect(result.schedules[0]?.schedule.rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(principal);
      expect(result.gross).toBe((principal + surplus) * 4n - principal);
      expect(result.outstanding).toBe(0n);
    }), { numRuns: 100, seed: 62062 });
  });
});
