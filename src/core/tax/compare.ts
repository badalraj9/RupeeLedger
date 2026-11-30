import { AuditBuilder } from '../audit/builder';
import type { AuditStep, Paise, Result, TaxBreakdown, TaxComparison, TaxInput } from '../types';
import { computeOldTax } from './compute-old';
import { computeTax } from './compute';

const BREAK_EVEN_STEP_PAISE = 1_000n * 100n;
const BREAK_EVEN_MAX_PAISE = 500_000n * 100n;

interface BreakEvenSearch {
  deductionPaise: Paise | null;
  evaluatedCandidates: bigint;
}

function unsupported(reason: string): Result<TaxComparison> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

function compareBreakdowns(
  newTax: TaxBreakdown,
  oldTax: TaxBreakdown,
): TaxComparison['componentDifferences'] {
  return {
    normalTaxable: oldTax.normalTaxable - newTax.normalTaxable,
    totalIncome: oldTax.totalIncome - newTax.totalIncome,
    slabTax: oldTax.slabTax - newTax.slabTax,
    rebate: oldTax.rebate - newTax.rebate,
    marginalRelief: oldTax.marginalRelief - newTax.marginalRelief,
    slabTaxAfter: oldTax.slabTaxAfter - newTax.slabTaxAfter,
    specialTax: oldTax.specialTax - newTax.specialTax,
    surcharge: oldTax.surcharge - newTax.surcharge,
    cess: oldTax.cess - newTax.cess,
    totalTax: oldTax.totalTax - newTax.totalTax,
    effectiveRateBps: oldTax.effectiveRateBps - newTax.effectiveRateBps,
  };
}

function searchBreakEvenDeduction(
  oldInput: TaxInput,
  newTaxPaise: Paise,
): Result<BreakEvenSearch> {
  let evaluatedCandidates = 0n;

  // R-107: Keep existing OLD claims fixed while sweeping the hypothetical aggregate deduction.
  for (
    let deductionPaise = 0n;
    deductionPaise <= BREAK_EVEN_MAX_PAISE;
    deductionPaise += BREAK_EVEN_STEP_PAISE
  ) {
    evaluatedCandidates += 1n;
    const oldOutcome = computeOldTax(oldInput, deductionPaise);
    if (oldOutcome.status !== 'OK' || oldOutcome.result === undefined) {
      return {
        status: oldOutcome.status,
        reason: oldOutcome.reason ?? 'The OLD-regime deduction search could not be evaluated.',
        auditSteps: oldOutcome.auditSteps,
      };
    }
    if (oldOutcome.result.totalTax < newTaxPaise) {
      return {
        status: 'OK',
        result: { deductionPaise, evaluatedCandidates },
        auditSteps: [],
      };
    }
  }

  return {
    status: 'OK',
    result: { deductionPaise: null, evaluatedCandidates },
    auditSteps: [],
  };
}

function recommendationAudit(
  newTax: TaxBreakdown,
  oldTax: TaxBreakdown,
  recommended: 'NEW' | 'OLD',
  savingsPaise: Paise,
  verified: boolean,
): AuditStep {
  return {
    stepId: 'TAX.COMPARE.RECOMMENDATION',
    ruleId: 'R-107',
    statuteRef: null,
    description: 'Recommend the lower-tax regime; ties go to NEW.',
    inputs: {
      newTotalTaxPaise: newTax.totalTax.toString(),
      oldTotalTaxPaise: oldTax.totalTax.toString(),
    },
    formula: 'recommended = NEW when newTax <= oldTax; otherwise OLD',
    result: `${recommended}; savingsPaise=${savingsPaise.toString()}`,
    verified,
  };
}

function componentDifferenceAudit(
  differences: TaxComparison['componentDifferences'],
  verified: boolean,
): AuditStep {
  const values = [
    `normalTaxablePaise=${differences.normalTaxable.toString()}`,
    `totalIncomePaise=${differences.totalIncome.toString()}`,
    `slabTaxPaise=${differences.slabTax.toString()}`,
    `rebatePaise=${differences.rebate.toString()}`,
    `marginalReliefPaise=${differences.marginalRelief.toString()}`,
    `slabTaxAfterPaise=${differences.slabTaxAfter.toString()}`,
    `specialTaxPaise=${differences.specialTax.toString()}`,
    `surchargePaise=${differences.surcharge.toString()}`,
    `cessPaise=${differences.cess.toString()}`,
    `totalTaxPaise=${differences.totalTax.toString()}`,
    `effectiveRateBps=${differences.effectiveRateBps.toString()}`,
  ];

  return {
    stepId: 'TAX.COMPARE.COMPONENT_DIFFERENCES',
    ruleId: 'R-107',
    statuteRef: null,
    description: 'Report every OLD-minus-NEW tax breakdown component.',
    inputs: { direction: 'OLD minus NEW' },
    formula: 'componentDifference = oldComponent - newComponent',
    result: values.join('; '),
    verified,
  };
}

export function compareRegimes(input: TaxInput): Result<TaxComparison> {
  if (input.regime !== 'COMPARE') {
    return unsupported('Regime comparison requires regime COMPARE.');
  }

  const newOutcome = computeTax({ ...input, regime: 'NEW' });
  if (newOutcome.status !== 'OK' || newOutcome.result === undefined) {
    return unsupported(newOutcome.reason ?? 'The NEW-regime comparison result is unavailable.');
  }
  const oldInput: TaxInput = { ...input, regime: 'OLD' };
  const oldOutcome = computeTax(oldInput);
  if (oldOutcome.status !== 'OK' || oldOutcome.result === undefined) {
    return unsupported(oldOutcome.reason ?? 'The OLD-regime comparison result is unavailable.');
  }

  const breakEvenOutcome = searchBreakEvenDeduction(
    oldInput,
    newOutcome.result.totalTax,
  );
  if (breakEvenOutcome.status !== 'OK' || breakEvenOutcome.result === undefined) {
    return unsupported(
      breakEvenOutcome.reason ?? 'The OLD-regime break-even search is unavailable.',
    );
  }

  const newTax = newOutcome.result;
  const oldTax = oldOutcome.result;
  const recommended = newTax.totalTax <= oldTax.totalTax ? 'NEW' : 'OLD';
  const savingsPaise =
    recommended === 'NEW'
      ? oldTax.totalTax - newTax.totalTax
      : newTax.totalTax - oldTax.totalTax;
  const componentDifferences = compareBreakdowns(newTax, oldTax);
  const sourceAuditSteps = [...newOutcome.auditSteps, ...oldOutcome.auditSteps];
  const sourceVerified = sourceAuditSteps.every((step) => step.verified);
  const comparisonAuditSteps = new AuditBuilder()
    .addStep(
      recommendationAudit(newTax, oldTax, recommended, savingsPaise, sourceVerified),
    )
    .addStep(componentDifferenceAudit(componentDifferences, sourceVerified))
    .addStep({
      stepId: 'TAX.COMPARE.BREAK_EVEN_DEDUCTION',
      ruleId: 'R-107',
      statuteRef: null,
      description:
        'Find the smallest hypothetical aggregate OLD deduction that makes OLD tax strictly lower; current claims stay fixed.',
      inputs: {
        stepPaise: BREAK_EVEN_STEP_PAISE.toString(),
        maximumPaise: BREAK_EVEN_MAX_PAISE.toString(),
        evaluatedCandidates: breakEvenOutcome.result.evaluatedCandidates.toString(),
      },
      formula:
        'first deduction in [0, maximum] by step where oldTaxWithAdditionalAggregateDeduction < newTax',
      result: breakEvenOutcome.result.deductionPaise?.toString() ?? 'NONE',
      verified: false,
    })
    .build();

  const result: TaxComparison = {
    new: newTax,
    old: oldTax,
    recommended,
    savings: savingsPaise,
    componentDifferences,
    breakEvenDeductionPaise: breakEvenOutcome.result.deductionPaise,
  };

  return {
    status: 'OK',
    result,
    auditSteps: [...sourceAuditSteps, ...comparisonAuditSteps],
  };
}
