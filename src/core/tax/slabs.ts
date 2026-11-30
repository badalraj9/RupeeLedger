import { applyBps } from '../math/rate';
import { STATUTORY_PARAMETERS } from '../params';
import type { AgeBand, Paise } from '../types';

export function slabTaxNew(taxableIncomePaise: Paise): Paise {
  let lowerLimitPaise = 0n;
  let taxPaise = 0n;

  for (const band of STATUTORY_PARAMETERS['SPR-01'].value) {
    const upperLimitPaise = band.upperLimitPaise;
    const bandIncomePaise =
      upperLimitPaise === null || taxableIncomePaise < upperLimitPaise
        ? taxableIncomePaise - lowerLimitPaise
        : upperLimitPaise - lowerLimitPaise;

    taxPaise += applyBps(bandIncomePaise, band.rateBps);
    if (upperLimitPaise === null || taxableIncomePaise <= upperLimitPaise) return taxPaise;
    lowerLimitPaise = upperLimitPaise;
  }

  return taxPaise;
}

export function slabTaxOld(taxableIncomePaise: Paise, ageBand: AgeBand): Paise {
  let lowerLimitPaise = 0n;
  let taxPaise = 0n;

  for (const band of STATUTORY_PARAMETERS['SPR-08'].value.slabsByAgeBand[ageBand]) {
    const upperLimitPaise = band.upperLimitPaise;
    const bandIncomePaise =
      upperLimitPaise === null || taxableIncomePaise < upperLimitPaise
        ? taxableIncomePaise - lowerLimitPaise
        : upperLimitPaise - lowerLimitPaise;

    taxPaise += applyBps(bandIncomePaise, band.rateBps);
    if (upperLimitPaise === null || taxableIncomePaise <= upperLimitPaise) return taxPaise;
    lowerLimitPaise = upperLimitPaise;
  }

  return taxPaise;
}
