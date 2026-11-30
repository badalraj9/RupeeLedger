import { AuditBuilder } from '../audit/builder';
import { applyBps } from '../math/rate';
import { divRoundHalfEven } from '../math/round';
import { STATUTORY_PARAMETERS } from '../params';
import type { Paise, Result, TaxBreakdown, TaxInput } from '../types';
import { slabTaxOld } from './slabs';

function unsupported(reason: string): Result<TaxBreakdown> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

function minimum(leftPaise: bigint, rightPaise: bigint): bigint {
  return leftPaise < rightPaise ? leftPaise : rightPaise;
}

export function computeOldTax(
  input: TaxInput,
  additionalAggregateDeductionPaise: Paise = 0n,
): Result<TaxBreakdown> {
  if (input.regime !== 'OLD') {
    return unsupported('The old-regime calculation requires regime OLD.');
  }
  if (additionalAggregateDeductionPaise < 0n) {
    return unsupported('The hypothetical aggregate OLD deduction cannot be negative.');
  }
  if (input.surchargeEnabled) {
    return unsupported('OLD-regime surcharge is unsupported because SPR-09 does not define its cap.');
  }
  if (input.roundingMode === 'STATUTORY_10') {
    return unsupported('Statutory rounding is unverified and is not supported.');
  }
  if (input.stcgEquity < 0n || input.ltcgEquityGross < 0n) {
    return unsupported('Capital gains must be non-negative after loss set-off.');
  }

  const statutoryParameters = STATUTORY_PARAMETERS;
  const sections = statutoryParameters['SPR-02'].value;
  const oldRegimeParameters = statutoryParameters['SPR-08'].value;
  const oldStandardDeductionCapPaise = statutoryParameters['SPR-05'].value.oldRegimePaise;
  const standardDeductionPaise = minimum(input.grossSalary, oldStandardDeductionCapPaise);
  const hraRentReductionPaise = applyBps(
    input.basicDa,
    statutoryParameters['SPR-12'].value.rentLessBasicDaRateBps,
  );
  const hraBasicDaRateBps = input.metro
    ? statutoryParameters['SPR-12'].value.metroBasicDaCapBps
    : statutoryParameters['SPR-12'].value.nonMetroBasicDaCapBps;
  const hraBasicDaCapPaise = applyBps(input.basicDa, hraBasicDaRateBps);
  const hraBeforeFloorPaise = minimum(
    minimum(input.hraReceived, input.rentPaid - hraRentReductionPaise),
    hraBasicDaCapPaise,
  );
  const hraExemptionPaise = hraBeforeFloorPaise > 0n ? hraBeforeFloorPaise : 0n;
  const section123DeductionPaise = minimum(
    input.sec123,
    statutoryParameters['SPR-12'].value.section123CapPaise,
  );
  const section126DeductionPaise = input.sec126;
  const homeLoanInterestDeductionPaise = minimum(
    input.homeLoanInterest,
    statutoryParameters['SPR-12'].value.homeLoanInterestCapPaise,
  );
  const employerNpsCapPaise = applyBps(
    input.basicDa,
    statutoryParameters['SPR-07'].value.oldRegimePrivateEmployerNpsCapBps,
  );
  const employerNpsDeductionPaise = minimum(input.employerNps, employerNpsCapPaise);
  const incomeAfterDeductionsPaise =
    input.grossSalary +
    input.otherNormalIncome -
    standardDeductionPaise -
    hraExemptionPaise -
    section123DeductionPaise -
    section126DeductionPaise -
    homeLoanInterestDeductionPaise -
    employerNpsDeductionPaise -
    additionalAggregateDeductionPaise;
  const normalTaxablePaise = incomeAfterDeductionsPaise > 0n ? incomeAfterDeductionsPaise : 0n;
  const totalIncomePaise = normalTaxablePaise + input.stcgEquity + input.ltcgEquityGross;
  const ltcgTaxablePaise =
    input.ltcgEquityGross > statutoryParameters['SPR-06'].value.equityLtcgExemptionPaise
      ? input.ltcgEquityGross - statutoryParameters['SPR-06'].value.equityLtcgExemptionPaise
      : 0n;
  const stcgTaxPaise = applyBps(
    input.stcgEquity,
    statutoryParameters['SPR-06'].value.equityStcgRateBps,
  );
  const ltcgTaxPaise = applyBps(
    ltcgTaxablePaise,
    statutoryParameters['SPR-06'].value.equityLtcgRateBps,
  );
  const specialTaxPaise = stcgTaxPaise + ltcgTaxPaise;
  const slabTaxPaise = slabTaxOld(normalTaxablePaise, input.ageBand);
  const rebateLimitPaise = oldRegimeParameters.rebateIncomeLimitPaise;
  const maximumRebatePaise = oldRegimeParameters.rebatePaise;
  const rebatePaise =
    totalIncomePaise <= rebateLimitPaise
      ? minimum(slabTaxPaise, maximumRebatePaise)
      : 0n;
  const marginalReliefPaise = 0n;
  const slabTaxAfterPaise = slabTaxPaise - rebatePaise;
  const taxBeforeSurchargePaise = slabTaxAfterPaise + specialTaxPaise;
  const surchargePaise = 0n;
  const cessPaise = applyBps(
    taxBeforeSurchargePaise + surchargePaise,
    statutoryParameters['SPR-13'].value.rateBps,
  );
  const totalTaxPaise = taxBeforeSurchargePaise + surchargePaise + cessPaise;
  const effectiveRateBps =
    totalIncomePaise > 0n
      ? divRoundHalfEven(totalTaxPaise * 10_000n, totalIncomePaise)
      : 0n;

  const ordinaryDeductionsVerified =
    statutoryParameters['SPR-05'].verified &&
    statutoryParameters['SPR-12'].verified &&
    statutoryParameters['SPR-02'].verified;
  const normalTaxableVerified =
    ordinaryDeductionsVerified &&
    statutoryParameters['SPR-07'].verified &&
    additionalAggregateDeductionPaise === 0n;
  const totalIncomeVerified = normalTaxableVerified;
  const specialTaxVerified = statutoryParameters['SPR-06'].verified;
  const slabTaxVerified = statutoryParameters['SPR-08'].verified && normalTaxableVerified;
  const rebateVerified = statutoryParameters['SPR-08'].verified && totalIncomeVerified;
  const slabTaxAfterVerified = slabTaxVerified && rebateVerified;
  const taxBeforeSurchargeVerified = slabTaxAfterVerified && specialTaxVerified;
  const surchargeVerified = statutoryParameters['SPR-09'].verified && !input.surchargeEnabled;
  const cessVerified =
    statutoryParameters['SPR-13'].verified &&
    taxBeforeSurchargeVerified &&
    surchargeVerified;
  const totalTaxVerified = taxBeforeSurchargeVerified && surchargeVerified && cessVerified;

  const result: TaxBreakdown = {
    regime: 'OLD',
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
      stepId: 'TAX.OLD.STANDARD_DEDUCTION',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'Old-regime salary standard deduction, capped at gross salary.',
      inputs: {
        grossSalaryPaise: input.grossSalary.toString(),
        standardDeductionCapPaise: oldStandardDeductionCapPaise.toString(),
      },
      formula: 'standardDeduction = min(grossSalary, oldRegimeStandardDeductionCap)',
      result: standardDeductionPaise.toString(),
      verified: statutoryParameters['SPR-05'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.HRA_EXEMPTION',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'HRA exemption is the lowest eligible amount under SPR-12, floored at zero.',
      inputs: {
        hraReceivedPaise: input.hraReceived.toString(),
        rentPaidPaise: input.rentPaid.toString(),
        basicDaPaise: input.basicDa.toString(),
        rentReductionPaise: hraRentReductionPaise.toString(),
        basicDaCapRateBps: hraBasicDaRateBps.toString(),
        basicDaCapPaise: hraBasicDaCapPaise.toString(),
      },
      formula: 'hraExemption = max(0, min(hraReceived, rentPaid - rentReduction, basicDaCap))',
      result: hraExemptionPaise.toString(),
      verified: statutoryParameters['SPR-12'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.SEC123_DEDUCTION',
      ruleId: 'R-106',
      statuteRef: sections.section123,
      description: 'Apply the SPR-12 cap to the user-entered section 123 claim.',
      inputs: {
        sec123ClaimPaise: input.sec123.toString(),
        section123CapPaise: statutoryParameters['SPR-12'].value.section123CapPaise.toString(),
      },
      formula: 'sec123Deduction = min(sec123Claim, section123Cap)',
      result: section123DeductionPaise.toString(),
      verified: statutoryParameters['SPR-12'].verified && statutoryParameters['SPR-02'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.SEC126_DEDUCTION',
      ruleId: 'R-106',
      statuteRef: sections.section126,
      description: 'Use the section 126 deduction amount supplied by the user.',
      inputs: { sec126UserCappedPaise: input.sec126.toString() },
      formula: 'sec126Deduction = userSuppliedCappedAmount',
      result: section126DeductionPaise.toString(),
      verified: statutoryParameters['SPR-02'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.HOME_LOAN_INTEREST',
      ruleId: 'R-106',
      statuteRef: sections.homeLoanInterest,
      description: 'Apply the SPR-12 cap to home-loan interest.',
      inputs: {
        homeLoanInterestClaimPaise: input.homeLoanInterest.toString(),
        homeLoanInterestCapPaise:
          statutoryParameters['SPR-12'].value.homeLoanInterestCapPaise.toString(),
      },
      formula: 'homeLoanInterestDeduction = min(claim, cap)',
      result: homeLoanInterestDeductionPaise.toString(),
      verified: statutoryParameters['SPR-12'].verified && statutoryParameters['SPR-02'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.NPS_CAP',
      ruleId: 'R-104',
      statuteRef: null,
      description: 'Employer NPS cap from SPR-07; its section citation is unverified.',
      inputs: {
        basicDaPaise: input.basicDa.toString(),
        capRateBps:
          statutoryParameters['SPR-07'].value.oldRegimePrivateEmployerNpsCapBps.toString(),
      },
      formula: 'employerNpsCap = applyBps(basicDa, oldRegimeEmployerNpsRate)',
      result: employerNpsCapPaise.toString(),
      verified: statutoryParameters['SPR-07'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.NPS_DEDUCTION',
      ruleId: 'R-104',
      statuteRef: null,
      description: 'Limit employer NPS deduction to the unverified SPR-07 cap.',
      inputs: {
        employerNpsPaise: input.employerNps.toString(),
        employerNpsCapPaise: employerNpsCapPaise.toString(),
      },
      formula: 'employerNpsDeduction = min(employerNps, employerNpsCap)',
      result: employerNpsDeductionPaise.toString(),
      verified: statutoryParameters['SPR-07'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.NORMAL_TAXABLE',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'Normal taxable income after old-regime deductions.',
      inputs: {
        grossSalaryPaise: input.grossSalary.toString(),
        otherNormalIncomePaise: input.otherNormalIncome.toString(),
        standardDeductionPaise: standardDeductionPaise.toString(),
        hraExemptionPaise: hraExemptionPaise.toString(),
        sec123DeductionPaise: section123DeductionPaise.toString(),
        sec126DeductionPaise: section126DeductionPaise.toString(),
        homeLoanInterestDeductionPaise: homeLoanInterestDeductionPaise.toString(),
        employerNpsDeductionPaise: employerNpsDeductionPaise.toString(),
        ...(additionalAggregateDeductionPaise === 0n
          ? {}
          : {
              hypotheticalAggregateOldDeductionPaise:
                additionalAggregateDeductionPaise.toString(),
            }),
      },
      formula:
        additionalAggregateDeductionPaise === 0n
          ? 'normalTaxable = max(0, salary + otherIncome - standardDeduction - hra - sec123 - sec126 - homeLoanInterest - employerNps)'
          : 'normalTaxable = max(0, salary + otherIncome - standardDeduction - hra - sec123 - sec126 - homeLoanInterest - employerNps - hypotheticalAggregateOldDeduction)',
      result: normalTaxablePaise.toString(),
      verified: normalTaxableVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.TOTAL_INCOME',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'Total income for the old-regime rebate test includes equity gains.',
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
      stepId: 'TAX.OLD.LTCG_EXEMPTION',
      ruleId: 'SPR-06',
      statuteRef: sections.equityLtcg,
      description: 'Apply the annual equity LTCG exemption before computing LTCG tax.',
      inputs: {
        ltcgEquityGrossPaise: input.ltcgEquityGross.toString(),
        equityLtcgExemptionPaise:
          statutoryParameters['SPR-06'].value.equityLtcgExemptionPaise.toString(),
      },
      formula: 'ltcgTaxable = max(0, ltcgGross - equityLtcgExemption)',
      result: ltcgTaxablePaise.toString(),
      verified: statutoryParameters['SPR-06'].verified,
    })
    .addStep({
      stepId: 'TAX.OLD.STCG_TAX',
      ruleId: 'SPR-06',
      statuteRef: sections.equityStcg,
      description: 'Tax equity short-term gains at the SPR-06 rate.',
      inputs: {
        stcgEquityPaise: input.stcgEquity.toString(),
        equityStcgRateBps: statutoryParameters['SPR-06'].value.equityStcgRateBps.toString(),
      },
      formula: 'stcgTax = applyBps(stcgEquity, equityStcgRate)',
      result: stcgTaxPaise.toString(),
      verified: specialTaxVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.LTCG_TAX',
      ruleId: 'SPR-06',
      statuteRef: sections.equityLtcg,
      description: 'Tax equity long-term gains above the SPR-06 exemption.',
      inputs: {
        ltcgTaxablePaise: ltcgTaxablePaise.toString(),
        equityLtcgRateBps: statutoryParameters['SPR-06'].value.equityLtcgRateBps.toString(),
      },
      formula: 'ltcgTax = applyBps(ltcgTaxable, equityLtcgRate)',
      result: ltcgTaxPaise.toString(),
      verified: specialTaxVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.SPECIAL_TAX',
      ruleId: 'R-106',
      statuteRef: `${sections.equityStcg}, ${sections.equityLtcg}`,
      description: 'Combined tax on equity gains; rebate applies only to slab tax.',
      inputs: {
        stcgTaxPaise: stcgTaxPaise.toString(),
        ltcgTaxPaise: ltcgTaxPaise.toString(),
      },
      formula: 'specialTax = stcgTax + ltcgTax',
      result: specialTaxPaise.toString(),
      verified: specialTaxVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.SLAB_TAX',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'Progressive old-regime slab tax for the selected age band.',
      inputs: {
        normalTaxablePaise: normalTaxablePaise.toString(),
        ageBand: input.ageBand,
      },
      formula: 'slabTax = slabTaxOld(normalTaxable, ageBand)',
      result: slabTaxPaise.toString(),
      verified: slabTaxVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.REBATE',
      ruleId: 'R-106',
      statuteRef: rebateVerified ? sections.rebate : null,
      description: 'Old-regime rebate applies to slab tax only when total income is within the SPR-08 limit.',
      inputs: {
        totalIncomePaise: totalIncomePaise.toString(),
        rebateIncomeLimitPaise: rebateLimitPaise.toString(),
        maximumRebatePaise: maximumRebatePaise.toString(),
        slabTaxPaise: slabTaxPaise.toString(),
      },
      formula: 'rebate = totalIncome <= limit ? min(maximumRebate, slabTax) : 0',
      result: rebatePaise.toString(),
      verified: rebateVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.MARGINAL_RELIEF',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'No old-regime marginal relief is applied at the rebate threshold in v1.',
      inputs: { totalIncomePaise: totalIncomePaise.toString() },
      formula: 'marginalRelief = 0 under the old-regime v1 rule',
      result: marginalReliefPaise.toString(),
      verified: true,
    })
    .addStep({
      stepId: 'TAX.OLD.SLAB_AFTER',
      ruleId: 'R-106',
      statuteRef: slabTaxAfterVerified ? sections.rebate : null,
      description: 'Subtract the old-regime rebate from slab tax; special-rate tax is unchanged.',
      inputs: {
        slabTaxPaise: slabTaxPaise.toString(),
        rebatePaise: rebatePaise.toString(),
        marginalReliefPaise: marginalReliefPaise.toString(),
      },
      formula: 'slabTaxAfter = slabTax - rebate',
      result: slabTaxAfterPaise.toString(),
      verified: slabTaxAfterVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.TAX_BEFORE_SURCHARGE',
      ruleId: 'R-106',
      statuteRef: null,
      description: 'Add post-rebate slab tax and special-rate tax.',
      inputs: {
        slabTaxAfterPaise: slabTaxAfterPaise.toString(),
        specialTaxPaise: specialTaxPaise.toString(),
      },
      formula: 'taxBeforeSurcharge = slabTaxAfter + specialTax',
      result: taxBeforeSurchargePaise.toString(),
      verified: taxBeforeSurchargeVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.SURCHARGE',
      ruleId: 'R-105',
      statuteRef: null,
      description: 'Surcharge is disabled; its unverified SPR-09 calculation is not applied.',
      inputs: { surchargeEnabled: input.surchargeEnabled.toString() },
      formula: 'surcharge = 0 when surchargeEnabled is false',
      result: surchargePaise.toString(),
      verified: surchargeVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.CESS',
      ruleId: 'SPR-13',
      statuteRef: null,
      description: 'Apply verified cess to tax and surcharge, including unverified upstream values.',
      inputs: {
        taxBeforeSurchargePaise: taxBeforeSurchargePaise.toString(),
        surchargePaise: surchargePaise.toString(),
        cessRateBps: statutoryParameters['SPR-13'].value.rateBps.toString(),
      },
      formula: 'cess = applyBps(taxBeforeSurcharge + surcharge, cessRate)',
      result: cessPaise.toString(),
      verified: cessVerified,
    })
    .addStep({
      stepId: 'TAX.OLD.TOTAL_TAX',
      ruleId: 'R-106',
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
      stepId: 'TAX.OLD.EFFECTIVE_RATE',
      ruleId: 'R-106',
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
