import { AuditBuilder } from '../audit/builder';
import { divRoundHalfEven } from '../math/round';
import { STATUTORY_PARAMETERS } from '../params';
import type {
  AuditStep,
  FifoRealization,
  HarvestInput,
  HarvestPlan,
  Lot,
  LossSetoffResult,
  Paise,
  Result,
  TaxBreakdown,
  TaxInput,
} from '../types';
import { calculateRoundTripFriction } from './friction';
import { consumeFifo } from './fifo';
import { applyLossSetoff } from './setoff';
import { computeTax } from '../tax/compute';

const MAX_INSTRUMENTS = 8n;
const MAX_EVALUATED_COMBINATIONS = 200_000n;

type RealizedAmounts = FifoRealization['realized'];

interface InstrumentCandidates {
  instrumentId: string;
  quantities: bigint[];
}

interface Simulation {
  fifo: FifoRealization;
  perLot: HarvestPlan['perLot'];
  setoff: LossSetoffResult;
  frictionPaise: Paise;
  auditSteps: AuditStep[];
}

interface HarvestTax {
  breakdown: TaxBreakdown;
  auditSteps: AuditStep[];
}

interface CandidateEvaluation {
  quantities: bigint[];
  sells: HarvestPlan['sells'];
  unitsSold: bigint;
  simulation: Simulation;
  tax: HarvestTax;
  objectivePaise: Paise;
}

function compareText(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareLots(left: Lot, right: Lot) {
  const instrumentOrder = compareText(left.instrumentId, right.instrumentId);
  if (instrumentOrder !== 0) return instrumentOrder;
  const dateOrder = compareText(left.buyDate, right.buyDate);
  if (dateOrder !== 0) return dateOrder;
  return compareText(left.lotId, right.lotId);
}

function unsupported<T>(reason: string): Result<T> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

function abstain<T>(reason: string): Result<T> {
  return { status: 'ABSTAIN', reason, auditSteps: [] };
}

function failed<T>(outcome: Result<unknown>, fallback: string): Result<T> {
  return {
    status: outcome.status === 'OK' ? 'UNSUPPORTED' : outcome.status,
    reason: outcome.reason ?? fallback,
    auditSteps: outcome.auditSteps,
  };
}

function instrumentIdsForLots(lots: HarvestInput['lots']): string[] {
  const instrumentIds: string[] = [];
  for (const lot of lots) {
    if (lot.quantity > 0n && !instrumentIds.includes(lot.instrumentId)) {
      instrumentIds.push(lot.instrumentId);
    }
  }
  return instrumentIds.sort(compareText);
}

function sellUnitsRecord(instrumentIds: string[], quantities: bigint[]): Record<string, bigint> {
  const sellUnitsByInstrument: Record<string, bigint> = {};
  for (let index = 0; index < instrumentIds.length; index += 1) {
    const instrumentId = instrumentIds[index];
    if (instrumentId !== undefined) {
      sellUnitsByInstrument[instrumentId] = quantities[index] ?? 0n;
    }
  }
  return sellUnitsByInstrument;
}

function addRealized(left: RealizedAmounts, right: RealizedAmounts): RealizedAmounts {
  return {
    stcg: left.stcg + right.stcg,
    ltcg: left.ltcg + right.ltcg,
    stcl: left.stcl + right.stcl,
    ltcl: left.ltcl + right.ltcl,
  };
}

function compareTaxInputs(input: TaxInput, setoff: LossSetoffResult): TaxInput {
  return {
    ...input,
    stcgEquity: setoff.netStcg,
    ltcgEquityGross: setoff.netLtcg,
  };
}

function evaluateTax(input: TaxInput, setoff: LossSetoffResult): Result<HarvestTax> {
  const taxInput = compareTaxInputs(input, setoff);
  if (taxInput.regime !== 'COMPARE') {
    const outcome = computeTax(taxInput);
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      return failed(outcome, 'The selected tax regime could not evaluate this harvest candidate.');
    }
    return {
      status: 'OK',
      result: { breakdown: outcome.result, auditSteps: outcome.auditSteps },
      auditSteps: outcome.auditSteps,
    };
  }

  const newOutcome = computeTax({ ...taxInput, regime: 'NEW' });
  if (newOutcome.status !== 'OK' || newOutcome.result === undefined) {
    return failed(newOutcome, 'The NEW-regime harvest tax could not be evaluated.');
  }
  const oldOutcome = computeTax({ ...taxInput, regime: 'OLD' });
  if (oldOutcome.status !== 'OK' || oldOutcome.result === undefined) {
    return failed(oldOutcome, 'The OLD-regime harvest tax could not be evaluated.');
  }

  const recommended =
    newOutcome.result.totalTax <= oldOutcome.result.totalTax ? 'NEW' : 'OLD';
  const selectedTax = recommended === 'NEW' ? newOutcome.result : oldOutcome.result;
  const comparisonStep: AuditStep = {
    stepId: 'HARVEST.TAX.REGIME_RECOMMENDATION',
    ruleId: 'R-107',
    statuteRef: null,
    description: 'Use the lower-tax regime total for a COMPARE harvest objective; ties go to NEW.',
    inputs: {
      newTotalTaxPaise: newOutcome.result.totalTax.toString(),
      oldTotalTaxPaise: oldOutcome.result.totalTax.toString(),
    },
    formula: 'selected regime = NEW when newTax <= oldTax; otherwise OLD',
    result: recommended,
    verified:
      newOutcome.auditSteps.every((step) => step.verified) &&
      oldOutcome.auditSteps.every((step) => step.verified),
  };
  const auditSteps = [...newOutcome.auditSteps, ...oldOutcome.auditSteps, comparisonStep];
  return {
    status: 'OK',
    result: { breakdown: selectedTax, auditSteps },
    auditSteps,
  };
}

function simulationFor(
  input: HarvestInput,
  instrumentIds: string[],
  quantities: bigint[],
): Result<Simulation> {
  const fifoOutcome = consumeFifo({
    lots: input.lots,
    prices: input.prices,
    sellUnitsByInstrument: sellUnitsRecord(instrumentIds, quantities),
    sellDate: input.sellDate,
  });
  if (fifoOutcome.status !== 'OK' || fifoOutcome.result === undefined) {
    return failed(fifoOutcome, 'FIFO realization could not evaluate this harvest candidate.');
  }

  const feesByInstrument: Array<{
    instrumentId: string;
    sellFrictionPaise: Paise;
    roundTripFrictionPaise: Paise;
    auditSteps: AuditStep[];
  }> = [];
  let frictionPaise = 0n;
  for (let index = 0; index < instrumentIds.length; index += 1) {
    const instrumentId = instrumentIds[index];
    const units = quantities[index] ?? 0n;
    if (instrumentId === undefined || units === 0n) continue;
    const pricePerUnitPaise = input.prices[instrumentId];
    if (pricePerUnitPaise === undefined) {
      return unsupported(`Missing sale price for ${instrumentId}.`);
    }
    const frictionOutcome = calculateRoundTripFriction({
      units,
      pricePerUnitPaise,
      model: input.friction,
    });
    if (frictionOutcome.status !== 'OK' || frictionOutcome.result === undefined) {
      return failed(frictionOutcome, 'Transaction friction could not evaluate this candidate.');
    }
    const frictionResult = frictionOutcome.result;
    feesByInstrument.push({
      instrumentId,
      sellFrictionPaise: frictionResult.sellCharges.totalPaise,
      roundTripFrictionPaise: frictionResult.totalPaise,
      auditSteps: frictionOutcome.auditSteps,
    });
    frictionPaise += frictionResult.totalPaise;
  }

  const realizedIncrement: RealizedAmounts = { stcg: 0n, ltcg: 0n, stcl: 0n, ltcl: 0n };
  const perLot: HarvestPlan['perLot'] = [];
  const allocationAuditSteps: AuditStep[] = [];
  let startIndex = 0;
  while (startIndex < fifoOutcome.result.consumedLots.length) {
    const firstLot = fifoOutcome.result.consumedLots[startIndex];
    if (firstLot === undefined) {
      return unsupported('FIFO result contains an invalid consumed-lot position.');
    }
    const instrumentId = firstLot.instrumentId;
    const pricePerUnitPaise = input.prices[instrumentId];
    const fee = feesByInstrument.find((entry) => entry.instrumentId === instrumentId);
    if (pricePerUnitPaise === undefined || fee === undefined) {
      return unsupported(`Missing price or friction for sold instrument ${instrumentId}.`);
    }

    let endIndex = startIndex;
    let instrumentSaleValuePaise = 0n;
    while (endIndex < fifoOutcome.result.consumedLots.length) {
      const consumedLot = fifoOutcome.result.consumedLots[endIndex];
      if (consumedLot === undefined || consumedLot.instrumentId !== instrumentId) break;
      instrumentSaleValuePaise += consumedLot.units * pricePerUnitPaise;
      endIndex += 1;
    }

    let allocatedSellFrictionPaise = 0n;
    for (let index = startIndex; index < endIndex; index += 1) {
      const consumedLot = fifoOutcome.result.consumedLots[index];
      if (consumedLot === undefined) {
        return unsupported('FIFO result contains an invalid consumed-lot position.');
      }
      const lotSaleValuePaise = consumedLot.units * pricePerUnitPaise;
      const isLastFifoLot = index === endIndex - 1;
      const lotSellFrictionPaise = isLastFifoLot
        ? fee.sellFrictionPaise - allocatedSellFrictionPaise
        : instrumentSaleValuePaise === 0n
          ? 0n
          : divRoundHalfEven(
              fee.sellFrictionPaise * lotSaleValuePaise,
              instrumentSaleValuePaise,
            );
      allocatedSellFrictionPaise += lotSellFrictionPaise;
      const gainPaise = consumedLot.gain - lotSellFrictionPaise;
      perLot.push({
        lotId: consumedLot.lotId,
        unitsSold: consumedLot.units,
        gain: gainPaise,
        term: consumedLot.term,
      });
      if (gainPaise > 0n) {
        if (consumedLot.term === 'LT') realizedIncrement.ltcg += gainPaise;
        else realizedIncrement.stcg += gainPaise;
      } else if (gainPaise < 0n) {
        const lossPaise = -gainPaise;
        if (consumedLot.term === 'LT') realizedIncrement.ltcl += lossPaise;
        else realizedIncrement.stcl += lossPaise;
      }

      allocationAuditSteps.push({
        stepId: 'HARVEST.SOLVER.SELL_FRICTION_ALLOCATION',
        ruleId: 'SPR-11',
        statuteRef: null,
        description: 'Allocate the sell-order friction to consumed FIFO lots by their sale value.',
        inputs: {
          lotId: consumedLot.lotId,
          instrumentId,
          grossGainPaise: consumedLot.gain.toString(),
          lotSaleValuePaise: lotSaleValuePaise.toString(),
          instrumentSaleValuePaise: instrumentSaleValuePaise.toString(),
          sellFrictionPaise: fee.sellFrictionPaise.toString(),
          allocatedSellFrictionPaise: lotSellFrictionPaise.toString(),
        },
        formula:
          'half-even(sellFriction * lotSaleValue / instrumentSaleValue); last FIFO lot receives the residual',
        result: `netGainPaise=${gainPaise};term=${consumedLot.term}`,
        verified: false,
      });
    }
    startIndex = endIndex;
  }

  const combinedRealized = addRealized(input.realized, realizedIncrement);
  const setoffOutcome = applyLossSetoff(combinedRealized);
  if (setoffOutcome.status !== 'OK' || setoffOutcome.result === undefined) {
    return failed(setoffOutcome, 'Realized amounts could not be set off for this candidate.');
  }
  const hasSales = fifoOutcome.result.consumedLots.length > 0;
  const setoffAuditSteps = hasSales
    ? setoffOutcome.auditSteps.map((step) => ({ ...step, verified: false }))
    : setoffOutcome.auditSteps;
  const auditSteps = [
    ...fifoOutcome.auditSteps,
    ...allocationAuditSteps,
    ...feesByInstrument.flatMap((entry) => entry.auditSteps),
    ...setoffAuditSteps,
  ];

  return {
    status: 'OK',
    result: {
      fifo: fifoOutcome.result,
      perLot,
      setoff: setoffOutcome.result,
      frictionPaise,
      auditSteps,
    },
    auditSteps,
  };
}

function taxForSimulation(input: HarvestInput, simulation: Simulation): Result<HarvestTax> {
  const outcome = evaluateTax(input.tax, simulation.setoff);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    return failed(outcome, 'Tax could not evaluate the harvest candidate.');
  }
  const hasSales = simulation.fifo.consumedLots.length > 0;
  const auditSteps = hasSales
    ? outcome.result.auditSteps.map((step) => ({ ...step, verified: false }))
    : outcome.result.auditSteps;
  return {
    status: 'OK',
    result: { breakdown: outcome.result.breakdown, auditSteps },
    auditSteps,
  };
}

function candidateVectorFor(
  instrumentIds: string[],
  instrumentId: string,
  units: bigint,
): bigint[] {
  return instrumentIds.map((candidateInstrumentId) =>
    candidateInstrumentId === instrumentId ? units : 0n,
  );
}

function netLtcgAfterSingleInstrumentSale(
  input: HarvestInput,
  instrumentIds: string[],
  instrumentId: string,
  units: bigint,
): Result<Paise> {
  const outcome = simulationFor(
    input,
    instrumentIds,
    candidateVectorFor(instrumentIds, instrumentId, units),
  );
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    return failed(outcome, 'The LTCG exemption candidate could not be simulated.');
  }
  return { status: 'OK', result: outcome.result.setoff.netLtcg, auditSteps: [] };
}

function addExemptionCandidate(
  input: HarvestInput,
  instrumentIds: string[],
  instrumentId: string,
  orderedLots: HarvestInput['lots'],
  quantities: bigint[],
): Result<bigint[]> {
  const exemptionPaise =
    STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgExemptionPaise;
  const candidates = [...quantities];
  let unitsBeforeLot = 0n;
  let netLtcgBeforeLot = 0n;
  const baselineOutcome = netLtcgAfterSingleInstrumentSale(
    input,
    instrumentIds,
    instrumentId,
    0n,
  );
  if (baselineOutcome.status !== 'OK' || baselineOutcome.result === undefined) {
    return failed(baselineOutcome, 'The baseline LTCG amount could not be calculated.');
  }
  netLtcgBeforeLot = baselineOutcome.result;

  for (const lot of orderedLots) {
    if (lot.instrumentId !== instrumentId || lot.quantity === 0n) continue;
    const unitsAtLotEnd = unitsBeforeLot + lot.quantity;
    const endOutcome = netLtcgAfterSingleInstrumentSale(
      input,
      instrumentIds,
      instrumentId,
      unitsAtLotEnd,
    );
    if (endOutcome.status !== 'OK' || endOutcome.result === undefined) {
      return failed(endOutcome, 'The LTCG exemption candidate could not be calculated.');
    }

    if (netLtcgBeforeLot <= exemptionPaise && endOutcome.result > exemptionPaise) {
      let lowUnits = unitsBeforeLot;
      let highUnits = unitsAtLotEnd;
      while (highUnits - lowUnits > 1n) {
        const middleUnits =
          lowUnits + divRoundHalfEven(highUnits - lowUnits, 2n);
        const middleOutcome = netLtcgAfterSingleInstrumentSale(
          input,
          instrumentIds,
          instrumentId,
          middleUnits,
        );
        if (middleOutcome.status !== 'OK' || middleOutcome.result === undefined) {
          return failed(middleOutcome, 'The LTCG exemption candidate could not be searched.');
        }
        if (middleOutcome.result <= exemptionPaise) lowUnits = middleUnits;
        else highUnits = middleUnits;
      }
      if (lowUnits > 0n && !candidates.includes(lowUnits)) candidates.push(lowUnits);
      break;
    }

    unitsBeforeLot = unitsAtLotEnd;
    netLtcgBeforeLot = endOutcome.result;
  }

  candidates.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  return { status: 'OK', result: candidates, auditSteps: [] };
}

function betterCandidate(
  candidate: CandidateEvaluation,
  current: CandidateEvaluation,
  instrumentIds: string[],
): boolean {
  if (candidate.objectivePaise !== current.objectivePaise) {
    return candidate.objectivePaise < current.objectivePaise;
  }
  if (candidate.unitsSold !== current.unitsSold) {
    return candidate.unitsSold < current.unitsSold;
  }
  for (let index = 0; index < instrumentIds.length; index += 1) {
    const candidateUnits = candidate.quantities[index] ?? 0n;
    const currentUnits = current.quantities[index] ?? 0n;
    if (candidateUnits !== currentUnits) return candidateUnits > currentUnits;
  }
  return false;
}

function evaluateCandidate(
  input: HarvestInput,
  instrumentIds: string[],
  quantities: bigint[],
): Result<CandidateEvaluation> {
  const simulationOutcome = simulationFor(input, instrumentIds, quantities);
  if (simulationOutcome.status !== 'OK' || simulationOutcome.result === undefined) {
    return failed(simulationOutcome, 'Harvest candidate realization failed.');
  }
  const taxOutcome = taxForSimulation(input, simulationOutcome.result);
  if (taxOutcome.status !== 'OK' || taxOutcome.result === undefined) {
    return failed(taxOutcome, 'Harvest candidate tax evaluation failed.');
  }

  const sells: HarvestPlan['sells'] = [];
  let unitsSold = 0n;
  for (let index = 0; index < instrumentIds.length; index += 1) {
    const instrumentId = instrumentIds[index];
    const units = quantities[index] ?? 0n;
    if (instrumentId === undefined || units === 0n) continue;
    sells.push({ instrumentId, units });
    unitsSold += units;
  }

  return {
    status: 'OK',
    result: {
      quantities: [...quantities],
      sells,
      unitsSold,
      simulation: simulationOutcome.result,
      tax: taxOutcome.result,
      objectivePaise: taxOutcome.result.breakdown.totalTax + simulationOutcome.result.frictionPaise,
    },
    auditSteps: [],
  };
}

function futureBasisAuditSteps(
  input: HarvestInput,
  evaluation: CandidateEvaluation,
): AuditStep[] {
  const auditSteps: AuditStep[] = [];
  for (const consumedLot of evaluation.simulation.fifo.consumedLots) {
    const sourceLot = input.lots.find(
      (lot) =>
        lot.instrumentId === consumedLot.instrumentId && lot.lotId === consumedLot.lotId,
    );
    const pricePerUnitPaise = input.prices[consumedLot.instrumentId];
    if (sourceLot === undefined || pricePerUnitPaise === undefined) continue;
    auditSteps.push({
      stepId: 'HARVEST.FUTURE_BASIS.REBUY',
      ruleId: 'R-203',
      statuteRef: null,
      description: 'Report the informational cost-basis reset after rebuying at market price.',
      inputs: {
        lotId: consumedLot.lotId,
        instrumentId: consumedLot.instrumentId,
        units: consumedLot.units.toString(),
        priorCostPerUnitPaise: sourceLot.costPerUnit.toString(),
        rebuyPricePerUnitPaise: pricePerUnitPaise.toString(),
      },
      formula: 'future costPerUnit = rebuy price; effect excluded from this-year objective',
      result: `newCostPerUnitPaise=${pricePerUnitPaise};units=${consumedLot.units}`,
      verified: true,
    });
  }
  return auditSteps;
}

export function planHarvest(input: HarvestInput): Result<HarvestPlan> {
  const frictionValidation = calculateRoundTripFriction({
    units: 0n,
    pricePerUnitPaise: 0n,
    model: input.friction,
  });
  if (frictionValidation.status !== 'OK' || frictionValidation.result === undefined) {
    return failed(frictionValidation, 'The friction model is not supported.');
  }

  const lotValidation = consumeFifo({
    lots: input.lots,
    prices: input.prices,
    sellUnitsByInstrument: {},
    sellDate: input.sellDate,
  });
  if (lotValidation.status !== 'OK' || lotValidation.result === undefined) {
    return failed(lotValidation, 'Harvest lots or sell date are not supported.');
  }

  const instrumentIds = instrumentIdsForLots(input.lots);
  for (const instrumentId of instrumentIds) {
    const pricePerUnitPaise = input.prices[instrumentId];
    if (pricePerUnitPaise === undefined) {
      return unsupported(`Missing sale price for ${instrumentId}.`);
    }
    if (pricePerUnitPaise < 0n) {
      return unsupported(`Sale price for ${instrumentId} cannot be negative.`);
    }
  }
  if (BigInt(instrumentIds.length) > MAX_INSTRUMENTS) {
    return abstain(`Harvest search supports at most ${MAX_INSTRUMENTS} instruments.`);
  }

  const zeroQuantities = instrumentIds.map(() => 0n);
  const baselineSimulationOutcome = simulationFor(input, instrumentIds, zeroQuantities);
  if (
    baselineSimulationOutcome.status !== 'OK' ||
    baselineSimulationOutcome.result === undefined
  ) {
    return failed(baselineSimulationOutcome, 'The no-sale baseline could not be evaluated.');
  }
  const baselineTaxOutcome = taxForSimulation(input, baselineSimulationOutcome.result);
  if (baselineTaxOutcome.status !== 'OK' || baselineTaxOutcome.result === undefined) {
    return failed(baselineTaxOutcome, 'The no-sale baseline tax could not be evaluated.');
  }
  const baseline: CandidateEvaluation = {
    quantities: zeroQuantities,
    sells: [],
    unitsSold: 0n,
    simulation: baselineSimulationOutcome.result,
    tax: baselineTaxOutcome.result,
    objectivePaise: baselineTaxOutcome.result.breakdown.totalTax,
  };

  const orderedLots = [...input.lots].sort(compareLots);
  const candidateChoices: InstrumentCandidates[] = [];
  for (const instrumentId of instrumentIds) {
    const quantities = [0n];
    let cumulativeUnits = 0n;
    for (const lot of orderedLots) {
      if (lot.instrumentId !== instrumentId || lot.quantity === 0n) continue;
      cumulativeUnits += lot.quantity;
      if (!quantities.includes(cumulativeUnits)) quantities.push(cumulativeUnits);
    }
    const exemptionOutcome = addExemptionCandidate(
      input,
      instrumentIds,
      instrumentId,
      orderedLots,
      quantities,
    );
    if (exemptionOutcome.status !== 'OK' || exemptionOutcome.result === undefined) {
      return failed(exemptionOutcome, 'The exemption candidate search failed.');
    }
    candidateChoices.push({ instrumentId, quantities: exemptionOutcome.result });
  }

  let combinationCount = 1n;
  for (const choice of candidateChoices) {
    combinationCount *= BigInt(choice.quantities.length);
  }
  if (combinationCount > MAX_EVALUATED_COMBINATIONS) {
    return abstain(
      `Harvest search would exceed ${MAX_EVALUATED_COMBINATIONS} candidate combinations.`,
    );
  }

  const candidateGenerationStep: AuditStep = {
    stepId: 'HARVEST.SOLVER.CANDIDATES',
    ruleId: 'R-203',
    statuteRef: null,
    description: 'Build per-instrument FIFO boundary and exemption-exhaustion candidates.',
    inputs: {
      instrumentCount: instrumentIds.length.toString(),
      combinationCount: combinationCount.toString(),
      exemptionPaise:
        STATUTORY_PARAMETERS['SPR-06'].value.equityLtcgExemptionPaise.toString(),
    },
    formula:
      'candidate quantities = zero + cumulative FIFO lot boundaries + floored simulated quantity to the remaining LTCG exemption',
    result: candidateChoices
      .map((choice) => `${choice.instrumentId}=[${choice.quantities.join(',')}]`)
      .join(';'),
    verified: false,
  };

  let best: CandidateEvaluation | undefined;
  let searchFailure: Result<HarvestPlan> | undefined;
  let evaluatedCandidates = 0n;
  const quantities: bigint[] = [];

  function visit(remainingChoices: InstrumentCandidates[]): void {
    if (searchFailure !== undefined) return;
    if (remainingChoices.length === 0) {
      evaluatedCandidates += 1n;
      const isZeroCandidate = quantities.every((units) => units === 0n);
      const outcome = isZeroCandidate
        ? { status: 'OK' as const, result: baseline, auditSteps: [] }
        : evaluateCandidate(input, instrumentIds, quantities);
      if (outcome.status !== 'OK' || outcome.result === undefined) {
        searchFailure = failed(outcome, 'A harvest candidate could not be evaluated.');
        return;
      }
      if (best === undefined || betterCandidate(outcome.result, best, instrumentIds)) {
        best = outcome.result;
      }
      return;
    }

    const choice = remainingChoices[0];
    if (choice === undefined) {
      searchFailure = unsupported('Candidate search reached an invalid instrument position.');
      return;
    }
    for (const units of choice.quantities) {
      quantities.push(units);
      visit(remainingChoices.slice(1));
      quantities.pop();
      if (searchFailure !== undefined) return;
    }
  }

  visit(candidateChoices);
  if (searchFailure !== undefined) return searchFailure;
  if (best === undefined) return unsupported('Harvest search produced no candidate result.');

  const taxBefore = baseline.tax.breakdown;
  const taxAfter = best.tax.breakdown;
  const rebateLimitPaise = STATUTORY_PARAMETERS['SPR-04'].value.totalIncomeLimitPaise;
  const rebateWarning =
    taxBefore.totalIncome <= rebateLimitPaise && taxAfter.totalIncome > rebateLimitPaise;
  const warnings = rebateWarning
    ? ['REBATE_LOSS_WARNING: selected sales push total income above the configured rebate limit.']
    : [];
  const hasSelectedSales = best.simulation.fifo.consumedLots.length > 0;
  const builder = new AuditBuilder();
  for (const step of baseline.simulation.auditSteps) builder.addStep(step);
  for (const step of baseline.tax.auditSteps) builder.addStep(step);
  builder.addStep(candidateGenerationStep);
  if (best !== baseline) {
    for (const step of best.simulation.auditSteps) builder.addStep(step);
    for (const step of best.tax.auditSteps) builder.addStep(step);
  }
  for (const step of futureBasisAuditSteps(input, best)) builder.addStep(step);
  if (rebateWarning) {
    builder.addStep({
      stepId: 'REBATE_LOSS_WARNING',
      ruleId: 'R-204',
      statuteRef: null,
      description: 'The selected harvest plan pushes total income above the configured rebate limit.',
      inputs: {
        baselineTotalIncomePaise: taxBefore.totalIncome.toString(),
        planTotalIncomePaise: taxAfter.totalIncome.toString(),
        rebateLimitPaise: rebateLimitPaise.toString(),
      },
      formula: 'warning when baseline total income <= rebate limit and plan total income > rebate limit',
      result: warnings[0] ?? 'REBATE_LOSS_WARNING',
      verified: STATUTORY_PARAMETERS['SPR-04'].verified && !hasSelectedSales,
    });
  }
  builder.addStep({
    stepId: 'HARVEST.SOLVER.SELECTION',
    ruleId: 'R-203',
    statuteRef: null,
    description: 'Select the lowest-tax-plus-friction plan with deterministic tie-breaking.',
    inputs: {
      evaluatedCandidates: evaluatedCandidates.toString(),
      totalCandidateCombinations: combinationCount.toString(),
      taxBeforePaise: taxBefore.totalTax.toString(),
      taxAfterPaise: taxAfter.totalTax.toString(),
      frictionPaise: best.simulation.frictionPaise.toString(),
      unitsSold: best.unitsSold.toString(),
    },
    formula:
      'min(taxAfter + roundTripFriction); tie: min(unitsSold), then prefer more units at the lowest differing instrument id',
    result: `objectivePaise=${best.objectivePaise};netBenefitPaise=${taxBefore.totalTax - best.objectivePaise}`,
    verified: !hasSelectedSales && best.tax.auditSteps.every((step) => step.verified),
  });

  const plan: HarvestPlan = {
    sells: best.sells,
    perLot: best.simulation.perLot,
    taxBefore: taxBefore.totalTax,
    taxAfter: taxAfter.totalTax,
    friction: best.simulation.frictionPaise,
    netBenefit: taxBefore.totalTax - taxAfter.totalTax - best.simulation.frictionPaise,
    carryForward: {
      stcl: best.simulation.setoff.carryForwardStcl,
      ltcl: best.simulation.setoff.carryForwardLtcl,
    },
    warnings,
  };
  const auditSteps = builder.build();
  return { status: 'OK', result: plan, auditSteps };
}
