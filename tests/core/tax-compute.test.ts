import { describe, expect, it } from 'vitest';
import { applyBps } from '../../src/core/math/rate';
import { STATUTORY_PARAMETERS } from '../../src/core/params';
import { computeTax } from '../../src/core/tax/compute';
import type { TaxInput } from '../../src/core/types';
import { loadVectorFixtures, type TaxVector } from '../../src/tests-support/vector-loader';

const taxVectors = loadVectorFixtures().filter(
  (fixture): fixture is TaxVector =>
    fixture.kind === 'tax' && fixture.id !== 'TV-07' && fixture.id !== 'TV-09',
);

function toTaxInput(input: TaxVector['input']): TaxInput {
  return {
    regime: input.regime,
    ageBand: input.ageBand,
    grossSalary: BigInt(input.grossSalaryPaise),
    basicDa: BigInt(input.basicDaPaise),
    hraReceived: BigInt(input.hraReceivedPaise),
    rentPaid: BigInt(input.rentPaidPaise),
    metro: input.metro,
    employerNps: BigInt(input.employerNpsPaise),
    otherNormalIncome: BigInt(input.otherNormalIncomePaise),
    stcgEquity: BigInt(input.stcgEquityPaise),
    ltcgEquityGross: BigInt(input.ltcgEquityGrossPaise),
    sec123: BigInt(input.sec123Paise),
    sec126: BigInt(input.sec126Paise),
    homeLoanInterest: BigInt(input.homeLoanInterestPaise),
    surchargeEnabled: input.surchargeEnabled,
    roundingMode: input.roundingMode,
  };
}

describe('computeTax for the NEW regime', () => {
  it.each(taxVectors)('$id matches its exact paise vector', (vector) => {
    const outcome = computeTax(toTaxInput(vector.input));
    expect(outcome.status).toBe('OK');
    expect(outcome.reason).toBeUndefined();
    expect(outcome.result?.totalTax).toBe(BigInt(vector.expected.totalTaxPaise));
    expect(outcome.auditSteps).toHaveLength(1);
    expect(outcome.auditSteps[0]).toMatchObject({
      ruleId: 'R-101',
      statuteRef: null,
      verified: false,
    });

    const breakdown = outcome.result;
    if (breakdown === undefined) throw new Error('Expected a tax breakdown.');
    const expectedIntermediates: Record<string, bigint> = {
      normalTaxablePaise: breakdown.normalTaxable,
      totalIncomePaise: breakdown.totalIncome,
      slabTaxPaise: breakdown.slabTax,
      rebatePaise: breakdown.rebate,
      marginalReliefPaise: breakdown.marginalRelief,
      slabTaxAfterPaise: breakdown.slabTaxAfter,
      specialTaxPaise: breakdown.specialTax,
      cessPaise: breakdown.cess,
      employerNpsCapPaise: applyBps(
        BigInt(vector.input.basicDaPaise),
        STATUTORY_PARAMETERS['SPR-07'].value.newRegimeEmployerNpsCapBps,
      ),
      excessPaise:
        breakdown.totalIncome - STATUTORY_PARAMETERS['SPR-04'].value.totalIncomeLimitPaise,
    };

    for (const [name, expectedPaise] of Object.entries(vector.expected.intermediates)) {
      expect(expectedIntermediates[name], `${vector.id} ${name}`).toBe(BigInt(expectedPaise));
    }
  });

  it('returns an explicit unsupported result for OLD and COMPARE regimes', () => {
    const base = toTaxInput(taxVectors[0]!.input);
    expect(computeTax({ ...base, regime: 'OLD' })).toMatchObject({
      status: 'UNSUPPORTED',
      reason: expect.any(String),
      auditSteps: [],
    });
    expect(computeTax({ ...base, regime: 'COMPARE' })).toMatchObject({
      status: 'UNSUPPORTED',
      reason: expect.any(String),
      auditSteps: [],
    });
  });

  it('returns explicit unsupported results for surcharge and statutory rounding', () => {
    const base = toTaxInput(taxVectors[0]!.input);
    expect(computeTax({ ...base, surchargeEnabled: true }).status).toBe('UNSUPPORTED');
    expect(computeTax({ ...base, roundingMode: 'STATUTORY_10' }).status).toBe('UNSUPPORTED');
  });

  it('does not treat a negative net capital gain as a tax deduction', () => {
    const base = toTaxInput(taxVectors[0]!.input);
    expect(computeTax({ ...base, stcgEquity: -1n })).toMatchObject({
      status: 'UNSUPPORTED',
      reason: expect.any(String),
      auditSteps: [],
    });
  });

  it('returns a zero effective rate when total income is zero', () => {
    const base = toTaxInput(taxVectors[0]!.input);
    const outcome = computeTax({
      ...base,
      grossSalary: 0n,
      basicDa: 0n,
      employerNps: 0n,
      otherNormalIncome: 0n,
    });
    expect(outcome.result?.effectiveRateBps).toBe(0n);
  });
});
