import { describe, expect, it } from 'vitest';
import { formatPaise } from '../../src/ui/format/money';

describe('formatPaise', () => {
  it.each([
    [0n, '0.00'],
    [5n, '0.05'],
    [99n, '0.99'],
    [100n, '1.00'],
    [999n, '9.99'],
    [1000n, '10.00'],
    [99_999n, '999.99'],
    [100_000n, '1,000.00'],
    [1_234_567n, '12,345.67'],
    [12_345_678n, '1,23,456.78'],
    [123_456_789n, '12,34,567.89'],
    [1_000_000_000n, '1,00,00,000.00'],
  ])('groups %s paise as %s', (paise, expected) => {
    expect(formatPaise(paise)).toBe(expected);
  });

  it('keeps the sign outside the grouped amount', () => {
    expect(formatPaise(-123_456_789n)).toBe('-12,34,567.89');
    expect(formatPaise(-5n)).toBe('-0.05');
  });

  it('stays exact beyond the Number safe-integer range', () => {
    expect(formatPaise(9_007_199_254_740_993n)).toBe('9,00,71,99,25,47,409.93');
    expect(formatPaise(123_456_789_012_345_678_901n)).toBe(
      '12,34,56,78,90,12,34,56,789.01',
    );
  });
});
