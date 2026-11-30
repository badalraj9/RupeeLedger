import { describe, expect, it } from 'vitest';
import { consumeFifo } from '../../src/core/harvest/fifo';
import type { FifoInput, FifoRealization, Lot } from '../../src/core/types';
import { loadVectorFixtures, type HarvestVector } from '../../src/tests-support/vector-loader';

function loadHarvestVector(): HarvestVector {
  const fixture = loadVectorFixtures().find(
    (item): item is HarvestVector => item.kind === 'harvest',
  );
  if (fixture === undefined) throw new Error('Expected TV-14 in the vector fixtures.');
  return fixture;
}

const harvestVector = loadHarvestVector();

function vectorInput(): FifoInput {
  return {
    lots: harvestVector.input.lots.map((lot) => ({
      lotId: lot.lotId,
      instrumentId: lot.instrumentId,
      quantity: BigInt(lot.quantity),
      buyDate: lot.buyDate,
      costPerUnit: BigInt(lot.costPerUnitPaise),
    })),
    prices: Object.fromEntries(
      Object.entries(harvestVector.input.prices).map(([instrumentId, pricePaise]) => [
        instrumentId,
        BigInt(pricePaise),
      ]),
    ),
    sellUnitsByInstrument: {
      INDEX: BigInt(harvestVector.input.sellUnits),
    },
    sellDate: harvestVector.input.sellDate,
  };
}

function fifoInput(overrides: Partial<FifoInput> = {}): FifoInput {
  return {
    lots: [],
    prices: {},
    sellUnitsByInstrument: {},
    sellDate: '2026-01-01',
    ...overrides,
  };
}

function requireRealization(input: FifoInput): FifoRealization {
  const outcome = consumeFifo(input);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error(outcome.reason ?? 'Expected FIFO consumption to succeed.');
  }
  return outcome.result;
}

function singleLotInput(buyDate: string, sellDate: string): FifoInput {
  return fifoInput({
    lots: [
      {
        lotId: 'LOT',
        instrumentId: 'INDEX',
        quantity: 1n,
        buyDate,
        costPerUnit: 100n,
      },
    ],
    prices: { INDEX: 200n },
    sellUnitsByInstrument: { INDEX: 1n },
    sellDate,
  });
}

describe('consumeFifo', () => {
  it('matches the FIFO-consumption and holding-term fields in TV-14', () => {
    const outcome = consumeFifo(vectorInput());
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(outcome.reason ?? 'Expected TV-14 FIFO consumption to succeed.');
    }

    expect(
      outcome.result.consumedLots.map(({ lotId, units, term }) => ({ lotId, units, term })),
    ).toEqual(harvestVector.expected.consumedLots.map((lot) => ({
      lotId: lot.lotId,
      units: BigInt(lot.units),
      term: lot.term,
    })));
    expect(outcome.result.consumedLots.map((lot) => lot.gain)).toEqual([
      800_000n,
      300_000n,
      -40_000n,
    ]);
    expect(outcome.result.realized).toEqual({
      stcg: 0n,
      ltcg: BigInt(harvestVector.expected.ltcgGrossPaise),
      stcl: BigInt(harvestVector.expected.stclPaise),
      ltcl: 0n,
    });
    expect(outcome.result.remainingLots).toEqual([
      {
        lotId: 'C',
        instrumentId: 'INDEX',
        quantity: BigInt(harvestVector.expected.remainingLots[0]!.quantity),
        buyDate: '2026-06-10',
        costPerUnit: 20_000n,
      },
    ]);
    expect(outcome.auditSteps[0]?.stepId).toBe('HARVEST.FIFO.REQUEST');
    expect(outcome.auditSteps.filter((step) => step.stepId === 'HARVEST.FIFO.CONSUMED_LOT'))
      .toHaveLength(3);
  });

  it('consumes by instrument, then buy date, then lot id regardless of input order', () => {
    const lots: Lot[] = [
      {
        lotId: 'B',
        instrumentId: 'INDEX',
        quantity: 1n,
        buyDate: '2025-01-10',
        costPerUnit: 900n,
      },
      {
        lotId: 'Z',
        instrumentId: 'OTHER',
        quantity: 1n,
        buyDate: '2024-01-01',
        costPerUnit: 800n,
      },
      {
        lotId: 'A',
        instrumentId: 'INDEX',
        quantity: 1n,
        buyDate: '2025-01-10',
        costPerUnit: 700n,
      },
      {
        lotId: 'OLD',
        instrumentId: 'INDEX',
        quantity: 1n,
        buyDate: '2024-01-01',
        costPerUnit: 500n,
      },
    ];
    const input = fifoInput({
      lots,
      prices: { INDEX: 1_000n, OTHER: 1_000n },
      sellUnitsByInstrument: { INDEX: 3n, OTHER: 1n },
      sellDate: '2026-01-11',
    });
    const permuted = { ...input, lots: [...lots].reverse() };
    const outcome = consumeFifo(input);

    expect(outcome).toEqual(consumeFifo(permuted));
    expect(outcome.result?.consumedLots.map((lot) => `${lot.instrumentId}:${lot.lotId}`)).toEqual([
      'INDEX:OLD',
      'INDEX:A',
      'INDEX:B',
      'OTHER:Z',
    ]);
    expect(outcome.result?.remainingLots).toEqual([]);
  });

  it.each([
    ['day before the 12-month date', '2025-03-01', '2026-02-28', 'ST'],
    ['the exact 12-month date', '2025-03-01', '2026-03-01', 'ST'],
    ['day after the 12-month date', '2025-03-01', '2026-03-02', 'LT'],
  ] as const)('classifies the %s using a strict calendar-month comparison', (_name, buyDate, sellDate, term) => {
    expect(requireRealization(singleLotInput(buyDate, sellDate)).consumedLots[0]?.term).toBe(term);
  });

  it('clamps leap-day purchases to the last valid day in the target month', () => {
    expect(requireRealization(singleLotInput('2024-02-29', '2025-02-28')).consumedLots[0]?.term)
      .toBe('ST');
    expect(requireRealization(singleLotInput('2024-02-29', '2025-03-01')).consumedLots[0]?.term)
      .toBe('LT');
  });

  it('classifies long-term losses and leaves zero-gain slices out of realized totals', () => {
    const outcome = requireRealization(
      fifoInput({
        lots: [
          {
            lotId: 'LOSS',
            instrumentId: 'LONG',
            quantity: 1n,
            buyDate: '2024-02-29',
            costPerUnit: 100n,
          },
          {
            lotId: 'ZERO',
            instrumentId: 'ZERO',
            quantity: 1n,
            buyDate: '2025-03-01',
            costPerUnit: 100n,
          },
          {
            lotId: 'EMPTY',
            instrumentId: 'EMPTY',
            quantity: 0n,
            buyDate: '2025-03-01',
            costPerUnit: 100n,
          },
        ],
        prices: { LONG: 90n, ZERO: 100n },
        sellUnitsByInstrument: { EMPTY: 0n, LONG: 1n, ZERO: 1n },
        sellDate: '2025-03-02',
      }),
    );

    expect(outcome.consumedLots.map(({ lotId, gain, term }) => ({ lotId, gain, term }))).toEqual([
      { lotId: 'LOSS', gain: -10n, term: 'LT' },
      { lotId: 'ZERO', gain: 0n, term: 'ST' },
    ]);
    expect(outcome.realized).toEqual({ stcg: 0n, ltcg: 0n, stcl: 0n, ltcl: 10n });
    expect(outcome.remainingLots).toEqual([]);
  });

  it('allows the same lot id in different instruments but rejects an ambiguous duplicate', () => {
    const sharedLotId = {
      lotId: 'A',
      quantity: 1n,
      buyDate: '2025-01-01',
      costPerUnit: 100n,
    };
    const valid = consumeFifo(
      fifoInput({
        lots: [
          { ...sharedLotId, instrumentId: 'ONE' },
          { ...sharedLotId, instrumentId: 'TWO' },
        ],
        sellDate: '2026-01-01',
      }),
    );
    const duplicate = consumeFifo(
      fifoInput({
        lots: [
          { ...sharedLotId, instrumentId: 'ONE' },
          { ...sharedLotId, instrumentId: 'ONE' },
        ],
        sellDate: '2026-01-01',
      }),
    );

    expect(valid.status).toBe('OK');
    expect(duplicate).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'Duplicate lot id A for ONE.',
      auditSteps: [],
    });
  });

  it('reports unsupported dates, negative amounts, missing prices, and overselling', () => {
    const baseLot: Lot = {
      lotId: 'A',
      instrumentId: 'INDEX',
      quantity: 1n,
      buyDate: '2025-01-01',
      costPerUnit: 100n,
    };

    expect(consumeFifo(fifoInput({ sellDate: '2026-02-30' })).status).toBe('UNSUPPORTED');
    expect(
      consumeFifo(fifoInput({ lots: [{ ...baseLot, buyDate: '2025-02-30' }] })).status,
    ).toBe('UNSUPPORTED');
    expect(
      consumeFifo(fifoInput({ lots: [{ ...baseLot, buyDate: '2026-01-02' }] })).status,
    ).toBe('UNSUPPORTED');
    expect(consumeFifo(fifoInput({ lots: [{ ...baseLot, quantity: -1n }] })).status).toBe(
      'UNSUPPORTED',
    );
    expect(consumeFifo(fifoInput({ lots: [{ ...baseLot, costPerUnit: -1n }] })).status).toBe(
      'UNSUPPORTED',
    );
    expect(
      consumeFifo(fifoInput({ sellUnitsByInstrument: { INDEX: -1n } })).status,
    ).toBe('UNSUPPORTED');
    expect(
      consumeFifo(fifoInput({ sellUnitsByInstrument: { INDEX: 1n } })).status,
    ).toBe('UNSUPPORTED');
    expect(
      consumeFifo(
        fifoInput({
          lots: [baseLot],
          prices: { INDEX: -1n },
          sellUnitsByInstrument: { INDEX: 1n },
        }),
      ).status,
    ).toBe('UNSUPPORTED');
    expect(
      consumeFifo(
        fifoInput({
          lots: [baseLot],
          prices: { INDEX: 100n },
          sellUnitsByInstrument: { INDEX: 2n },
        }),
      ),
    ).toMatchObject({
      status: 'UNSUPPORTED',
      reason: 'Cannot sell more INDEX units than are held.',
    });
  });

  it('preserves held lots when a sale quantity is zero', () => {
    const input = fifoInput({
      lots: [
        {
          lotId: 'A',
          instrumentId: 'INDEX',
          quantity: 1n,
          buyDate: '2025-01-01',
          costPerUnit: 100n,
        },
      ],
      sellUnitsByInstrument: { INDEX: 0n },
    });

    expect(requireRealization(input).remainingLots).toEqual(input.lots);
    expect(requireRealization(input).consumedLots).toEqual([]);
  });
});
