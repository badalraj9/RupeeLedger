import { describe, expect, it } from 'vitest';
import { salarySweep } from '../../src/core/tax/sweep';
import type { TaxInput } from '../../src/core/types';
import { loadVectorFixtures, type TaxVector } from '../../src/tests-support/vector-loader';

const sweepStepPaise = 1_000n * 100n;
const sweepVectors = loadVectorFixtures().filter(
  (fixture): fixture is TaxVector =>
    fixture.kind === 'tax' &&
    (fixture.id === 'TV-02' ||
      fixture.id === 'TV-03' ||
      fixture.id === 'TV-04' ||
      fixture.id === 'TV-05'),
);

function toTaxInput(vector: TaxVector): TaxInput {
  return {
    regime: vector.input.regime,
    ageBand: vector.input.ageBand,
    grossSalary: BigInt(vector.input.grossSalaryPaise),
    basicDa: BigInt(vector.input.basicDaPaise),
    hraReceived: BigInt(vector.input.hraReceivedPaise),
    rentPaid: BigInt(vector.input.rentPaidPaise),
    metro: vector.input.metro,
    employerNps: BigInt(vector.input.employerNpsPaise),
    otherNormalIncome: BigInt(vector.input.otherNormalIncomePaise),
    stcgEquity: BigInt(vector.input.stcgEquityPaise),
    ltcgEquityGross: BigInt(vector.input.ltcgEquityGrossPaise),
    sec123: BigInt(vector.input.sec123Paise),
    sec126: BigInt(vector.input.sec126Paise),
    homeLoanInterest: BigInt(vector.input.homeLoanInterestPaise),
    surchargeEnabled: vector.input.surchargeEnabled,
    roundingMode: vector.input.roundingMode,
  };
}

function salaryInput(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    regime: 'NEW',
    ageBand: 'BELOW_60',
    grossSalary: 0n,
    basicDa: 0n,
    hraReceived: 0n,
    rentPaid: 0n,
    metro: false,
    employerNps: 0n,
    otherNormalIncome: 0n,
    stcgEquity: 0n,
    ltcgEquityGross: 0n,
    sec123: 0n,
    sec126: 0n,
    homeLoanInterest: 0n,
    surchargeEnabled: false,
    roundingMode: 'NONE',
    ...overrides,
  };
}

describe('salarySweep', () => {
  it.each(sweepVectors)('$id reproduces the exact vector tax', (vector) => {
    const grossSalaryPaise = BigInt(vector.input.grossSalaryPaise);
    const outcome = salarySweep(
      toTaxInput(vector),
      grossSalaryPaise,
      grossSalaryPaise,
      sweepStepPaise,
    );

    expect(outcome.status).toBe('OK');
    expect(outcome.result).toEqual([
      {
        grossSalary: grossSalaryPaise,
        totalTax: BigInt(vector.expected.totalTaxPaise),
      },
    ]);
  });

  it('returns each salary at the fixed step with an ordered audit point', () => {
    const startPaise = 120_000_000n;
    const endPaise = startPaise + 2n * sweepStepPaise;
    const outcome = salarySweep(salaryInput(), startPaise, endPaise, sweepStepPaise);

    expect(outcome.status).toBe('OK');
    expect(outcome.result?.map((point) => point.grossSalary)).toEqual([
      startPaise,
      startPaise + sweepStepPaise,
      endPaise,
    ]);
    expect(outcome.auditSteps.map((step) => step.stepId)).toEqual([
      'TAX.SWEEP.RANGE',
      'TAX.SWEEP.POINT',
      'TAX.SWEEP.POINT',
      'TAX.SWEEP.POINT',
    ]);
    expect(outcome.auditSteps.slice(1).map((step) => step.result)).toEqual(
      outcome.result?.map((point) => point.totalTax.toString()),
    );
  });

  it('is deterministic for the same input and range', () => {
    const input = salaryInput();
    const first = salarySweep(input, 120_000_000n, 120_300_000n, sweepStepPaise);
    const second = salarySweep(input, 120_000_000n, 120_300_000n, sweepStepPaise);

    expect(first).toEqual(second);
  });

  it('accepts exactly 2,000 points and abstains before computing a larger sweep', () => {
    const maximumEndPaise = (2_000n - 1n) * sweepStepPaise;
    const accepted = salarySweep(salaryInput(), 0n, maximumEndPaise, sweepStepPaise);
    const rejected = salarySweep(
      salaryInput(),
      0n,
      2_000n * sweepStepPaise,
      sweepStepPaise,
    );

    expect(accepted.status).toBe('OK');
    expect(accepted.result).toHaveLength(2_000);
    expect(rejected.status).toBe('ABSTAIN');
    expect(rejected.result).toBeUndefined();
    expect(rejected.reason).toBe('Salary sweep exceeds the 2,000-point limit.');
    expect(rejected.auditSteps[0]?.inputs.pointCount).toBe('2001');
  });

  it('rejects invalid range, unsupported regimes, and non-Rs-1,000 steps', () => {
    expect(salarySweep(salaryInput(), 1n, 0n, sweepStepPaise).status).toBe('UNSUPPORTED');
    expect(salarySweep(salaryInput(), -1n, 0n, sweepStepPaise).status).toBe('UNSUPPORTED');
    expect(salarySweep(salaryInput(), 0n, 1n, 0n).status).toBe('UNSUPPORTED');
    expect(
      salarySweep(salaryInput({ regime: 'COMPARE' }), 0n, 0n, sweepStepPaise),
    ).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'Salary sweep requires a single NEW or OLD regime.',
      auditSteps: [],
    });
    expect(salarySweep(salaryInput(), 0n, sweepStepPaise, sweepStepPaise - 1n)).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'Salary sweep step must be exactly Rs 1,000.',
      auditSteps: [],
    });
  });
});
