import { applyBps } from '../math/rate';
import { STATUTORY_PARAMETERS } from '../params';
import type { Bps, Paise } from '../types';
import { slabTaxNew } from './slabs';

interface SurchargeBand {
  readonly thresholdPaise: Paise;
  readonly rateBps: Bps;
}

export interface SurchargeCalculation {
  thresholdPaise: Paise;
  rateBps: Bps;
  thresholdTotalTaxPaise: Paise;
  unrelievedSurchargePaise: Paise;
  totalTaxCapPaise: Paise;
  surchargePaise: Paise;
  marginalReliefPaise: Paise;
}

function bandForIncome(incomePaise: Paise, bands: readonly SurchargeBand[]): SurchargeBand | undefined {
  let selectedBand: SurchargeBand | undefined;
  for (const band of bands) {
    if (
      incomePaise > band.thresholdPaise &&
      (selectedBand === undefined || band.thresholdPaise > selectedBand.thresholdPaise)
    ) {
      selectedBand = band;
    }
  }
  return selectedBand;
}

function minimum(left: bigint, right: bigint): bigint {
  return left < right ? left : right;
}

function totalTaxAtIncomePaise(
  incomePaise: Paise,
  bands: readonly SurchargeBand[],
  maximumRateBps: Bps,
): Paise {
  const taxPaise = slabTaxNew(incomePaise);
  const band = bandForIncome(incomePaise, bands);
  if (band === undefined) return taxPaise;

  const rateBps = minimum(band.rateBps, maximumRateBps);
  const unrelievedSurchargePaise = applyBps(taxPaise, rateBps);
  const thresholdTotalTaxPaise = totalTaxAtIncomePaise(
    band.thresholdPaise,
    bands,
    maximumRateBps,
  );
  const totalTaxCapPaise =
    thresholdTotalTaxPaise + (incomePaise - band.thresholdPaise);
  const surchargeCapPaise = totalTaxCapPaise - taxPaise;
  const surchargePaise = minimum(unrelievedSurchargePaise, surchargeCapPaise);
  return taxPaise + surchargePaise;
}

function noSurcharge(): SurchargeCalculation {
  return {
    thresholdPaise: 0n,
    rateBps: 0n,
    thresholdTotalTaxPaise: 0n,
    unrelievedSurchargePaise: 0n,
    totalTaxCapPaise: 0n,
    surchargePaise: 0n,
    marginalReliefPaise: 0n,
  };
}

export function calculateNewRegimeSurcharge(
  normalTaxablePaise: Paise,
  taxBeforeSurchargePaise: Paise,
  enabled: boolean,
): SurchargeCalculation {
  if (!enabled) return noSurcharge();

  const parameters = STATUTORY_PARAMETERS['SPR-09'].value;
  const band = bandForIncome(normalTaxablePaise, parameters.surchargeBands);
  if (band === undefined) return noSurcharge();

  const rateBps = minimum(band.rateBps, parameters.newRegimeMaximumRateBps);
  const unrelievedSurchargePaise = applyBps(taxBeforeSurchargePaise, rateBps);
  const thresholdTotalTaxPaise = totalTaxAtIncomePaise(
    band.thresholdPaise,
    parameters.surchargeBands,
    parameters.newRegimeMaximumRateBps,
  );
  const totalTaxCapPaise =
    thresholdTotalTaxPaise + (normalTaxablePaise - band.thresholdPaise);
  const surchargeCapPaise = totalTaxCapPaise - taxBeforeSurchargePaise;
  const surchargePaise = minimum(unrelievedSurchargePaise, surchargeCapPaise);

  return {
    thresholdPaise: band.thresholdPaise,
    rateBps,
    thresholdTotalTaxPaise,
    unrelievedSurchargePaise,
    totalTaxCapPaise,
    surchargePaise,
    marginalReliefPaise: unrelievedSurchargePaise - surchargePaise,
  };
}
