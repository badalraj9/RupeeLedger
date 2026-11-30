import { AuditBuilder } from '../audit/builder';
import { addMonths, daysFromCivil, isAfter } from '../date/civil';
import type { FifoInput, FifoRealization, Lot, Result } from '../types';

function compareText(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareLots(left: Lot, right: Lot) {
  const instrumentOrder = compareText(left.instrumentId, right.instrumentId);
  if (instrumentOrder !== 0) return instrumentOrder;
  const buyDateOrder = compareText(left.buyDate, right.buyDate);
  if (buyDateOrder !== 0) return buyDateOrder;
  return compareText(left.lotId, right.lotId);
}

function lotKey(instrumentId: string, lotId: string): string {
  return `${instrumentId.length}:${instrumentId}${lotId}`;
}

function unsupported(reason: string): Result<FifoRealization> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

export function consumeFifo(input: FifoInput): Result<FifoRealization> {
  let sellDateDayIndex: bigint;
  try {
    sellDateDayIndex = daysFromCivil(input.sellDate);
  } catch (error) {
    if (error instanceof RangeError) {
      return unsupported('Sell date must be a valid ISO civil date.');
    }
    throw error;
  }

  const lotIds = new Set<string>();
  const lotById = new Map<string, Lot>();
  const longTermByLotKey = new Map<string, boolean>();
  for (const lot of input.lots) {
    const key = lotKey(lot.instrumentId, lot.lotId);
    if (lotIds.has(key)) {
      return unsupported(`Duplicate lot id ${lot.lotId} for ${lot.instrumentId}.`);
    }
    lotIds.add(key);
    lotById.set(key, lot);
    if (lot.quantity < 0n || lot.costPerUnit < 0n) {
      return unsupported(`Lot ${lot.lotId} has a negative quantity or cost.`);
    }

    try {
      const buyDateDayIndex = daysFromCivil(lot.buyDate);
      if (buyDateDayIndex > sellDateDayIndex) {
        return unsupported(`Lot ${lot.lotId} was purchased after the sell date.`);
      }
      const longTermCutoff = addMonths(lot.buyDate, 12n);
      longTermByLotKey.set(key, isAfter(input.sellDate, longTermCutoff));
    } catch (error) {
      if (error instanceof RangeError) {
        return unsupported(`Lot ${lot.lotId} has an invalid buy date.`);
      }
      throw error;
    }
  }

  const sortedLots = [...input.lots].sort(compareLots);
  const saleInstrumentIds = Object.keys(input.sellUnitsByInstrument).sort(compareText);
  const unitsRemainingByInstrument = new Map<string, bigint>();
  for (const instrumentId of saleInstrumentIds) {
    const requestedUnits = input.sellUnitsByInstrument[instrumentId];
    if (requestedUnits === undefined || requestedUnits < 0n) {
      return unsupported(`Sale quantity for ${instrumentId} must be non-negative.`);
    }
    unitsRemainingByInstrument.set(instrumentId, requestedUnits);
    if (requestedUnits === 0n) continue;

    const pricePerUnitPaise = input.prices[instrumentId];
    if (pricePerUnitPaise === undefined) {
      return unsupported(`Missing sale price for ${instrumentId}.`);
    }
    if (pricePerUnitPaise < 0n) {
      return unsupported(`Sale price for ${instrumentId} cannot be negative.`);
    }
  }

  const consumedLots: FifoRealization['consumedLots'] = [];
  const remainingLots: Lot[] = [];
  const realized = { stcg: 0n, ltcg: 0n, stcl: 0n, ltcl: 0n };

  for (const lot of sortedLots) {
    const unitsToSell = unitsRemainingByInstrument.get(lot.instrumentId) ?? 0n;
    const unitsSold = lot.quantity < unitsToSell ? lot.quantity : unitsToSell;
    if (unitsSold === 0n) {
      if (lot.quantity > 0n) remainingLots.push({ ...lot });
      continue;
    }

    const pricePerUnitPaise = input.prices[lot.instrumentId];
    if (pricePerUnitPaise === undefined) {
      return unsupported(`Missing sale price for ${lot.instrumentId}.`);
    }
    const gainPaise = unitsSold * (pricePerUnitPaise - lot.costPerUnit);
    const isLongTerm = longTermByLotKey.get(lotKey(lot.instrumentId, lot.lotId));
    if (isLongTerm === undefined) {
      return unsupported(`Missing holding-term classification for ${lot.lotId}.`);
    }
    const term = isLongTerm ? 'LT' : 'ST';
    consumedLots.push({
      lotId: lot.lotId,
      instrumentId: lot.instrumentId,
      units: unitsSold,
      gain: gainPaise,
      term,
    });
    unitsRemainingByInstrument.set(lot.instrumentId, unitsToSell - unitsSold);

    if (gainPaise > 0n) {
      if (isLongTerm) realized.ltcg += gainPaise;
      else realized.stcg += gainPaise;
    } else if (gainPaise < 0n) {
      const lossPaise = -gainPaise;
      if (isLongTerm) realized.ltcl += lossPaise;
      else realized.stcl += lossPaise;
    }

    const remainingUnits = lot.quantity - unitsSold;
    if (remainingUnits > 0n) remainingLots.push({ ...lot, quantity: remainingUnits });
  }

  for (const instrumentId of saleInstrumentIds) {
    if ((unitsRemainingByInstrument.get(instrumentId) ?? 0n) > 0n) {
      return unsupported(`Cannot sell more ${instrumentId} units than are held.`);
    }
  }

  const auditBuilder = new AuditBuilder().addStep({
    stepId: 'HARVEST.FIFO.REQUEST',
    ruleId: 'R-201',
    statuteRef: null,
    description: 'Consume requested units within each instrument in FIFO order.',
    inputs: {
      sellDate: input.sellDate,
      instrumentIds: saleInstrumentIds.join(','),
      requestedUnits: saleInstrumentIds
        .map((instrumentId) => input.sellUnitsByInstrument[instrumentId]?.toString() ?? '0')
        .join(','),
    },
    formula: 'sort lots by instrumentId, buyDate, lotId; consume oldest units first',
    result: `${consumedLots.length} consumed lots`,
    verified: true,
  });

  for (const consumed of consumedLots) {
    const consumedLotKey = lotKey(consumed.instrumentId, consumed.lotId);
    const sourceLot = lotById.get(consumedLotKey);
    if (sourceLot === undefined) return unsupported(`Missing source lot ${consumed.lotId}.`);
    const longTermCutoff = addMonths(sourceLot.buyDate, 12n);
    const pricePerUnitPaise = input.prices[consumed.instrumentId];
    if (pricePerUnitPaise === undefined) {
      return unsupported(`Missing sale price for ${consumed.instrumentId}.`);
    }
    auditBuilder.addStep({
      stepId: 'HARVEST.FIFO.CONSUMED_LOT',
      ruleId: 'R-201',
      statuteRef: null,
      description: 'Record the consumed lot slice and its calendar-month holding term.',
      inputs: {
        lotId: consumed.lotId,
        instrumentId: consumed.instrumentId,
        units: consumed.units.toString(),
        buyDate: sourceLot.buyDate,
        longTermCutoff,
        sellDate: input.sellDate,
        pricePerUnitPaise: pricePerUnitPaise.toString(),
        costPerUnitPaise: sourceLot.costPerUnit.toString(),
      },
      formula: 'gain = units * (salePricePerUnit - costPerUnit); LT only if sellDate > addMonths(buyDate, 12)',
      result: `${consumed.term}; gainPaise=${consumed.gain.toString()}`,
      verified: true,
    });
  }

  auditBuilder.addStep({
    stepId: 'HARVEST.FIFO.REALIZED_TOTALS',
    ruleId: 'R-201',
    statuteRef: null,
    description: 'Aggregate realized gains and losses by holding term.',
    inputs: {
      stcgPaise: realized.stcg.toString(),
      ltcgPaise: realized.ltcg.toString(),
      stclPaise: realized.stcl.toString(),
      ltclPaise: realized.ltcl.toString(),
    },
    formula: 'classify signed per-lot gain by term and sign',
    result: `STCG=${realized.stcg};LTCG=${realized.ltcg};STCL=${realized.stcl};LTCL=${realized.ltcl}`,
    verified: true,
  });

  return {
    status: 'OK',
    result: { consumedLots, remainingLots, realized },
    auditSteps: auditBuilder.build(),
  };
}
