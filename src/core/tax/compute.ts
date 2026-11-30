import { AuditBuilder } from '../audit/builder';
import { divRoundHalfEven } from '../math/round';
import { applyBps } from '../math/rate';
import { STATUTORY_PARAMETERS } from '../params';
import type { Result, TaxBreakdown, TaxInput } from '../types';
import { computeOldTax } from './compute-old';
import { slabTaxNew } from './slabs';
import { calculateNewRegimeSurcharge } from './surcharge';

function unsupported(reason: string): Result<TaxBreakdown> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

export function computeTax(input: TaxInput): Result<TaxBreakdown> {
  if (input.regime === 'OLD') {
    return computeOldTax(input);
  }
  if (input.regime !== 'NEW') {
    return unsupported('Only NEW and OLD regimes are supported by this task.');
  }
  if (input.roundingMode === 'STATUTORY_10') {
    return unsupported('Statutory rounding is unverified and is not supported.');
  }
  if (input.stcgEquity < 0n || input.ltcgEquityGross < 0n) {
    return unsupported('Capital gains must be non-negative after loss set-off.');
  }
  if (input.surchargeEnabled && (input.stcgEquity !== 0n || input.ltcgEquityGross !== 0n)) {
    return unsupported('UNSUPPORTED_SURCHARGE_WITH_SPECIAL_INCOME');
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
  const stcgTaxPaise = applyBps(
    input.stcgEquity,
    STATUTORY_PARAMETERS['SPR-06'].value.equityStcgRateBps,
  );
  const ltcgTaxPaise = applyBps(
    ltcgTaxablePaise,
    STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgRateBps,
  );
  const specialTaxPaise = stcgTaxPaise + ltcgTaxPaise;
  const slabTaxPaise = slabTaxNew(normalTaxablePaise);

  const rebateLimitPaise = STATUTORY_PARAMETERS['SPR-04'].value.totalIncomeLimitPaise;
  const maximumRebatePaise = STATUTORY_PARAMETERS['SPR-04'].value.maximumRebatePaise;
  const excessPaise =
    totalIncomePaise > rebateLimitPaise ? totalIncomePaise - rebateLimitPaise : 0n;
  let rebatePaise = 0n;
  let rebateMarginalReliefPaise = 0n;
  let slabTaxAfterPaise = slabTaxPaise;

  if (totalIncomePaise <= rebateLimitPaise) {
    rebatePaise = slabTaxPaise < maximumRebatePaise ? slabTaxPaise : maximumRebatePaise;
    slabTaxAfterPaise = slabTaxPaise - rebatePaise;
  } else {
    const maximumSlabAfterReliefPaise =
      excessPaise > specialTaxPaise ? excessPaise - specialTaxPaise : 0n;
    slabTaxAfterPaise =
      slabTaxPaise < maximumSlabAfterReliefPaise
        ? slabTaxPaise
        : maximumSlabAfterReliefPaise;
    // R-103: Relief reduces slab tax only, preserving all special-rate tax.
    rebateMarginalReliefPaise = slabTaxPaise - slabTaxAfterPaise;
  }

  const taxBeforeSurchargePaise = slabTaxAfterPaise + specialTaxPaise;
  const surchargeCalculation = calculateNewRegimeSurcharge(
    normalTaxablePaise,
    taxBeforeSurchargePaise,
    input.surchargeEnabled,
  );
  const surchargePaise = surchargeCalculation.surchargePaise;
  const marginalReliefPaise =
    rebateMarginalReliefPaise + surchargeCalculation.marginalReliefPaise;
  const cessPaise = applyBps(
    taxBeforeSurchargePaise + surchargePaise,
    STATUTORY_PARAMETERS['SPR-13'].value.rateBps,
  );
  const totalTaxPaise = taxBeforeSurchargePaise + surchargePaise + cessPaise;
  const effectiveRateBps =
    totalIncomePaise > 0n
      ? divRoundHalfEven(totalTaxPaise * 10_000n, totalIncomePaise)
      : 0n;
  const normalTaxableVerified =
    STATUTORY_PARAMETERS['SPR-05'].verified && STATUTORY_PARAMETERS['SPR-07'].verified;
  const totalIncomeVerified = normalTaxableVerified;
  const specialTaxVerified = STATUTORY_PARAMETERS['SPR-06'].verified;
  const slabTaxVerified = STATUTORY_PARAMETERS['SPR-01'].verified && normalTaxableVerified;
  const rebateVerified =
    STATUTORY_PARAMETERS['SPR-04'].verified && totalIncomeVerified && slabTaxVerified;
  const rebateMarginalReliefVerified =
    STATUTORY_PARAMETERS['SPR-04'].verified &&
    totalIncomeVerified &&
    slabTaxVerified &&
    specialTaxVerified;
  const slabTaxAfterVerified =
    slabTaxVerified && rebateVerified && rebateMarginalReliefVerified;
  const taxBeforeSurchargeVerified = slabTaxAfterVerified && specialTaxVerified;
  const surchargeVerified = STATUTORY_PARAMETERS['SPR-09'].verified;
  const surchargeMarginalReliefVerified =
    surchargeVerified && taxBeforeSurchargeVerified && input.surchargeEnabled;
  const totalMarginalReliefVerified =
    rebateMarginalReliefVerified &&
    (!input.surchargeEnabled || surchargeMarginalReliefVerified);
  const cessVerified =
    STATUTORY_PARAMETERS['SPR-13'].verified &&
    taxBeforeSurchargeVerified &&
    surchargeVerified;
  const totalTaxVerified = taxBeforeSurchargeVerified && surchargeVerified && cessVerified;
  const sections = STATUTORY_PARAMETERS['SPR-02'].value;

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
      stepId: 'TAX.NEW.STANDARD_DEDUCTION',
      ruleId: 'R-101',
      statuteRef: null,
      description: 'New-regime salary standard deduction, capped at gross salary.',
      inputs: {
        grossSalaryPaise: input.grossSalary.toString(),
        standardDeductionCapPaise:
          STATUTORY_PARAMETERS['SPR-05'].value.newRegimePaise.toString(),
      },
      formula: 'standardDeduction = min(grossSalary, standardDeductionCap)',
      result: standardDeductionPaise.toString(),
      verified: STATUTORY_PARAMETERS['SPR-05'].verified,
    })
    .addStep({
      stepId: 'TAX.NEW.NPS_CAP',
      ruleId: 'R-104',
      statuteRef: null,
      description: 'Employer NPS cap from SPR-07; the rate is unverified.',
      inputs: {
        basicDaPaise: input.basicDa.toString(),
        capRateBps:
          STATUTORY_PARAMETERS['SPR-07'].value.newRegimeEmployerNpsCapBps.toString(),
      },
      formula: 'employerNpsCap = applyBps(basicDa, capRate)',
      result: employerNpsCapPaise.toString(),
      verified: STATUTORY_PARAMETERS['SPR-07'].verified,
    })
    .addStep({
      stepId: 'TAX.NEW.NPS_DEDUCTION',
      ruleId: 'R-104',
      statuteRef: null,
      description: 'Employer NPS deduction limited by the unverified SPR-07 cap.',
      inputs: {
        employerNpsPaise: input.employerNps.toString(),
        employerNpsCapPaise: employerNpsCapPaise.toString(),
      },
      formula: 'employerNpsDeduction = min(employerNps, employerNpsCap)',
      result: employerNpsDeductionPaise.toString(),
      verified: STATUTORY_PARAMETERS['SPR-07'].verified,
    })
    .addStep({
      stepId: 'TAX.NEW.NORMAL_TAXABLE',
      ruleId: 'R-101',
      statuteRef: null,
      description: 'Normal taxable income after salary deduction and employer NPS.',
      inputs: {
        grossSalaryPaise: input.grossSalary.toString(),
        otherNormalIncomePaise: input.otherNormalIncome.toString(),
        standardDeductionPaise: standardDeductionPaise.toString(),
        employerNpsDeductionPaise: employerNpsDeductionPaise.toString(),
      },
      formula: 'normalTaxable = max(0, salary + otherIncome - standardDeduction - npsDeduction)',
      result: normalTaxablePaise.toString(),
      verified: normalTaxableVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.TOTAL_INCOME',
      ruleId: 'R-102',
      statuteRef: null,
      description: 'Total income for the rebate test includes both equity gains.',
      inputs: {
        normalTaxablePaise: normalTaxablePaise.toString(),
        stcgEquityPaise: input.stcgEquity.toString(),
        ltcgEquityGrossPaise: input.ltcgEquityGross.toString(),
      },
      formula: 'totalIncome = normalTaxable + stcgEquity + ltcgEquityGross',
      result: totalIncomePaise.toString(),
      verified: totalIncomeVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.LTCG_EXEMPTION',
      ruleId: 'SPR-06',
      statuteRef: sections.equityLtcg,
      description: 'Apply the annual equity LTCG exemption before computing LTCG tax.',
      inputs: {
        ltcgEquityGrossPaise: input.ltcgEquityGross.toString(),
        equityLtcgExemptionPaise:
          STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgExemptionPaise.toString(),
      },
      formula: 'ltcgTaxable = max(0, ltcgGross - equityLtcgExemption)',
      result: ltcgTaxablePaise.toString(),
      verified: STATUTORY_PARAMETERS['SPR-06'].verified,
    })
    .addStep({
      stepId: 'TAX.NEW.STCG_TAX',
      ruleId: 'SPR-06',
      statuteRef: sections.equityStcg,
      description: 'Tax equity short-term gains at the SPR-06 rate.',
      inputs: {
        stcgEquityPaise: input.stcgEquity.toString(),
        equityStcgRateBps: STATUTORY_PARAMETERS['SPR-06'].value.equityStcgRateBps.toString(),
      },
      formula: 'stcgTax = applyBps(stcgEquity, equityStcgRate)',
      result: stcgTaxPaise.toString(),
      verified: specialTaxVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.LTCG_TAX',
      ruleId: 'SPR-06',
      statuteRef: sections.equityLtcg,
      description: 'Tax equity long-term gains above the SPR-06 exemption.',
      inputs: {
        ltcgTaxablePaise: ltcgTaxablePaise.toString(),
        equityLtcgRateBps: STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgRateBps.toString(),
      },
      formula: 'ltcgTax = applyBps(ltcgTaxable, equityLtcgRate)',
      result: ltcgTaxPaise.toString(),
      verified: specialTaxVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SPECIAL_TAX',
      ruleId: 'R-101',
      statuteRef: `${sections.equityStcg}, ${sections.equityLtcg}`,
      description: 'Combined tax on equity short-term and long-term gains.',
      inputs: {
        stcgTaxPaise: stcgTaxPaise.toString(),
        ltcgTaxPaise: ltcgTaxPaise.toString(),
      },
      formula: 'specialTax = stcgTax + ltcgTax',
      result: specialTaxPaise.toString(),
      verified: specialTaxVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SLAB_TAX',
      ruleId: 'R-101',
      statuteRef: slabTaxVerified ? sections.newRegimeSlabs : null,
      description: 'Progressive new-regime slab tax on normal taxable income.',
      inputs: { normalTaxablePaise: normalTaxablePaise.toString() },
      formula: 'slabTax = slabTaxNew(normalTaxable)',
      result: slabTaxPaise.toString(),
      verified: slabTaxVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.REBATE',
      ruleId: 'R-102',
      statuteRef: rebateVerified ? sections.rebate : null,
      description: 'New-regime rebate applies only when total income is at or below its limit.',
      inputs: {
        totalIncomePaise: totalIncomePaise.toString(),
        totalIncomeLimitPaise: rebateLimitPaise.toString(),
        maximumRebatePaise: maximumRebatePaise.toString(),
        slabTaxPaise: slabTaxPaise.toString(),
      },
      formula: 'rebate = totalIncome <= limit ? min(maximumRebate, slabTax) : 0',
      result: rebatePaise.toString(),
      verified: rebateVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.REBATE_MARGINAL_RELIEF',
      ruleId: 'R-103',
      statuteRef: rebateMarginalReliefVerified ? sections.rebate : null,
      description: 'Marginal relief limits tax above the rebate threshold to excess income.',
      inputs: {
        totalIncomePaise: totalIncomePaise.toString(),
        totalIncomeLimitPaise: rebateLimitPaise.toString(),
        excessPaise: excessPaise.toString(),
        slabTaxPaise: slabTaxPaise.toString(),
        specialTaxPaise: specialTaxPaise.toString(),
      },
      formula:
        'relief = totalIncome > limit ? slabTax - min(slabTax, max(0, excess - specialTax)) : 0',
      result: rebateMarginalReliefPaise.toString(),
      verified: rebateMarginalReliefVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SLAB_AFTER',
      ruleId: 'R-103',
      statuteRef: slabTaxAfterVerified ? sections.rebate : null,
      description: 'Slab tax after rebate or marginal relief; special-rate tax is unchanged.',
      inputs: {
        slabTaxPaise: slabTaxPaise.toString(),
        rebatePaise: rebatePaise.toString(),
        marginalReliefPaise: rebateMarginalReliefPaise.toString(),
      },
      formula: 'slabTaxAfter = slabTax - rebate - rebateMarginalRelief',
      result: slabTaxAfterPaise.toString(),
      verified: slabTaxAfterVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.TAX_BEFORE_SURCHARGE',
      ruleId: 'R-101',
      statuteRef: null,
      description: 'Add post-relief slab tax and special-rate tax.',
      inputs: {
        slabTaxAfterPaise: slabTaxAfterPaise.toString(),
        specialTaxPaise: specialTaxPaise.toString(),
      },
      formula: 'taxBeforeSurcharge = slabTaxAfter + specialTax',
      result: taxBeforeSurchargePaise.toString(),
      verified: taxBeforeSurchargeVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SURCHARGE_UNRELIEVED',
      ruleId: 'R-105',
      statuteRef: null,
      description: 'Record unrelieved surcharge from an enabled SPR-09 band; otherwise zero.',
      inputs: {
        surchargeEnabled: input.surchargeEnabled.toString(),
        taxBeforeSurchargePaise: taxBeforeSurchargePaise.toString(),
        thresholdPaise: surchargeCalculation.thresholdPaise.toString(),
        thresholdTotalTaxPaise: surchargeCalculation.thresholdTotalTaxPaise.toString(),
        rateBps: surchargeCalculation.rateBps.toString(),
      },
      formula:
        'unrelievedSurcharge = applyBps(taxBeforeSurcharge, activeRate) when enabled; otherwise 0',
      result: surchargeCalculation.unrelievedSurchargePaise.toString(),
      verified: surchargeVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SURCHARGE_CAP',
      ruleId: 'R-105',
      statuteRef: null,
      description: 'Record the total-tax cap for an active surcharge band; otherwise zero.',
      inputs: {
        thresholdPaise: surchargeCalculation.thresholdPaise.toString(),
        thresholdTotalTaxPaise: surchargeCalculation.thresholdTotalTaxPaise.toString(),
        incomeExcessPaise: surchargeCalculation.thresholdPaise > 0n
          ? (normalTaxablePaise - surchargeCalculation.thresholdPaise).toString()
          : '0',
        taxBeforeSurchargePaise: taxBeforeSurchargePaise.toString(),
      },
      formula:
        'totalTaxCap = TTS(threshold) + incomeExcess when a band is active; otherwise 0',
      result: surchargeCalculation.totalTaxCapPaise.toString(),
      verified: surchargeVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SURCHARGE_MARGINAL_RELIEF',
      ruleId: 'R-105',
      statuteRef: null,
      description: 'Reduce surcharge when needed to keep tax within the SPR-09 threshold cap.',
      inputs: {
        unrelievedSurchargePaise:
          surchargeCalculation.unrelievedSurchargePaise.toString(),
        appliedSurchargePaise: surchargePaise.toString(),
      },
      formula: 'surchargeMarginalRelief = unrelievedSurcharge - appliedSurcharge',
      result: surchargeCalculation.marginalReliefPaise.toString(),
      verified: surchargeMarginalReliefVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.SURCHARGE',
      ruleId: 'R-105',
      statuteRef: null,
      description: 'Apply SPR-09 surcharge after its marginal-relief cap.',
      inputs: {
        unrelievedSurchargePaise:
          surchargeCalculation.unrelievedSurchargePaise.toString(),
        totalTaxCapPaise: surchargeCalculation.totalTaxCapPaise.toString(),
        surchargeEnabled: input.surchargeEnabled.toString(),
      },
      formula: 'surcharge = min(unrelievedSurcharge, totalTaxCap - taxBeforeSurcharge)',
      result: surchargePaise.toString(),
      verified: surchargeVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.TOTAL_MARGINAL_RELIEF',
      ruleId: 'R-105',
      statuteRef: null,
      description: 'Total marginal relief combines rebate-edge and surcharge-threshold relief.',
      inputs: {
        rebateMarginalReliefPaise: rebateMarginalReliefPaise.toString(),
        surchargeMarginalReliefPaise:
          surchargeCalculation.marginalReliefPaise.toString(),
      },
      formula: 'marginalRelief = rebateMarginalRelief + surchargeMarginalRelief',
      result: marginalReliefPaise.toString(),
      verified: totalMarginalReliefVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.CESS',
      ruleId: 'SPR-13',
      statuteRef: null,
      description: 'Apply the verified cess rate to a tax base affected by unverified SPR-07.',
      inputs: {
        taxBeforeSurchargePaise: taxBeforeSurchargePaise.toString(),
        surchargePaise: surchargePaise.toString(),
        cessRateBps: STATUTORY_PARAMETERS['SPR-13'].value.rateBps.toString(),
      },
      formula: 'cess = applyBps(taxBeforeSurcharge + surcharge, cessRate)',
      result: cessPaise.toString(),
      verified: cessVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.TOTAL_TAX',
      ruleId: 'R-101',
      statuteRef: null,
      description: 'Total tax is tax before surcharge plus surcharge and cess.',
      inputs: {
        taxBeforeSurchargePaise: taxBeforeSurchargePaise.toString(),
        surchargePaise: surchargePaise.toString(),
        cessPaise: cessPaise.toString(),
      },
      formula: 'totalTax = taxBeforeSurcharge + surcharge + cess',
      result: totalTaxPaise.toString(),
      verified: totalTaxVerified,
    })
    .addStep({
      stepId: 'TAX.NEW.EFFECTIVE_RATE',
      ruleId: 'R-101',
      statuteRef: null,
      description: 'Effective rate is total tax divided by total income, in basis points.',
      inputs: {
        totalTaxPaise: totalTaxPaise.toString(),
        totalIncomePaise: totalIncomePaise.toString(),
      },
      formula:
        'effectiveRateBps = divRoundHalfEven(totalTax * 10000, totalIncome) when income > 0; otherwise 0',
      result: effectiveRateBps.toString(),
      verified: totalTaxVerified && totalIncomeVerified,
    })
    .build();

  return { status: 'OK', result, auditSteps };
}
