import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compareMultiLoan } from '../../src/core/debt/multiLoan';
import { serialize } from '../../src/core/audit/serialize';
import type { DebtStrategy, Loan, MultiLoanComparison } from '../../src/core/types';

function loan(overrides: Partial<Loan> = {}): Loan {
  return { loanId: 'A', principal: 10_000n, annualRate: 365n, startDate: '2027-01-01',
    emiDay: 1n, tenureMonths: 2n, emi: 6_000n, rateChanges: [], ...overrides };
}

function plan(loans: Loan[], surplus: bigint, strategy: DebtStrategy): MultiLoanComparison {
  const outcome = compareMultiLoan(loans, surplus, strategy);
  if (outcome.status !== 'OK' || outcome.result === undefined) throw new Error(outcome.reason);
  return outcome.result;
}

describe('compareMultiLoan', () => {
  it('matches hand-derived avalanche and snowball allocations and lifetime interest', () => {
    const loans = [loan(), loan({ loanId: 'B', annualRate: 730n })];
    const avalanche = plan(loans, 1_000n, 'AVALANCHE');
    const snowball = plan(loans, 1_000n, 'SNOWBALL');

    expect(avalanche.allocations[0]).toEqual({ date: '2027-02-01', loanId: 'B', principal: 1_000n, penalty: 0n });
    expect(snowball.allocations[0]).toEqual({ date: '2027-02-01', loanId: 'A', principal: 1_000n, penalty: 0n });
    expect(avalanche.totalInterest).toBe(121n);
    expect(snowball.totalInterest).toBe(124n);
    expect(avalanche.unusedCash).toBe(5_879n);
    expect(snowball.unusedCash).toBe(5_876n);
    expect(avalanche.payoffDate).toBe('2027-03-01');
    expect(snowball.payoffDate).toBe('2027-03-01');
  });

  it.each(['AVALANCHE', 'SNOWBALL'] as const)('breaks equal priority ties by loan ID for %s', (strategy) => {
    const loans = [loan({ loanId: 'Z' }), loan({ loanId: 'A' })];
    const result = plan(loans, 1_000n, strategy);
    expect(result.allocations[0]?.loanId).toBe('A');
    expect(result.schedules.map((entry) => entry.loanId)).toEqual(['A', 'Z']);
  });

  it('spills excess to the next eligible loan without exceeding any balance', () => {
    const loans = [loan({ principal: 1_000n, annualRate: 0n, emi: 500n, tenureMonths: 4n }),
      loan({ loanId: 'B', principal: 2_000n, annualRate: 0n, emi: 500n, tenureMonths: 4n })];
    const result = plan(loans, 1_000n, 'SNOWBALL');
    expect(result.allocations.filter((entry) => entry.date === '2027-02-01')).toEqual([
      { date: '2027-02-01', loanId: 'A', principal: 500n, penalty: 0n },
      { date: '2027-02-01', loanId: 'B', principal: 500n, penalty: 0n },
    ]);
    expect(result.payoffDate).toBe('2027-03-01');
    expect(result.schedules.every((entry) => entry.schedule.rows.every((row) => row.closing >= 0n))).toBe(true);
  });

  it('adds freed EMI to surplus from the next month after payoff', () => {
    const result = plan([
      loan({ principal: 1_000n, annualRate: 0n, emi: 500n }),
      loan({ loanId: 'B', principal: 10_000n, annualRate: 0n, emi: 500n, tenureMonths: 20n }),
    ], 500n, 'SNOWBALL');
    expect(result.allocations.find((entry) => entry.date === '2027-02-01')?.principal).toBe(500n);
    expect(result.allocations.find((entry) => entry.date === '2027-03-01')?.principal).toBe(1_000n);
    expect(result.schedules.find((entry) => entry.loanId === 'B')?.schedule.rows[1]?.closing).toBe(8_000n);
  });

  it('ranks avalanche by the rate effective at the payment date after rate changes', () => {
    const result = plan([loan({ rateChanges: [{ from: '2027-02-01', annualRate: 1_000n }] }),
      loan({ loanId: 'B', annualRate: 730n })], 1_000n, 'AVALANCHE');
    expect(result.allocations[0]?.loanId).toBe('A');
  });

  it('ranks snowball by balances after all regular payments', () => {
    const result = plan([loan({ principal: 10_000n, annualRate: 0n, emi: 1_000n, tenureMonths: 10n }),
      loan({ loanId: 'B', principal: 12_000n, annualRate: 0n, emi: 6_000n })], 1_000n, 'SNOWBALL');
    expect(result.allocations[0]?.loanId).toBe('B');
  });

  it('supports zero surplus and zero balances with deterministic R-304 evidence', () => {
    const outcome = compareMultiLoan([loan({ principal: 0n })], 0n, 'AVALANCHE');
    expect(outcome.result?.totalInterest).toBe(0n);
    expect(outcome.result?.payoffDate).toBe('2027-01-01');
    expect(outcome.result?.allocations).toEqual([]);
    expect(outcome.auditSteps[0]?.ruleId).toBe('R-304');
    const normal = plan([loan()], 0n, 'SNOWBALL');
    expect(normal.allocations).toEqual([]);
    expect(normal.totalInterest).toBe(42n);
  });

  it('rejects mixed calendars, duplicate IDs, empty portfolios, and unfundable final payments', () => {
    const portfolios = [[], [loan(), loan()], [loan(), loan({ loanId: 'B', emiDay: 2n })],
      [loan(), loan({ loanId: 'B', startDate: '2027-01-02' })], [loan({ emi: 1_000n })]];
    for (const loans of portfolios) {
      const outcome = compareMultiLoan(loans, 0n, 'AVALANCHE');
      expect(outcome.status).toBe('UNSUPPORTED');
      expect(outcome.reason).toBeDefined();
    }
    expect(compareMultiLoan([loan()], -1n, 'SNOWBALL').status).toBe('UNSUPPORTED');
  });

  it('is byte-identical when loan and rate-change input order varies', () => {
    const inputs = [loan({ loanId: 'B', rateChanges: [{ from: '2027-02-01', annualRate: 500n }, { from: '2027-01-01', annualRate: 400n }] }), loan()];
    for (const strategy of ['AVALANCHE', 'SNOWBALL'] as const) {
      const first = compareMultiLoan(inputs, 1_000n, strategy);
      expect(first.status).toBe('OK');
      expect(serialize(first)).toBe(serialize(compareMultiLoan([...inputs].reverse().map((item) => ({ ...item, rateChanges: [...item.rateChanges].reverse() })), 1_000n, strategy)));
    }
  });

  it('conserves principal and portfolio cash in seeded multi-loan cases', () => {
    fc.assert(fc.property(fc.bigInt({ min: 100n, max: 100_000n }), fc.bigInt({ min: 100n, max: 100_000n }),
      fc.bigInt({ min: 0n, max: 10_000n }), (firstPrincipal, secondPrincipal, surplus) => {
        const firstEmi = (firstPrincipal + 3n) / 4n;
        const secondEmi = (secondPrincipal + 3n) / 4n;
        const inputs = [loan({ principal: firstPrincipal, annualRate: 0n, emi: firstEmi, tenureMonths: 4n }),
          loan({ loanId: 'B', principal: secondPrincipal, annualRate: 0n, emi: secondEmi, tenureMonths: 4n })];
        for (const strategy of ['AVALANCHE', 'SNOWBALL'] as const) {
          const result = plan(inputs, surplus, strategy);
          expect(result.schedules[0]?.schedule.rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(firstPrincipal);
          expect(result.schedules[1]?.schedule.rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(secondPrincipal);
          expect(result.schedules.every((entry) => entry.schedule.rows.at(-1)?.closing === 0n)).toBe(true);
          expect(result.unusedCash).toBe((firstEmi + secondEmi + surplus) * 4n - firstPrincipal - secondPrincipal);
        }
      }), { numRuns: 100, seed: 63063 });
  });
});
