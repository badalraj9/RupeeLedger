import { describe, expect, it } from 'vitest';
import { slabTaxNew } from '../../src/core/tax/slabs';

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
