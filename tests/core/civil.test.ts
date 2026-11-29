import { describe, expect, it } from 'vitest';
import { addMonths, daysBetween, daysFromCivil, isAfter } from '../../src/core/date/civil';

describe('daysFromCivil', () => {
  it.each([
    ['1970-01-01', 0n],
    ['2000-03-01', 11_017n],
    ['2024-01-01', 19_723n],
    ['2025-01-01', 20_089n],
  ])('maps %s to its civil-day index', (date, expected) => {
    expect(daysFromCivil(date)).toBe(expected);
  });

  it('counts leap and non-leap year boundaries exactly', () => {
    expect(daysBetween('2024-01-01', '2025-01-01')).toBe(366n);
    expect(daysBetween('2023-01-01', '2024-01-01')).toBe(365n);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2n);
    expect(daysBetween('2023-02-28', '2023-03-01')).toBe(1n);
    expect(daysBetween('2025-01-01', '2024-01-01')).toBe(-366n);
  });
});

describe('addMonths', () => {
  it('clamps leap days and month ends to the target month', () => {
    expect(addMonths('2024-02-29', 12n)).toBe('2025-02-28');
    expect(addMonths('2024-01-31', 1n)).toBe('2024-02-29');
    expect(addMonths('2023-01-31', 1n)).toBe('2023-02-28');
    expect(addMonths('2024-03-31', -1n)).toBe('2024-02-29');
  });
});

describe('isAfter and date validation', () => {
  it('compares dates strictly', () => {
    expect(isAfter('2025-02-28', '2025-02-27')).toBe(true);
    expect(isAfter('2025-02-28', '2025-02-28')).toBe(false);
    expect(isAfter('2025-02-27', '2025-02-28')).toBe(false);
  });

  it.each(['2023-02-29', '2024-04-31', '2024-13-01', '24-01-01'])('rejects invalid date %s', (date) => {
    expect(() => daysFromCivil(date)).toThrow(RangeError);
  });

  it('rejects month addition outside the four-digit year range', () => {
    expect(() => addMonths('9999-12-31', 1n)).toThrow(RangeError);
  });
});
