import { describe, expect, it } from 'vitest';
import { applyBps } from '../../src/core/math/rate';
import { STATUTORY_PARAMETERS } from '../../src/core/params';
import { computeTax } from '../../src/core/tax/compute';
import type { TaxInput } from '../../src/core/types';
import { loadVectorFixtures, type TaxVector } from '../../src/tests-support/vector-loader';

const taxVectors = loadVectorFixtures().filter(
  (fixture): fixture is TaxVector =>
    fixture.kind === 'tax' && fixture.id !== 'TV-07',
);

const expectedAuditStepIds = [
  'TAX.NEW.STANDARD_DEDUCTION',
  'TAX.NEW.NPS_CAP',
  'TAX.NEW.NPS_DEDUCTION',
  'TAX.NEW.NORMAL_TAXABLE',
  'TAX.NEW.TOTAL_INCOME',
  'TAX.NEW.LTCG_EXEMPTION',
  'TAX.NEW.STCG_TAX',
  'TAX.NEW.LTCG_TAX',
  'TAX.NEW.SPECIAL_TAX',
  'TAX.NEW.SLAB_TAX',
  'TAX.NEW.REBATE',
  'TAX.NEW.REBATE_MARGINAL_RELIEF',
  'TAX.NEW.SLAB_AFTER',
  'TAX.NEW.TAX_BEFORE_SURCHARGE',
  'TAX.NEW.SURCHARGE_UNRELIEVED',
  'TAX.NEW.SURCHARGE_CAP',
  'TAX.NEW.SURCHARGE_MARGINAL_RELIEF',
  'TAX.NEW.SURCHARGE',
  'TAX.NEW.TOTAL_MARGINAL_RELIEF',
  'TAX.NEW.CESS',
  'TAX.NEW.TOTAL_TAX',
  'TAX.NEW.EFFECTIVE_RATE',
] as const;

const expectedAuditRuleIds = ['R-101', 'R-102', 'R-103', 'R-104', 'R-105', 'SPR-06', 'SPR-13'];
const auditSnapshotVectorIds = ['TV-02', 'TV-04', 'TV-08', 'TV-10', 'TV-11'] as const;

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

function auditResultPaise(outcome: ReturnType<typeof computeTax>, stepId: string): bigint {
  const result = outcome.auditSteps.find((step) => step.stepId === stepId)?.result;
  if (result === undefined) throw new Error(`Expected audit result for ${stepId}.`);
  return BigInt(result);
}

describe('computeTax for the NEW regime', () => {
  it.each(taxVectors)('$id matches its exact paise vector', (vector) => {
    const outcome = computeTax(toTaxInput(vector.input));
    expect(outcome.status).toBe('OK');
    expect(outcome.reason).toBeUndefined();
    expect(outcome.result?.totalTax).toBe(BigInt(vector.expected.totalTaxPaise));
    expect(outcome.auditSteps.map((step) => step.stepId)).toEqual(expectedAuditStepIds);
    expect(outcome.auditSteps.every((step) => expectedAuditRuleIds.includes(step.ruleId))).toBe(true);
    expect(outcome.auditSteps.every((step) => step.verified || step.statuteRef === null)).toBe(true);
    for (const step of outcome.auditSteps) {
      if (step.statuteRef !== null) expect(step.statuteRef).not.toMatch(/\d+\s*\(/);
    }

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
      unrelievedSurchargePaise: auditResultPaise(
        outcome,
        'TAX.NEW.SURCHARGE_UNRELIEVED',
      ),
      surchargeCapPaise: auditResultPaise(outcome, 'TAX.NEW.SURCHARGE_CAP'),
      surchargePaise: breakdown.surcharge,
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

  it('snapshots rebate, relief, NPS, and special-rate audit traces', () => {
    const snapshots = auditSnapshotVectorIds.map((vectorId) => {
      const vector = taxVectors.find((item) => item.id === vectorId);
      if (vector === undefined) throw new Error(`Expected ${vectorId} in the tax fixtures.`);
      const outcome = computeTax(toTaxInput(vector.input));
      if (outcome.status !== 'OK') {
        throw new Error(`Expected ${vector.id} to return a successful tax result.`);
      }
      return { vectorId: vector.id, auditSteps: outcome.auditSteps };
    });

    expect(snapshots).toMatchSnapshot();
  });

  it('marks steps using unverified inputs and their dependent results as unverified', () => {
    const vector = taxVectors.find((item) => item.id === 'TV-08');
    if (vector === undefined) throw new Error('Expected TV-08 in the tax fixtures.');
    const outcome = computeTax(toTaxInput(vector.input));
    const standardDeduction = outcome.auditSteps.find(
      (step) => step.stepId === 'TAX.NEW.STANDARD_DEDUCTION',
    );
    const npsCap = outcome.auditSteps.find((step) => step.stepId === 'TAX.NEW.NPS_CAP');
    const normalTaxable = outcome.auditSteps.find(
      (step) => step.stepId === 'TAX.NEW.NORMAL_TAXABLE',
    );
    const specialTax = outcome.auditSteps.find((step) => step.stepId === 'TAX.NEW.SPECIAL_TAX');
    const surcharge = outcome.auditSteps.find((step) => step.stepId === 'TAX.NEW.SURCHARGE');

    expect(standardDeduction?.verified).toBe(true);
    expect(npsCap?.verified).toBe(false);
    expect(normalTaxable?.verified).toBe(false);
    expect(specialTax?.verified).toBe(true);
    expect(surcharge?.verified).toBe(false);
    expect(npsCap?.statuteRef).toBeNull();
  });

  it('returns an explicit unsupported result for the COMPARE regime', () => {
    const base = toTaxInput(taxVectors[0]!.input);
    expect(computeTax({ ...base, regime: 'COMPARE' })).toMatchObject({
      status: 'UNSUPPORTED',
      reason: expect.any(String),
      auditSteps: [],
    });
  });

  it('returns an explicit unsupported result for unverified statutory rounding', () => {
    const base = toTaxInput(taxVectors[0]!.input);
    expect(computeTax({ ...base, roundingMode: 'STATUTORY_10' }).status).toBe('UNSUPPORTED');
  });

  it.each([
    ['STCG', { stcgEquity: 1n }],
    ['LTCG', { ltcgEquityGross: 1n }],
  ] as const)('returns unsupported for surcharge with special-rate %s income', (_kind, gain) => {
    const base = toTaxInput(taxVectors[0]!.input);
    expect(computeTax({ ...base, ...gain, surchargeEnabled: true })).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'UNSUPPORTED_SURCHARGE_WITH_SPECIAL_INCOME',
      auditSteps: [],
    });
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
