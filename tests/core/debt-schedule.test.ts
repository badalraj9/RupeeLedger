import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildSchedule, calculateEmi } from '../../src/core/debt/schedule';
import { serialize } from '../../src/core/audit/serialize';
import type { Loan, LoanPrepayment, LoanSchedule } from '../../src/core/types';

function loan(overrides: Partial<Loan> = {}): Loan {
  return {
    loanId: 'HOME', principal: 100_000n, annualRate: 365n,
    startDate: '2027-01-01', emiDay: 1n, tenureMonths: 2n, rateChanges: [],
    ...overrides,
  };
}

function schedule(input: Loan, prepayments: LoanPrepayment[] = []): LoanSchedule {
  const outcome = buildSchedule(input, prepayments);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error(outcome.reason ?? 'Expected an amortization schedule.');
  }
  return outcome.result;
}

describe('calculateEmi', () => {
  it('uses the exact rational monthly rate rather than rounding it to basis points', () => {
    const outcome = calculateEmi(loan({ principal: 1_000_000n, annualRate: 1_200n }));
    // P * 101^2 / (100 * 201) = 507512.4378... paise.
    expect(outcome.result).toBe(507_512n);
    expect(outcome.auditSteps[0]?.stepId).toBe('DEBT.EMI.CALCULATION');
  });

  it('uses the annual rate divided by 12 exactly for a single instalment', () => {
    expect(calculateEmi(loan({ principal: 120_000n, annualRate: 875n, tenureMonths: 1n })).result).toBe(120_875n);
  });

  it.each([[1n, 2n, 0n], [3n, 2n, 2n], [5n, 2n, 2n], [7n, 2n, 4n]])(
    'rounds zero-rate principal %s across %s months with half-even ties', (principal, tenureMonths, expected) => {
      expect(calculateEmi(loan({ principal, tenureMonths, annualRate: 0n })).result).toBe(expected);
    },
  );

  it('accepts zero principal and rejects invalid formula inputs', () => {
    expect(calculateEmi(loan({ principal: 0n })).result).toBe(0n);
    for (const input of [loan({ principal: -1n }), loan({ annualRate: -1n }), loan({ tenureMonths: 0n }), loan({ tenureMonths: -1n })]) {
      expect(calculateEmi(input).status).toBe('UNSUPPORTED');
    }
  });
});

describe('buildSchedule', () => {
  it('matches a hand-derived ACT/365 schedule and clears the last payment', () => {
    const result = schedule(loan({ emi: 51_000n }));
    expect(result.rows).toEqual([
      { date: '2027-02-01', opening: 100_000n, interest: 310n, principal: 50_690n, prepay: 0n, closing: 49_310n },
      { date: '2027-03-01', opening: 49_310n, interest: 138n, principal: 49_310n, prepay: 0n, closing: 0n },
    ]);
    expect(result.totalInterest).toBe(448n);
    expect(result.payoffDate).toBe('2027-03-01');
  });

  it('increases the final tenure payment to clear the balance when a supplied EMI is low', () => {
    const result = schedule(loan({ emi: 30_000n }));
    expect(result.rows[0]?.closing).toBe(70_310n);
    expect(result.rows[1]?.interest).toBe(197n);
    expect(result.rows[1]?.principal).toBe(70_310n);
    expect(result.rows[1]?.closing).toBe(0n);
  });

  it('calculates the regular EMI when it is not supplied and adjusts rounding residue', () => {
    const result = schedule(loan({ principal: 100n, annualRate: 0n, tenureMonths: 3n }));
    expect(result.rows.map((row) => row.principal)).toEqual([33n, 33n, 34n]);
    expect(result.totalInterest).toBe(0n);
  });

  it('uses the next calendar month even when the EMI day remains ahead in the start month', () => {
    const result = schedule(loan({ startDate: '2027-01-10', emiDay: 20n, annualRate: 0n }));
    expect(result.rows.map((row) => row.date)).toEqual(['2027-02-20', '2027-03-20']);
  });

  it.each([
    ['2024-01-10', ['2024-02-29', '2024-03-31', '2024-04-30']],
    ['2027-01-10', ['2027-02-28', '2027-03-31', '2027-04-30']],
    ['2026-12-10', ['2027-01-31', '2027-02-28', '2027-03-31']],
  ])('clamps payment dates independently from %s', (startDate, dates) => {
    const result = schedule(loan({ startDate, emiDay: 31n, tenureMonths: 3n, annualRate: 0n }));
    expect(result.rows.map((row) => row.date)).toEqual(dates);
  });

  it('includes prepayments in principal, caps excess amounts, and pays off early', () => {
    const result = schedule(loan({ emi: 51_000n }), [
      { date: '2027-02-01', amount: 10_000n },
    ]);
    expect(result.rows[0]).toEqual({ date: '2027-02-01', opening: 100_000n, interest: 310n, principal: 60_690n, prepay: 10_000n, closing: 39_310n });
    expect(result.rows[1]?.interest).toBe(110n);
    expect(result.rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(100_000n);

    const early = schedule(loan({ emi: 51_000n }), [{ date: '2027-02-01', amount: 1_000_000n }]);
    expect(early.rows).toHaveLength(1);
    expect(early.rows[0]?.prepay).toBe(49_310n);
    expect(early.rows[0]?.principal).toBe(100_000n);
    expect(early.payoffDate).toBe('2027-02-01');
  });

  it('caps an oversized EMI to the actual amount due and ignores later unused prepayments', () => {
    const result = schedule(loan({ emi: 200_000n }), [{ date: '2027-03-01', amount: 5_000n }]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.principal).toBe(100_000n);
    expect(result.rows[0]?.prepay).toBe(0n);
  });

  it('splits first-period interest at rate changes and carries the changed rate forward', () => {
    const result = schedule(loan({ emi: 51_000n, rateChanges: [{ from: '2027-01-11', annualRate: 730n }] }));
    expect(result.rows[0]?.interest).toBe(520n);
    expect(result.rows[0]?.closing).toBe(49_520n);
    expect(result.rows[1]?.interest).toBe(277n);
    expect(result.rows[1]?.closing).toBe(0n);
    const outcome = buildSchedule(loan({ rateChanges: [{ from: '2027-01-11', annualRate: 730n }] }));
    expect(outcome.auditSteps.filter((step) => step.stepId === 'DEBT.INTEREST.SEGMENT')).toHaveLength(3);
  });

  it('returns a zero-loan schedule with its start as payoff date', () => {
    expect(schedule(loan({ principal: 0n }))).toEqual({ rows: [], totalInterest: 0n, payoffDate: '2027-01-01' });
  });

  it('rejects malformed dates, invalid loans, rate changes and off-calendar prepayments', () => {
    const invalidLoans = [
      loan({ principal: -1n }), loan({ annualRate: -1n }), loan({ tenureMonths: 0n }),
      loan({ emiDay: 0n }), loan({ emiDay: 32n }), loan({ emi: 0n }), loan({ emi: -1n }),
      loan({ startDate: '2027-02-30' }), loan({ startDate: '9999-12-31' }),
      loan({ rateChanges: [{ from: 'bad-date', annualRate: 365n }] }),
      loan({ rateChanges: [{ from: '2027-01-01', annualRate: -1n }] }),
      loan({ rateChanges: [{ from: '2027-01-01', annualRate: 365n }, { from: '2027-01-01', annualRate: 730n }] }),
    ];
    for (const input of invalidLoans) {
      const outcome = buildSchedule(input);
      expect(outcome.status).toBe('UNSUPPORTED');
      expect(outcome.reason).toBeDefined();
    }
    for (const prepayment of [
      { date: '2027-02-01', amount: -1n }, { date: '2027-02-02', amount: 1n },
      { date: '2027-01-01', amount: 1n }, { date: '2027-04-01', amount: 1n },
      { date: 'bad-date', amount: 1n },
    ]) expect(buildSchedule(loan(), [prepayment]).status).toBe('UNSUPPORTED');
  });

  it('returns unsupported if the regular EMI cannot cover interest', () => {
    const result = buildSchedule(loan({ emi: 100n }));
    expect(result.status).toBe('UNSUPPORTED');
    expect(result.reason).toContain('negative amortization');
    expect(result.auditSteps.length).toBeGreaterThan(0);
  });

  it('serializes byte-identically when rate changes and prepayments are reordered', () => {
    const input = loan({ tenureMonths: 3n, rateChanges: [{ from: '2027-02-15', annualRate: 800n }, { from: '2027-01-15', annualRate: 500n }] });
    const prepayments = [{ date: '2027-03-01', amount: 1_000n }, { date: '2027-02-01', amount: 2_000n }, { date: '2027-02-01', amount: 3_000n }];
    expect(serialize(buildSchedule(input, prepayments))).toBe(serialize(buildSchedule({ ...input, rateChanges: [...input.rateChanges].reverse() }, [...prepayments].reverse())));
  });

  it('conserves principal and clears the balance across seeded loans and prepayments', () => {
    fc.assert(fc.property(
      fc.bigInt({ min: 100n, max: 100_000_000n }), fc.bigInt({ min: 0n, max: 3_000n }),
      fc.bigInt({ min: 1n, max: 120n }), fc.bigInt({ min: 0n, max: 100_000n }),
      (principal, annualRate, tenureMonths, amount) => {
        const result = schedule(loan({ principal, annualRate, tenureMonths }), [{ date: '2027-02-01', amount }]);
        expect(result.rows.reduce((sum, row) => sum + row.principal, 0n)).toBe(principal);
        expect(result.rows.at(-1)?.closing).toBe(0n);
        expect(result.rows.every((row) => row.opening - row.principal === row.closing && row.prepay <= row.principal && row.closing >= 0n)).toBe(true);
        expect(result.totalInterest).toBe(result.rows.reduce((sum, row) => sum + row.interest, 0n));
      },
    ), { numRuns: 200, seed: 61061 });
  });
});
