import { describe, expect, it } from 'vitest';
import { calculateRoundTripFriction } from '../../src/core/harvest/friction';
import type { FrictionModel, RoundTripFrictionInput } from '../../src/core/types';

const testFriction: FrictionModel = {
  label: 'Test table',
  source: 'hand-computed test values',
  asOfDate: '2026-11-30',
  illustrative: true,
  sttBuy: 1_000n,
  sttSell: 2_000n,
  exchangeBoth: 500n,
  stampBuy: 150n,
  gstOnExchange: 1_800n,
  flatPerOrder: 25n,
};

function frictionInput(overrides: Partial<RoundTripFrictionInput> = {}): RoundTripFrictionInput {
  return {
    units: 10n,
    pricePerUnitPaise: 100_000n,
    model: testFriction,
    ...overrides,
  };
}

function requireFriction(input: RoundTripFrictionInput) {
  const outcome = calculateRoundTripFriction(input);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error(outcome.reason ?? 'Expected friction calculation to succeed.');
  }
  return { result: outcome.result, auditSteps: outcome.auditSteps };
}

describe('calculateRoundTripFriction', () => {
  it('matches hand-computed sell and rebuy charges', () => {
    const outcome = requireFriction(frictionInput());
    const result = outcome.result;

    expect(result.sellValuePaise).toBe(1_000_000n);
    expect(result.rebuyValuePaise).toBe(1_000_000n);
    expect(result.sellCharges).toEqual({
      sttPaise: 2_000n,
      exchangePaise: 500n,
      gstOnExchangePaise: 90n,
      flatOrderPaise: 25n,
      totalPaise: 2_615n,
    });
    expect(result.rebuyCharges).toEqual({
      sttPaise: 1_000n,
      exchangePaise: 500n,
      gstOnExchangePaise: 90n,
      stampDutyPaise: 150n,
      flatOrderPaise: 25n,
      totalPaise: 1_765n,
    });
    expect(result.totalPaise).toBe(4_380n);
  });

  it('rounds each order charge independently with half-even arithmetic', () => {
    const outcome = requireFriction(frictionInput({
      units: 1n,
      pricePerUnitPaise: 1n,
      model: {
        ...testFriction,
        sttBuy: 500_000n,
        sttSell: 500_000n,
        exchangeBoth: 0n,
        stampBuy: 0n,
        gstOnExchange: 0n,
        flatPerOrder: 0n,
      },
    }));

    expect(outcome.result.sellCharges.sttPaise).toBe(0n);
    expect(outcome.result.rebuyCharges.sttPaise).toBe(0n);
    expect(outcome.result.totalPaise).toBe(0n);
  });

  it('does not charge order fees when there are zero units', () => {
    const outcome = requireFriction(frictionInput({ units: 0n }));

    expect(outcome.result.totalPaise).toBe(0n);
    expect(outcome.result.sellCharges.flatOrderPaise).toBe(0n);
    expect(outcome.result.rebuyCharges.flatOrderPaise).toBe(0n);
  });

  it('marks SPR-11 audit evidence unverified and records model provenance', () => {
    const outcome = requireFriction(frictionInput());
    const [auditStep] = outcome.auditSteps;

    expect(outcome.auditSteps).toHaveLength(1);
    expect(auditStep?.ruleId).toBe('SPR-11');
    expect(auditStep?.verified).toBe(false);
    expect(auditStep?.statuteRef).toBeNull();
    expect(auditStep?.inputs.modelLabel).toBe(testFriction.label);
    expect(auditStep?.inputs.modelSource).toBe(testFriction.source);
    expect(auditStep?.inputs.modelAsOfDate).toBe(testFriction.asOfDate);
  });

  it('returns deterministic results and audit steps', () => {
    const first = calculateRoundTripFriction(frictionInput());
    const second = calculateRoundTripFriction(frictionInput());

    expect(first).toEqual(second);
  });

  it.each([
    { units: -1n, pricePerUnitPaise: 1n },
    { units: 1n, pricePerUnitPaise: -1n },
  ])('rejects negative trade amounts as unsupported', (trade) => {
    const outcome = calculateRoundTripFriction(frictionInput(trade));

    expect(outcome.status).toBe('UNSUPPORTED');
    expect(outcome.reason).toBeDefined();
    expect(outcome.auditSteps).toEqual([]);
  });

  it.each(['sttBuy', 'sttSell', 'exchangeBoth', 'stampBuy', 'gstOnExchange', 'flatPerOrder'] as const)(
    'rejects a negative %s model value as unsupported',
    (field) => {
      const outcome = calculateRoundTripFriction(frictionInput({
        model: { ...testFriction, [field]: -1n },
      }));

      expect(outcome.status).toBe('UNSUPPORTED');
      expect(outcome.reason).toBeDefined();
      expect(outcome.auditSteps).toEqual([]);
    },
  );
});
