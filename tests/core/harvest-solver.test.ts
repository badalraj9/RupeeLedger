import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calculateRoundTripFriction } from '../../src/core/harvest/friction';
import { consumeFifo } from '../../src/core/harvest/fifo';
import { applyLossSetoff } from '../../src/core/harvest/setoff';
import { planHarvest } from '../../src/core/harvest/solver';
import { computeTax } from '../../src/core/tax/compute';
import type { FrictionModel, HarvestInput, HarvestPlan, TaxInput } from '../../src/core/types';
import { loadVectorFixtures, type HarvestVector } from '../../src/tests-support/vector-loader';

const propertyOptions = { numRuns: 100, seed: 53053 };

const zeroFriction: FrictionModel = {
  label: 'Zero friction',
  source: 'solver test fixture',
  asOfDate: '2026-11-30',
  illustrative: true,
  sttBuy: 0n,
  sttSell: 0n,
  exchangeBoth: 0n,
  stampBuy: 0n,
  gstOnExchange: 0n,
  flatPerOrder: 0n,
};

function taxInput(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    regime: 'NEW',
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

function harvestInput(overrides: Partial<HarvestInput> = {}): HarvestInput {
  return {
    lots: [],
    prices: {},
    sellDate: '2027-03-20',
    realized: { stcg: 0n, ltcg: 0n, stcl: 0n, ltcl: 0n },
    tax: taxInput(),
    friction: zeroFriction,
    ...overrides,
  };
}

function requirePlan(input: HarvestInput): HarvestPlan {
  const outcome = planHarvest(input);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error(outcome.reason ?? 'Expected the harvest solver to produce a plan.');
  }
  return outcome.result;
}

function loadHarvestVector(): HarvestVector {
  const fixture = loadVectorFixtures().find(
    (item): item is HarvestVector => item.kind === 'harvest',
  );
  if (fixture === undefined) throw new Error('Expected TV-14 in the vector fixtures.');
  return fixture;
}

function tv14Input(): HarvestInput {
  const vector = loadHarvestVector();
  return harvestInput({
    lots: vector.input.lots.map((lot) => ({
      lotId: lot.lotId,
      instrumentId: lot.instrumentId,
      quantity: BigInt(lot.quantity),
      buyDate: lot.buyDate,
      costPerUnit: BigInt(lot.costPerUnitPaise),
    })),
    prices: Object.fromEntries(
      Object.entries(vector.input.prices).map(([instrumentId, price]) => [
        instrumentId,
        BigInt(price),
      ]),
    ),
    realized: {
      stcg: BigInt(vector.expected.stclPaise),
      ltcg: 0n,
      stcl: 0n,
      ltcl: 0n,
    },
  });
}

function tinyOracleObjective(input: HarvestInput, units: bigint): { objective: bigint; tax: bigint } {
  const instrumentId = 'INDEX';
  const pricePerUnitPaise = input.prices[instrumentId];
  if (pricePerUnitPaise === undefined) throw new Error('Expected INDEX test price.');
  const fifoOutcome = consumeFifo({
    lots: input.lots,
    prices: input.prices,
    sellUnitsByInstrument: { [instrumentId]: units },
    sellDate: input.sellDate,
  });
  if (fifoOutcome.status !== 'OK' || fifoOutcome.result === undefined) {
    throw new Error(fifoOutcome.reason ?? 'Expected oracle FIFO calculation to succeed.');
  }
  const setoffOutcome = applyLossSetoff({
    stcg: input.realized.stcg + fifoOutcome.result.realized.stcg,
    ltcg: input.realized.ltcg + fifoOutcome.result.realized.ltcg,
    stcl: input.realized.stcl + fifoOutcome.result.realized.stcl,
    ltcl: input.realized.ltcl + fifoOutcome.result.realized.ltcl,
  });
  if (setoffOutcome.status !== 'OK' || setoffOutcome.result === undefined) {
    throw new Error(setoffOutcome.reason ?? 'Expected oracle set-off to succeed.');
  }
  const taxOutcome = computeTax({
    ...input.tax,
    stcgEquity: setoffOutcome.result.netStcg,
    ltcgEquityGross: setoffOutcome.result.netLtcg,
  });
  if (taxOutcome.status !== 'OK' || taxOutcome.result === undefined) {
    throw new Error(taxOutcome.reason ?? 'Expected oracle tax calculation to succeed.');
  }
  const frictionOutcome = calculateRoundTripFriction({
    units,
    pricePerUnitPaise,
    model: input.friction,
  });
  if (frictionOutcome.status !== 'OK' || frictionOutcome.result === undefined) {
    throw new Error(frictionOutcome.reason ?? 'Expected oracle friction calculation to succeed.');
  }
  return {
    objective: taxOutcome.result.totalTax + frictionOutcome.result.totalPaise,
    tax: taxOutcome.result.totalTax,
  };
}

describe('planHarvest', () => {
  it('uses TV-14 FIFO lots and STCL set-off in the full tax objective', () => {
    const input = tv14Input();
    const outcome = planHarvest(input);
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(outcome.reason ?? 'Expected TV-14 harvest planning to succeed.');
    }

    expect(outcome.result.sells).toEqual([{ instrumentId: 'INDEX', units: 250n }]);
    expect(outcome.result.perLot.map(({ lotId, gain, term }) => ({ lotId, gain, term }))).toEqual([
      { lotId: 'A', gain: 800_000n, term: 'LT' },
      { lotId: 'B', gain: 300_000n, term: 'LT' },
      { lotId: 'C', gain: -100_000n, term: 'ST' },
    ]);
    expect(outcome.result.taxAfter).toBe(0n);
    expect(outcome.result.carryForward).toEqual({ stcl: 0n, ltcl: 0n });
    expect(outcome.result.netBenefit).toBeGreaterThan(0n);
    expect(outcome.auditSteps.some((step) => step.stepId === 'HARVEST.FUTURE_BASIS.REBUY')).toBe(
      true,
    );
  });

  it('agrees with a tiny brute-force oracle over every integer sale quantity', () => {
    const input = harvestInput({
      lots: [
        {
          lotId: 'LOSS',
          instrumentId: 'INDEX',
          quantity: 2n,
          buyDate: '2026-07-01',
          costPerUnit: 30_000n,
        },
      ],
      prices: { INDEX: 10_000n },
      realized: { stcg: 10_000_000n, ltcg: 0n, stcl: 0n, ltcl: 0n },
    });

    let oracleUnits = 0n;
    let oracle = tinyOracleObjective(input, 0n);
    for (let units = 1n; units <= 2n; units += 1n) {
      const next = tinyOracleObjective(input, units);
      if (next.objective < oracle.objective) {
        oracleUnits = units;
        oracle = next;
      }
    }
    const plan = requirePlan(input);

    expect(plan.sells).toEqual([{ instrumentId: 'INDEX', units: oracleUnits }]);
    expect(plan.taxAfter + plan.friction).toBe(oracle.objective);
    expect(plan.taxAfter).toBe(oracle.tax);
  });

  it('allocates sell friction by lot sale value and assigns the residual to the last FIFO lot', () => {
    const input = harvestInput({
      lots: [
        {
          lotId: 'A',
          instrumentId: 'INDEX',
          quantity: 1n,
          buyDate: '2026-07-01',
          costPerUnit: 11_000n,
        },
        {
          lotId: 'B',
          instrumentId: 'INDEX',
          quantity: 1n,
          buyDate: '2026-08-01',
          costPerUnit: 12_000n,
        },
      ],
      prices: { INDEX: 10_000n },
      realized: { stcg: 10_000_000n, ltcg: 0n, stcl: 0n, ltcl: 0n },
      friction: { ...zeroFriction, flatPerOrder: 3n },
    });
    const outcome = planHarvest(input);
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(outcome.reason ?? 'Expected friction allocation planning to succeed.');
    }

    expect(outcome.result.sells).toEqual([{ instrumentId: 'INDEX', units: 2n }]);
    expect(outcome.result.friction).toBe(6n);
    expect(outcome.result.perLot.map((lot) => lot.gain)).toEqual([-1_002n, -2_001n]);
    expect(
      outcome.auditSteps
        .filter((step) => step.stepId === 'HARVEST.SOLVER.SELL_FRICTION_ALLOCATION')
        .map((step) => step.inputs.allocatedSellFrictionPaise),
    ).toEqual(['2', '1']);
  });

  it('adds a floored per-instrument exemption candidate from a simulated FIFO sale', () => {
    const outcome = planHarvest(
      harvestInput({
        lots: [
          {
            lotId: 'GAIN',
            instrumentId: 'INDEX',
            quantity: 2_000n,
            buyDate: '2025-01-01',
            costPerUnit: 0n,
          },
        ],
        prices: { INDEX: 10_000n },
      }),
    );
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(outcome.reason ?? 'Expected exemption candidate planning to succeed.');
    }

    expect(
      outcome.auditSteps.find((step) => step.stepId === 'HARVEST.SOLVER.CANDIDATES')?.result,
    ).toBe('INDEX=[0,1250,2000]');
  });

  it('warns when the selected plan pushes total income above the configured rebate limit', () => {
    const outcome = planHarvest(
      harvestInput({
        lots: [
          {
            lotId: 'LT-GAIN',
            instrumentId: 'INDEX',
            quantity: 1n,
            buyDate: '2025-01-01',
            costPerUnit: 0n,
          },
          {
            lotId: 'ST-LOSS',
            instrumentId: 'INDEX',
            quantity: 1n,
            buyDate: '2026-07-01',
            costPerUnit: 90_000_000n,
          },
        ],
        prices: { INDEX: 50_000_000n },
        realized: { stcg: 100_000_000n, ltcg: 0n, stcl: 0n, ltcl: 0n },
        tax: taxInput({ grossSalary: 27_500_000n }),
      }),
    );
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(outcome.reason ?? 'Expected rebate-warning planning to succeed.');
    }

    expect(outcome.result.sells).toEqual([{ instrumentId: 'INDEX', units: 2n }]);
    expect(outcome.result.taxBefore).toBeGreaterThan(outcome.result.taxAfter);
    expect(outcome.result.warnings).toHaveLength(1);
    expect(outcome.result.warnings[0]).toContain('REBATE_LOSS_WARNING');
    expect(outcome.auditSteps.some((step) => step.stepId === 'REBATE_LOSS_WARNING')).toBe(true);
  });

  it('abstains when the instrument-count limit is exceeded', () => {
    const lots = Array.from({ length: 9 }, (_, index) => ({
      lotId: `LOT-${index}`,
      instrumentId: `INSTRUMENT-${index}`,
      quantity: 1n,
      buyDate: '2026-07-01',
      costPerUnit: 1n,
    }));
    const prices = Object.fromEntries(lots.map((lot) => [lot.instrumentId, 1n]));
    const outcome = planHarvest(harvestInput({ lots, prices }));

    expect(outcome.status).toBe('ABSTAIN');
    expect(outcome.reason).toContain('at most 8 instruments');
  });

  it('abstains when candidate combinations exceed the exhaustive-search cap', () => {
    const lots = Array.from({ length: 48 }, (_, index) => {
      const instrumentIndex = index % 8;
      return {
        lotId: `LOT-${index}`,
        instrumentId: `INSTRUMENT-${instrumentIndex}`,
        quantity: 1n,
        buyDate: '2026-07-01',
        costPerUnit: 2n,
      };
    });
    const prices = Object.fromEntries(
      Array.from({ length: 8 }, (_, index) => [`INSTRUMENT-${index}`, 1n]),
    );
    const outcome = planHarvest(harvestInput({ lots, prices }));

    expect(outcome.status).toBe('ABSTAIN');
    expect(outcome.reason).toContain('200000 candidate combinations');
  });

  it('returns unsupported when an instrument has no sale price', () => {
    const outcome = planHarvest(
      harvestInput({
        lots: [
          {
            lotId: 'LOT',
            instrumentId: 'INDEX',
            quantity: 1n,
            buyDate: '2026-07-01',
            costPerUnit: 1n,
          },
        ],
      }),
    );

    expect(outcome.status).toBe('UNSUPPORTED');
    expect(outcome.reason).toContain('Missing sale price');
  });

  it('supports COMPARE by using the recommended lower-tax regime and NEW on ties', () => {
    const outcome = planHarvest(harvestInput({ tax: taxInput({ regime: 'COMPARE' }) }));
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(outcome.reason ?? 'Expected COMPARE harvest planning to succeed.');
    }

    expect(outcome.result.taxBefore).toBe(0n);
    expect(outcome.auditSteps.some((step) => step.stepId === 'HARVEST.TAX.REGIME_RECOMMENDATION')).toBe(
      true,
    );
    expect(
      outcome.auditSteps.find((step) => step.stepId === 'HARVEST.TAX.REGIME_RECOMMENDATION')?.result,
    ).toBe('NEW');
  });

  it('keeps total tax plus friction at or below the no-sale baseline', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 20_000n }), (salePricePaise) => {
        const outcome = planHarvest(
          harvestInput({
            lots: [
              {
                lotId: 'ST-LOSS',
                instrumentId: 'INDEX',
                quantity: 2n,
                buyDate: '2026-07-01',
                costPerUnit: 25_000n,
              },
              {
                lotId: 'LT-GAIN',
                instrumentId: 'INDEX',
                quantity: 1n,
                buyDate: '2025-01-01',
                costPerUnit: 2_000n,
              },
            ],
            prices: { INDEX: salePricePaise },
            realized: { stcg: 10_000_000n, ltcg: 0n, stcl: 0n, ltcl: 0n },
            friction: { ...zeroFriction, sttSell: 1_000n, exchangeBoth: 500n, flatPerOrder: 4n },
          }),
        );
        if (outcome.status !== 'OK' || outcome.result === undefined) return false;
        return outcome.result.taxAfter + outcome.result.friction <= outcome.result.taxBefore;
      }),
      propertyOptions,
    );
  });

  it('is invariant to lot input permutation', () => {
    const lots: HarvestInput['lots'] = [
      {
        lotId: 'A',
        instrumentId: 'ALPHA',
        quantity: 2n,
        buyDate: '2026-07-01',
        costPerUnit: 15_000n,
      },
      {
        lotId: 'B',
        instrumentId: 'BETA',
        quantity: 1n,
        buyDate: '2025-01-01',
        costPerUnit: 10_000n,
      },
      {
        lotId: 'C',
        instrumentId: 'ALPHA',
        quantity: 1n,
        buyDate: '2025-04-01',
        costPerUnit: 8_000n,
      },
    ];
    const input = harvestInput({
      lots,
      prices: { ALPHA: 10_000n, BETA: 10_000n },
      realized: { stcg: 10_000_000n, ltcg: 0n, stcl: 0n, ltcl: 0n },
      friction: { ...zeroFriction, sttSell: 200n, exchangeBoth: 100n, flatPerOrder: 7n },
    });
    const expected = planHarvest(input);
    const permutations = [
      lots,
      [lots[0]!, lots[2]!, lots[1]!],
      [lots[1]!, lots[0]!, lots[2]!],
      [lots[1]!, lots[2]!, lots[0]!],
      [lots[2]!, lots[0]!, lots[1]!],
      [lots[2]!, lots[1]!, lots[0]!],
    ];

    fc.assert(
      fc.property(fc.constantFrom(...permutations), (permutedLots) => {
        expect(planHarvest({ ...input, lots: permutedLots })).toEqual(expected);
        return true;
      }),
      propertyOptions,
    );
  });
});
