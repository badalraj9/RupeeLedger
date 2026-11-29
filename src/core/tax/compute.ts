import { AuditBuilder } from '../audit/builder';
import { divRoundHalfEven } from '../math/round';
import { applyBps } from '../math/rate';
import { STATUTORY_PARAMETERS } from '../params';
import type { Result, TaxBreakdown, TaxInput } from '../types';
import { slabTaxNew } from './slabs';

function unsupported(reason: string): Result<TaxBreakdown> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

export function computeTax(input: TaxInput): Result<TaxBreakdown> {
  if (input.regime !== 'NEW') {
    return unsupported('Only the NEW regime is supported by this task.');
  }
  if (input.surchargeEnabled) {
    return unsupported('Surcharge is not supported until the surcharge task is implemented.');
  }
  if (input.roundingMode === 'STATUTORY_10') {
    return unsupported('Statutory rounding is unverified and is not supported.');
  }
  if (input.stcgEquity < 0n || input.ltcgEquityGross < 0n) {
    return unsupported('Capital gains must be non-negative after loss set-off.');
  }

  const standardDeductionPaise =
    input.grossSalary < STATUTORY_PARAMETERS['SPR-05'].value.newRegimePaise
      ? input.grossSalary
      : STATUTORY_PARAMETERS['SPR-05'].value.newRegimePaise;
  const employerNpsCapPaise = applyBps(
    input.basicDa,
    STATUTORY_PARAMETERS['SPR-07'].value.newRegimeEmployerNpsCapBps,
  );
  const employerNpsDeductionPaise =
    input.employerNps < employerNpsCapPaise ? input.employerNps : employerNpsCapPaise;
  const incomeAfterDeductionsPaise =
    input.grossSalary +
    input.otherNormalIncome -
    standardDeductionPaise -
    employerNpsDeductionPaise;
  const normalTaxablePaise = incomeAfterDeductionsPaise > 0n ? incomeAfterDeductionsPaise : 0n;
  const totalIncomePaise =
    normalTaxablePaise + input.stcgEquity + input.ltcgEquityGross;

  const ltcgTaxablePaise =
    input.ltcgEquityGross > STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgExemptionPaise
      ? input.ltcgEquityGross - STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgExemptionPaise
      : 0n;
  const specialTaxPaise =
    applyBps(input.stcgEquity, STATUTORY_PARAMETERS['SPR-06'].value.equityStcgRateBps) +
    applyBps(ltcgTaxablePaise, STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgRateBps);
  const slabTaxPaise = slabTaxNew(normalTaxablePaise);

  const rebateLimitPaise = STATUTORY_PARAMETERS['SPR-04'].value.totalIncomeLimitPaise;
  const maximumRebatePaise = STATUTORY_PARAMETERS['SPR-04'].value.maximumRebatePaise;
  let rebatePaise = 0n;
  let marginalReliefPaise = 0n;
  let slabTaxAfterPaise = slabTaxPaise;

  if (totalIncomePaise <= rebateLimitPaise) {
    rebatePaise = slabTaxPaise < maximumRebatePaise ? slabTaxPaise : maximumRebatePaise;
    slabTaxAfterPaise = slabTaxPaise - rebatePaise;
  } else {
    const excessPaise = totalIncomePaise - rebateLimitPaise;
    const maximumSlabAfterReliefPaise =
      excessPaise > specialTaxPaise ? excessPaise - specialTaxPaise : 0n;
    slabTaxAfterPaise =
      slabTaxPaise < maximumSlabAfterReliefPaise
        ? slabTaxPaise
        : maximumSlabAfterReliefPaise;
    // R-103: Relief reduces slab tax only, preserving all special-rate tax.
    marginalReliefPaise = slabTaxPaise - slabTaxAfterPaise;
  }

  const taxBeforeSurchargePaise = slabTaxAfterPaise + specialTaxPaise;
  const surchargePaise = 0n;
  const cessPaise = applyBps(
    taxBeforeSurchargePaise + surchargePaise,
    STATUTORY_PARAMETERS['SPR-13'].value.rateBps,
  );
  const totalTaxPaise = taxBeforeSurchargePaise + surchargePaise + cessPaise;
  const effectiveRateBps =
    totalIncomePaise > 0n
      ? divRoundHalfEven(totalTaxPaise * 10_000n, totalIncomePaise)
      : 0n;

  const result: TaxBreakdown = {
    regime: 'NEW',
    normalTaxable: normalTaxablePaise,
    totalIncome: totalIncomePaise,
    slabTax: slabTaxPaise,
    rebate: rebatePaise,
    marginalRelief: marginalReliefPaise,
    slabTaxAfter: slabTaxAfterPaise,
    specialTax: specialTaxPaise,
    surcharge: surchargePaise,
    cess: cessPaise,
    totalTax: totalTaxPaise,
    effectiveRateBps,
  };

  const auditSteps = new AuditBuilder()
    .addStep({
      stepId: 'tax-new-summary',
      ruleId: 'R-101',
      statuteRef: null,
      description: 'NEW-regime tax summary; employer NPS rate SPR-07 is unverified.',
      inputs: {
        normalTaxablePaise: normalTaxablePaise.toString(),
        totalIncomePaise: totalIncomePaise.toString(),
        slabTaxPaise: slabTaxPaise.toString(),
        rebatePaise: rebatePaise.toString(),
        marginalReliefPaise: marginalReliefPaise.toString(),
        specialTaxPaise: specialTaxPaise.toString(),
        cessRateBps: STATUTORY_PARAMETERS['SPR-13'].value.rateBps.toString(),
      },
      formula: 'totalTax = slabTaxAfter + specialTax + surcharge + cess',
      result: totalTaxPaise.toString(),
      verified: STATUTORY_PARAMETERS['SPR-07'].verified,
    })
    .build();

  return { status: 'OK', result, auditSteps };
}
