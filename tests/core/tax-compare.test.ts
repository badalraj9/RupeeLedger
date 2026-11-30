import { describe, expect, it } from 'vitest';
import { compareRegimes } from '../../src/core/tax/compare';
import { computeOldTax } from '../../src/core/tax/compute-old';
import type { TaxInput } from '../../src/core/types';

function compareInput(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    regime: 'COMPARE',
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

describe('compareRegimes', () => {
  it('prefers NEW on equal tax and produces deterministic audit output', () => {
    const input = compareInput();
    const first = compareRegimes(input);
    const second = compareRegimes(input);

    expect(first).toEqual(second);
    expect(first.status).toBe('OK');
    expect(first.result?.recommended).toBe('NEW');
    expect(first.result?.savings).toBe(0n);
    expect(first.result?.breakEvenDeductionPaise).toBeNull();
    expect(first.auditSteps[0]?.stepId).toBe('TAX.NEW.STANDARD_DEDUCTION');
    expect(first.auditSteps.some((step) => step.stepId === 'TAX.OLD.STANDARD_DEDUCTION')).toBe(true);
    expect(first.auditSteps.slice(-3).map((step) => step.stepId)).toEqual([
      'TAX.COMPARE.RECOMMENDATION',
      'TAX.COMPARE.COMPONENT_DIFFERENCES',
      'TAX.COMPARE.BREAK_EVEN_DEDUCTION',
    ]);
  });

  it('reports component differences as OLD minus NEW', () => {
    const outcome = compareRegimes(
      compareInput({
        grossSalary: 500_000_000n,
        sec123: 15_000_000n,
        sec126: 5_000_000n,
        homeLoanInterest: 20_000_000n,
      }),
    );

    expect(outcome.status).toBe('OK');
    expect(outcome.result?.recommended).toBe('NEW');
    expect(outcome.result?.savings).toBe(12_480_000n);
    expect(outcome.result?.componentDifferences.totalTax).toBe(12_480_000n);
    expect(outcome.result?.breakEvenDeductionPaise).toBe(40_100_000n);
    expect(outcome.auditSteps.at(-1)).toMatchObject({
      stepId: 'TAX.COMPARE.BREAK_EVEN_DEDUCTION',
      result: '40100000',
      verified: false,
      statuteRef: null,
    });
  });

  it('returns null when OLD does not win within the five-lakh search bound', () => {
    const outcome = compareRegimes(compareInput({ grossSalary: 100_000_000n }));

    expect(outcome.status).toBe('OK');
    expect(outcome.result?.recommended).toBe('NEW');
    expect(outcome.result?.breakEvenDeductionPaise).toBeNull();
    expect(outcome.auditSteps.at(-1)?.inputs.evaluatedCandidates).toBe('501');
  });

  it('returns unsupported when either regime calculation is unsupported', () => {
    expect(
      compareRegimes(compareInput({ surchargeEnabled: true })),
    ).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'OLD-regime surcharge is unsupported because SPR-09 does not define its cap.',
      auditSteps: [],
    });
  });

  it('keeps hypothetical deductions explicit and unverified in the OLD audit', () => {
    const outcome = computeOldTax(
      compareInput({ regime: 'OLD', grossSalary: 200_000_000n }),
      1n,
    );
    const normalTaxable = outcome.auditSteps.find(
      (step) => step.stepId === 'TAX.OLD.NORMAL_TAXABLE',
    );

    expect(outcome.status).toBe('OK');
    expect(normalTaxable?.inputs.hypotheticalAggregateOldDeductionPaise).toBe('1');
    expect(normalTaxable?.verified).toBe(false);
    expect(normalTaxable?.statuteRef).toBeNull();
  });

  it('rejects a negative hypothetical aggregate OLD deduction', () => {
    expect(
      computeOldTax(compareInput({ regime: 'OLD' }), -1n),
    ).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'The hypothetical aggregate OLD deduction cannot be negative.',
      auditSteps: [],
    });
  });
});
