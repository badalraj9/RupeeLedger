import { divRoundHalfEven } from '../math/round';
import type { IsoDate } from '../types';

interface CivilParts {
  year: bigint;
  month: bigint;
  day: bigint;
}

function floorDiv(numerator: bigint, positiveDenominator: bigint): bigint {
  const nearest = divRoundHalfEven(numerator, positiveDenominator);
  return numerator - nearest * positiveDenominator < 0n ? nearest - 1n : nearest;
}

function isLeapYear(year: bigint): boolean {
  return year % 4n === 0n && (year % 100n !== 0n || year % 400n === 0n);
}

function daysInMonth(year: bigint, month: bigint): bigint {
  if (month === 2n) return isLeapYear(year) ? 29n : 28n;
  if (month === 4n || month === 6n || month === 9n || month === 11n) return 30n;
  return 31n;
}

function parseIsoDate(value: IsoDate): CivilParts {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError('Expected YYYY-MM-DD format');
  }

  const year = BigInt(value.slice(0, 4));
  const month = BigInt(value.slice(5, 7));
  const day = BigInt(value.slice(8, 10));
  if (month < 1n || month > 12n || day < 1n || day > daysInMonth(year, month)) {
    throw new RangeError('Not a valid Gregorian calendar day');
  }

  return { year, month, day };
}

function formatIsoDate({ year, month, day }: CivilParts): IsoDate {
  if (year < 0n || year > 9999n) {
    throw new RangeError('Year is outside the four-digit range');
  }

  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day
    .toString()
    .padStart(2, '0')}`;
}

export function daysFromCivil(value: IsoDate): bigint {
  const { year, month, day } = parseIsoDate(value);
  const adjustedYear = year - (month <= 2n ? 1n : 0n);
  const era = floorDiv(adjustedYear, 400n);
  const yearOfEra = adjustedYear - era * 400n;
  const adjustedMonth = month + (month > 2n ? -3n : 9n);
  const dayOfYear = floorDiv(153n * adjustedMonth + 2n, 5n) + day - 1n;
  const dayOfEra =
    yearOfEra * 365n +
    floorDiv(yearOfEra, 4n) -
    floorDiv(yearOfEra, 100n) +
    dayOfYear;

  return era * 146097n + dayOfEra - 719468n;
}

export function addMonths(value: IsoDate, monthsToAdd: bigint): IsoDate {
  const { year, month, day } = parseIsoDate(value);
  const monthIndex = year * 12n + month - 1n + monthsToAdd;
  const targetYear = floorDiv(monthIndex, 12n);
  const targetMonth = monthIndex - targetYear * 12n + 1n;
  const targetDay = daysInMonth(targetYear, targetMonth);

  // R-004, SRS §4.1: clamp a day that does not exist in the target month.
  return formatIsoDate({
    year: targetYear,
    month: targetMonth,
    day: day < targetDay ? day : targetDay,
  });
}

export function daysBetween(start: IsoDate, end: IsoDate): bigint {
  return daysFromCivil(end) - daysFromCivil(start);
}

export function isAfter(left: IsoDate, right: IsoDate): boolean {
  return daysFromCivil(left) > daysFromCivil(right);
}
