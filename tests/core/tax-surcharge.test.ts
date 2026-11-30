import { describe, expect, it } from 'vitest';
import { STATUTORY_PARAMETERS } from '../../src/core/params';
import { computeTax } from '../../src/core/tax/compute';
import { slabTaxNew } from '../../src/core/tax/slabs';
import type { TaxInput } from '../../src/core/types';

const surchargeParameters = STATUTORY_PARAMETERS['SPR-09'].value;
const firstBand = surchargeParameters.surchargeBands[0]!;
const secondBand = surchargeParameters.surchargeBands[1]!;
const thirdBand = surchargeParameters.surchargeBands[2]!;

const thresholdCases = [
  { thresholdPaise: firstBand.thresholdPaise, rateAtPaise: 0n, rateAbovePaise: firstBand.rateBps },
  {
    thresholdPaise: secondBand.thresholdPaise,
    rateAtPaise: firstBand.rateBps,
    rateAbovePaise: secondBand.rateBps,
  },
  {
    thresholdPaise: thirdBand.thresholdPaise,
    rateAtPaise: secondBand.rateBps,
    rateAbovePaise: thirdBand.rateBps,
  },
] as const;

function taxInput(normalTaxablePaise: bigint, surchargeEnabled = true): TaxInput {
  return {
    regime: 'NEW',
    ageBand: 'BELOW_60',
    grossSalary:
      normalTaxablePaise + STATUTORY_PARAMETERS['SPR-05'].value.newRegimePaise,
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
    surchargeEnabled,
    roundingMode: 'NONE',
  };
}

function auditStepResult(outcome: ReturnType<typeof computeTax>, stepId: string): string {
  const result = outcome.auditSteps.find((step) => step.stepId === stepId)?.result;
  if (result === undefined) throw new Error(`Expected audit step ${stepId}.`);
  return result;
}

function auditStepInput(
  outcome: ReturnType<typeof computeTax>,
  stepId: string,
  inputName: string,
): string {
  const step = outcome.auditSteps.find((item) => item.stepId === stepId);
  const value = step?.inputs[inputName];
  if (value === undefined) throw new Error(`Expected ${inputName} on audit step ${stepId}.`);
  return value;
}

function totalBeforeCess(outcome: ReturnType<typeof computeTax>): bigint {
  if (outcome.result === undefined) throw new Error('Expected a tax breakdown.');
  return outcome.result.slabTaxAfter + outcome.result.specialTax + outcome.result.surcharge;
}

describe('new-regime surcharge and marginal relief', () => {
  it.each(thresholdCases)(
    'changes surcharge rate only above threshold $thresholdPaise paise',
    ({ thresholdPaise, rateAtPaise, rateAbovePaise }) => {
      const atThreshold = computeTax(taxInput(thresholdPaise));
      const onePaiseAbove = computeTax(taxInput(thresholdPaise + 1n));

      expect(atThreshold.status).toBe('OK');
      expect(onePaiseAbove.status).toBe('OK');
      expect(
        BigInt(auditStepInput(atThreshold, 'TAX.NEW.SURCHARGE_UNRELIEVED', 'rateBps')),
      ).toBe(rateAtPaise);
      expect(
        BigInt(auditStepInput(onePaiseAbove, 'TAX.NEW.SURCHARGE_UNRELIEVED', 'rateBps')),
      ).toBe(rateAbovePaise);
      expect(totalBeforeCess(onePaiseAbove)).toBe(totalBeforeCess(atThreshold) + 1n);
      if (onePaiseAbove.result === undefined) throw new Error('Expected a tax breakdown.');
      expect(onePaiseAbove.result.marginalRelief).toBe(
        BigInt(auditStepResult(onePaiseAbove, 'TAX.NEW.SURCHARGE_UNRELIEVED')) -
          onePaiseAbove.result.surcharge,
      );
    },
  );

  it('matches TV-09 including the recursive threshold cap and cess', () => {
    const normalTaxablePaise = 510_000_000n;
    const outcome = computeTax(taxInput(normalTaxablePaise));

    expect(outcome.result?.normalTaxable).toBe(normalTaxablePaise);
    expect(outcome.result?.slabTax).toBe(111_000_000n);
    expect(auditStepResult(outcome, 'TAX.NEW.SURCHARGE_UNRELIEVED')).toBe('11100000');
    expect(auditStepResult(outcome, 'TAX.NEW.SURCHARGE_CAP')).toBe('118000000');
    expect(outcome.result?.surcharge).toBe(7_000_000n);
    expect(outcome.result?.marginalRelief).toBe(4_100_000n);
    expect(outcome.result?.cess).toBe(4_720_000n);
    expect(outcome.result?.totalTax).toBe(122_720_000n);
    for (const stepId of [
      'TAX.NEW.SURCHARGE_UNRELIEVED',
      'TAX.NEW.SURCHARGE_CAP',
      'TAX.NEW.SURCHARGE_MARGINAL_RELIEF',
      'TAX.NEW.SURCHARGE',
    ]) {
      const step = outcome.auditSteps.find((item) => item.stepId === stepId);
      expect(step?.verified).toBe(false);
      expect(step?.statuteRef).toBeNull();
    }
  });

  it('uses the configured maximum rate above the final threshold', () => {
    const normalTaxablePaise = thirdBand.thresholdPaise + 100_000_000n;
    const outcome = computeTax(taxInput(normalTaxablePaise));

    expect(
      BigInt(auditStepInput(outcome, 'TAX.NEW.SURCHARGE_UNRELIEVED', 'rateBps')),
    ).toBe(surchargeParameters.newRegimeMaximumRateBps);
  });

  it('does not apply surcharge when the user disables the flag', () => {
    const outcome = computeTax(taxInput(510_000_000n, false));
    expect(outcome.result?.surcharge).toBe(0n);
  });

  it('keeps the base tax calculation free of surcharge at the first threshold', () => {
    const outcome = computeTax(taxInput(firstBand.thresholdPaise));
    expect(outcome.result?.surcharge).toBe(0n);
    expect(outcome.result?.marginalRelief).toBe(0n);
    expect(outcome.result?.totalTax).toBe(
      slabTaxNew(firstBand.thresholdPaise) +
        (outcome.result?.cess ?? 0n),
    );
  });
});
