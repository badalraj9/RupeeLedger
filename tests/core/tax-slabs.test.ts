import { describe, expect, it } from 'vitest';
import { slabTaxNew, slabTaxOld } from '../../src/core/tax/slabs';

const slabTopCases = [
  [40_000_000n, 0n],
  [80_000_000n, 2_000_000n],
  [120_000_000n, 6_000_000n],
  [160_000_000n, 12_000_000n],
  [200_000_000n, 20_000_000n],
  [240_000_000n, 30_000_000n],
] as const;

const slabInteriorCases = [
  [60_000_000n, 1_000_000n],
  [100_000_000n, 4_000_000n],
  [140_000_000n, 9_000_000n],
  [180_000_000n, 16_000_000n],
  [220_000_000n, 25_000_000n],
] as const;

describe('slabTaxNew', () => {
  it.each(slabTopCases)(
    'returns cumulative tax %s at the corresponding slab top',
    (taxableIncomePaise, expectedTaxPaise) => {
      expect(slabTaxNew(taxableIncomePaise)).toBe(expectedTaxPaise);
    },
  );

  it.each(slabInteriorCases)(
    'computes taxable income %s within a slab as %s paise',
    (taxableIncomePaise, expectedTaxPaise) => {
      expect(slabTaxNew(taxableIncomePaise)).toBe(expectedTaxPaise);
    },
  );

  it('applies the final marginal rate above the highest listed slab top', () => {
    expect(slabTaxNew(250_000_000n)).toBe(33_000_000n);
  });
});

const oldRegimeSlabCases = [
  ['BELOW_60', 25_000_000n, 0n],
  ['BELOW_60', 50_000_000n, 1_250_000n],
  ['BELOW_60', 100_000_000n, 11_250_000n],
  ['SENIOR', 30_000_000n, 0n],
  ['SENIOR', 50_000_000n, 1_000_000n],
  ['SENIOR', 100_000_000n, 11_000_000n],
  ['SUPER_SENIOR', 50_000_000n, 0n],
  ['SUPER_SENIOR', 100_000_000n, 10_000_000n],
] as const;

describe('slabTaxOld', () => {
  it.each(oldRegimeSlabCases)(
    'calculates the %s age-band slab tax at income %s',
    (ageBand, taxableIncomePaise, expectedTaxPaise) => {
      expect(slabTaxOld(taxableIncomePaise, ageBand)).toBe(expectedTaxPaise);
    },
  );

  it('applies the top marginal rate for each age band', () => {
    expect(slabTaxOld(120_000_000n, 'BELOW_60')).toBe(17_250_000n);
    expect(slabTaxOld(120_000_000n, 'SENIOR')).toBe(17_000_000n);
    expect(slabTaxOld(120_000_000n, 'SUPER_SENIOR')).toBe(16_000_000n);
  });
});
