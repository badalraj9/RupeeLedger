import { describe, expect, it } from 'vitest';
import { computeTax } from '../../src/core/tax/compute';
import type { AuditStep, TaxInput } from '../../src/core/types';
import { loadVectorFixtures, type TaxVector } from '../../src/tests-support/vector-loader';

const taxVectors = loadVectorFixtures().filter(
  (fixture): fixture is TaxVector => fixture.kind === 'tax' && fixture.id === 'TV-07',
);
const oldRegimeVector = taxVectors[0]!;

const expectedOldAuditStepIds = [
  'TAX.OLD.STANDARD_DEDUCTION',
  'TAX.OLD.HRA_EXEMPTION',
  'TAX.OLD.SEC123_DEDUCTION',
  'TAX.OLD.SEC126_DEDUCTION',
  'TAX.OLD.HOME_LOAN_INTEREST',
  'TAX.OLD.NPS_CAP',
  'TAX.OLD.NPS_DEDUCTION',
  'TAX.OLD.NORMAL_TAXABLE',
  'TAX.OLD.TOTAL_INCOME',
  'TAX.OLD.LTCG_EXEMPTION',
  'TAX.OLD.STCG_TAX',
  'TAX.OLD.LTCG_TAX',
  'TAX.OLD.SPECIAL_TAX',
  'TAX.OLD.SLAB_TAX',
  'TAX.OLD.REBATE',
  'TAX.OLD.MARGINAL_RELIEF',
  'TAX.OLD.SLAB_AFTER',
  'TAX.OLD.TAX_BEFORE_SURCHARGE',
  'TAX.OLD.SURCHARGE',
  'TAX.OLD.CESS',
  'TAX.OLD.TOTAL_TAX',
  'TAX.OLD.EFFECTIVE_RATE',
] as const;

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

function oldTaxInput(overrides: Partial<TaxInput> = {}): TaxInput {
  return { ...toTaxInput(oldRegimeVector.input), ...overrides };
}

function auditStep(outcome: ReturnType<typeof computeTax>, stepId: string): AuditStep {
  const step = outcome.auditSteps.find((item) => item.stepId === stepId);
  if (step === undefined) throw new Error(`Expected audit step ${stepId}.`);
  return step;
}

describe('computeTax for the OLD regime', () => {
  it('matches the exact TV-07 total and intermediates', () => {
    const outcome = computeTax(toTaxInput(oldRegimeVector.input));

    expect(outcome.status).toBe('OK');
    expect(outcome.result?.regime).toBe('OLD');
    expect(outcome.result?.totalTax).toBe(BigInt(oldRegimeVector.expected.totalTaxPaise));
    expect(outcome.result?.normalTaxable).toBe(
      BigInt(oldRegimeVector.expected.intermediates.normalTaxablePaise ?? '-1'),
    );
    expect(outcome.result?.slabTax).toBe(
      BigInt(oldRegimeVector.expected.intermediates.slabTaxPaise ?? '-1'),
    );
    expect(outcome.result?.cess).toBe(
      BigInt(oldRegimeVector.expected.intermediates.cessPaise ?? '-1'),
    );
    expect(outcome.auditSteps.map((step) => step.stepId)).toEqual(expectedOldAuditStepIds);
    expect(outcome.auditSteps.every((step) => step.ruleId.length > 0)).toBe(true);
    for (const step of outcome.auditSteps) {
      if (step.statuteRef !== null) expect(step.statuteRef).not.toMatch(/\d+\s*\(/);
    }
  });

  it.each([
    ['HRA received cap', { hraReceived: 2_000_000n, rentPaid: 20_000_000n, metro: true }, 2_000_000n],
    ['rent less basic DA cap', { hraReceived: 10_000_000n, rentPaid: 3_000_000n, metro: true }, 2_000_000n],
    ['metro basic DA cap', { hraReceived: 10_000_000n, rentPaid: 20_000_000n, metro: true }, 5_000_000n],
    ['non-metro basic DA cap', { hraReceived: 10_000_000n, rentPaid: 20_000_000n, metro: false }, 4_000_000n],
    ['zero floor', { hraReceived: 10_000_000n, rentPaid: 1_000_000n, metro: true }, 0n],
  ] as const)(
    'applies the HRA %s',
    (_caseName, hraInputs, expectedPaise) => {
      const outcome = computeTax(
        oldTaxInput({ basicDa: 10_000_000n, ...hraInputs }),
      );
      expect(auditStep(outcome, 'TAX.OLD.HRA_EXEMPTION').result).toBe(expectedPaise.toString());
    },
  );

  it('caps section 123, home-loan interest, and employer NPS, and accepts the user-capped section 126 amount', () => {
    const outcome = computeTax(
      oldTaxInput({
        basicDa: 20_000_000n,
        employerNps: 10_000_000n,
        sec123: 30_000_000n,
        sec126: 4_000_000n,
        homeLoanInterest: 30_000_000n,
      }),
    );

    expect(auditStep(outcome, 'TAX.OLD.SEC123_DEDUCTION').result).toBe('15000000');
    expect(auditStep(outcome, 'TAX.OLD.SEC126_DEDUCTION').result).toBe('4000000');
    expect(auditStep(outcome, 'TAX.OLD.HOME_LOAN_INTEREST').result).toBe('20000000');
    expect(auditStep(outcome, 'TAX.OLD.NPS_CAP').result).toBe('2000000');
    expect(auditStep(outcome, 'TAX.OLD.NPS_DEDUCTION').result).toBe('2000000');
  });

  it('caps standard deduction at gross salary', () => {
    const outcome = computeTax(oldTaxInput({ grossSalary: 2_000_000n }));
    expect(auditStep(outcome, 'TAX.OLD.STANDARD_DEDUCTION').result).toBe('2000000');
    expect(outcome.result?.normalTaxable).toBe(0n);
  });

  it('applies the old-regime rebate at its total-income limit and not above it', () => {
    const atLimit = computeTax(oldTaxInput({ grossSalary: 55_000_000n }));
    const aboveLimit = computeTax(
      oldTaxInput({ grossSalary: 55_000_000n, stcgEquity: 1_000_000n }),
    );

    expect(atLimit.result?.totalIncome).toBe(50_000_000n);
    expect(atLimit.result?.rebate).toBe(1_250_000n);
    expect(aboveLimit.result?.totalIncome).toBe(51_000_000n);
    expect(aboveLimit.result?.rebate).toBe(0n);
  });

  it('keeps special-rate tax outside the old-regime rebate', () => {
    const outcome = computeTax(
      oldTaxInput({ grossSalary: 52_000_000n, stcgEquity: 1_000_000n }),
    );

    expect(outcome.result?.totalIncome).toBe(48_000_000n);
    expect(outcome.result?.rebate).toBe(1_100_000n);
    expect(outcome.result?.specialTax).toBe(200_000n);
    expect(outcome.result?.totalTax).toBe(208_000n);
  });

  it('marks values dependent on the unverified NPS rate as unverified', () => {
    const outcome = computeTax(oldTaxInput());
    expect(auditStep(outcome, 'TAX.OLD.NPS_CAP').verified).toBe(false);
    expect(auditStep(outcome, 'TAX.OLD.NPS_CAP').statuteRef).toBeNull();
    expect(auditStep(outcome, 'TAX.OLD.NORMAL_TAXABLE').verified).toBe(false);
    expect(auditStep(outcome, 'TAX.OLD.REBATE').verified).toBe(false);
    expect(auditStep(outcome, 'TAX.OLD.CESS').verified).toBe(false);
  });

  it('snapshots the old-regime calculation audit trace', () => {
    const outcome = computeTax(toTaxInput(oldRegimeVector.input));
    expect(outcome.auditSteps).toMatchSnapshot();
  });

  it('keeps old-regime surcharge unsupported without a registered old-regime cap', () => {
    expect(computeTax(oldTaxInput({ surchargeEnabled: true }))).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'OLD-regime surcharge is unsupported because SPR-09 does not define its cap.',
      auditSteps: [],
    });
  });

  it('keeps statutory rounding unsupported', () => {
    expect(computeTax(oldTaxInput({ roundingMode: 'STATUTORY_10' })).status).toBe('UNSUPPORTED');
  });
});
