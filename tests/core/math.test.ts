import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyBps, applyPpm } from '../../src/core/math/rate';
import { divRoundHalfEven } from '../../src/core/math/round';

const propertyOptions = { numRuns: 10_000, seed: 11011 };
const magnitude = 2n ** 80n;

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}

describe('divRoundHalfEven', () => {
  it.each([
    [1n, 2n, 0n],
    [3n, 2n, 2n],
    [5n, 2n, 2n],
    [7n, 2n, 4n],
    [-1n, 2n, 0n],
    [-3n, 2n, -2n],
    [-5n, 2n, -2n],
    [-7n, 2n, -4n],
    [3n, -2n, -2n],
    [-3n, -2n, 2n],
  ])('rounds %s / %s to %s', (numerator, denominator, expected) => {
    expect(divRoundHalfEven(numerator, denominator)).toBe(expected);
  });

  it('throws a named DivisionByZero error for a zero denominator', () => {
    expect(() => divRoundHalfEven(1n, 0n)).toThrowError(
      expect.objectContaining({ name: 'DivisionByZero' }),
    );
  });

  it('is symmetric for signed operands and stays within half a unit', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: -magnitude, max: magnitude }),
        fc.bigInt({ min: -magnitude, max: magnitude }).filter((value) => value !== 0n),
        (numerator, denominator) => {
          const rounded = divRoundHalfEven(numerator, denominator);
          const reversedNumerator = divRoundHalfEven(-numerator, denominator);
          const reversedDenominator = divRoundHalfEven(numerator, -denominator);
          const errorNumerator = absolute(rounded * denominator - numerator);

          return (
            reversedNumerator === -rounded &&
            reversedDenominator === -rounded &&
            errorNumerator * 2n <= absolute(denominator)
          );
        },
      ),
      propertyOptions,
    );
  });
});

describe('rate application', () => {
  it('uses half-even rounding for basis points and parts per million', () => {
    expect(applyBps(15n, 1_000n)).toBe(2n);
    expect(applyBps(25n, 1_000n)).toBe(2n);
    expect(applyPpm(1_500n, 1_000n)).toBe(2n);
    expect(applyPpm(2_500n, 1_000n)).toBe(2n);
  });

  it('matches the shared rounded ratio for signed amounts and rates', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: -magnitude, max: magnitude }),
        fc.bigInt({ min: -magnitude, max: magnitude }),
        (amount, rate) =>
          applyBps(amount, rate) === divRoundHalfEven(amount * rate, 10_000n) &&
          applyPpm(amount, rate) === divRoundHalfEven(amount * rate, 1_000_000n),
      ),
      propertyOptions,
    );
  });
});
