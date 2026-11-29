import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { daysFromCivil } from '../core/date/civil';

export const VECTOR_IDS = [
  'TV-01',
  'TV-02',
  'TV-03',
  'TV-04',
  'TV-05',
  'TV-06',
  'TV-07',
  'TV-08',
  'TV-09',
  'TV-10',
  'TV-11',
  'TV-12',
  'TV-13',
  'TV-14',
  'TV-15',
] as const;

export type VectorId = (typeof VECTOR_IDS)[number];
export type TaxVectorId = Exclude<VectorId, 'TV-14' | 'TV-15'>;
export type IntegerString = string;

export interface TaxVectorInput {
  taxYear: '2026-27';
  regime: 'NEW' | 'OLD';
  ageBand: 'BELOW_60';
  grossSalaryPaise: IntegerString;
  basicDaPaise: IntegerString;
  hraReceivedPaise: IntegerString;
  rentPaidPaise: IntegerString;
  metro: boolean;
  employerNpsPaise: IntegerString;
  otherNormalIncomePaise: IntegerString;
  stcgEquityPaise: IntegerString;
  ltcgEquityGrossPaise: IntegerString;
  sec123Paise: IntegerString;
  sec126Paise: IntegerString;
  homeLoanInterestPaise: IntegerString;
  surchargeEnabled: boolean;
  roundingMode: 'NONE';
}

export interface TaxVector {
  id: TaxVectorId;
  kind: 'tax';
  input: TaxVectorInput;
  expected: {
    totalTaxPaise: IntegerString;
    intermediates: Record<string, IntegerString>;
  };
}

export interface HarvestVector {
  id: 'TV-14';
  kind: 'harvest';
  input: {
    lots: Array<{
      lotId: string;
      instrumentId: string;
      quantity: IntegerString;
      buyDate: string;
      costPerUnitPaise: IntegerString;
    }>;
    prices: Record<string, IntegerString>;
    sellDate: string;
    sellUnits: IntegerString;
    frictionPaise: IntegerString;
  };
  expected: {
    consumedLots: Array<{ lotId: string; units: IntegerString; term: 'ST' | 'LT' }>;
    ltcgGrossPaise: IntegerString;
    stclPaise: IntegerString;
    netLtcgPaise: IntegerString;
    remainingLots: Array<{ lotId: string; quantity: IntegerString }>;
    totalTaxPaise: IntegerString;
  };
}

export interface DebtInterestVector {
  id: 'TV-15';
  kind: 'debt-interest';
  input: {
    principalPaise: IntegerString;
    annualRateBps: IntegerString;
    days: IntegerString;
  };
  expected: { interestPaise: IntegerString };
}

export type VectorFixture = TaxVector | HarvestVector | DebtInterestVector;

const defaultVectorDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../tests/vectors',
);
const integerPattern = /^-?\d+$/;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const compareText = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);

function requireRecord(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
  path: string,
): void {
  const actual = Object.keys(value).sort(compareText);
  const expected = [...keys].sort(compareText);
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new Error(`${path} must contain exactly: ${expected.join(', ')}`);
  }
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${path} must be a non-empty string`);
  }
  return value;
}

function requireIntegerString(value: unknown, path: string): IntegerString {
  if (typeof value !== 'string' || !integerPattern.test(value)) {
    throw new Error(`${path} must be an integer encoded as a string`);
  }
  return value;
}

function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${path} must be a boolean`);
  return value;
}

function requireChoice<const Choices extends readonly string[]>(
  value: unknown,
  choices: Choices,
  path: string,
): Choices[number] {
  if (typeof value !== 'string' || !choices.includes(value)) {
    throw new Error(`${path} must be one of: ${choices.join(', ')}`);
  }
  return value as Choices[number];
}

function requireIsoDate(value: unknown, path: string): string {
  const date = requireString(value, path);
  if (!isoDatePattern.test(date)) throw new Error(`${path} must use YYYY-MM-DD format`);
  daysFromCivil(date);
  return date;
}

function requireIntegerMap(value: unknown, path: string): Record<string, IntegerString> {
  const record = requireRecord(value, path);
  const result: Record<string, IntegerString> = {};
  for (const key of Object.keys(record).sort(compareText)) {
    if (key.length === 0) throw new Error(`${path} keys must be non-empty`);
    result[key] = requireIntegerString(record[key], `${path}.${key}`);
  }
  return result;
}

function parseTaxVector(
  id: TaxVectorId,
  inputValue: unknown,
  expectedValue: unknown,
): TaxVector {
  const input = requireRecord(inputValue, `${id}.input`);
  requireExactKeys(
    input,
    [
      'taxYear',
      'regime',
      'ageBand',
      'grossSalaryPaise',
      'basicDaPaise',
      'hraReceivedPaise',
      'rentPaidPaise',
      'metro',
      'employerNpsPaise',
      'otherNormalIncomePaise',
      'stcgEquityPaise',
      'ltcgEquityGrossPaise',
      'sec123Paise',
      'sec126Paise',
      'homeLoanInterestPaise',
      'surchargeEnabled',
      'roundingMode',
    ],
    `${id}.input`,
  );
  const taxYear = requireChoice(input.taxYear, ['2026-27'], `${id}.input.taxYear`);
  const regime = requireChoice(input.regime, ['NEW', 'OLD'], `${id}.input.regime`);
  const ageBand = requireChoice(input.ageBand, ['BELOW_60'], `${id}.input.ageBand`);
  const taxInput: TaxVectorInput = {
    taxYear,
    regime,
    ageBand,
    grossSalaryPaise: requireIntegerString(input.grossSalaryPaise, `${id}.input.grossSalaryPaise`),
    basicDaPaise: requireIntegerString(input.basicDaPaise, `${id}.input.basicDaPaise`),
    hraReceivedPaise: requireIntegerString(input.hraReceivedPaise, `${id}.input.hraReceivedPaise`),
    rentPaidPaise: requireIntegerString(input.rentPaidPaise, `${id}.input.rentPaidPaise`),
    metro: requireBoolean(input.metro, `${id}.input.metro`),
    employerNpsPaise: requireIntegerString(input.employerNpsPaise, `${id}.input.employerNpsPaise`),
    otherNormalIncomePaise: requireIntegerString(
      input.otherNormalIncomePaise,
      `${id}.input.otherNormalIncomePaise`,
    ),
    stcgEquityPaise: requireIntegerString(input.stcgEquityPaise, `${id}.input.stcgEquityPaise`),
    ltcgEquityGrossPaise: requireIntegerString(
      input.ltcgEquityGrossPaise,
      `${id}.input.ltcgEquityGrossPaise`,
    ),
    sec123Paise: requireIntegerString(input.sec123Paise, `${id}.input.sec123Paise`),
    sec126Paise: requireIntegerString(input.sec126Paise, `${id}.input.sec126Paise`),
    homeLoanInterestPaise: requireIntegerString(
      input.homeLoanInterestPaise,
      `${id}.input.homeLoanInterestPaise`,
    ),
    surchargeEnabled: requireBoolean(input.surchargeEnabled, `${id}.input.surchargeEnabled`),
    roundingMode: requireChoice(input.roundingMode, ['NONE'], `${id}.input.roundingMode`),
  };

  const expected = requireRecord(expectedValue, `${id}.expected`);
  requireExactKeys(expected, ['totalTaxPaise', 'intermediates'], `${id}.expected`);
  return {
    id,
    kind: 'tax',
    input: taxInput,
    expected: {
      totalTaxPaise: requireIntegerString(expected.totalTaxPaise, `${id}.expected.totalTaxPaise`),
      intermediates: requireIntegerMap(expected.intermediates, `${id}.expected.intermediates`),
    },
  };
}

function parseHarvestVector(inputValue: unknown, expectedValue: unknown): HarvestVector {
  const id = 'TV-14';
  const input = requireRecord(inputValue, `${id}.input`);
  requireExactKeys(input, ['lots', 'prices', 'sellDate', 'sellUnits', 'frictionPaise'], `${id}.input`);
  if (!Array.isArray(input.lots)) throw new Error(`${id}.input.lots must be an array`);
  const lots = input.lots.map((item, index) => {
    const path = `${id}.input.lots[${index}]`;
    const lot = requireRecord(item, path);
    requireExactKeys(lot, ['lotId', 'instrumentId', 'quantity', 'buyDate', 'costPerUnitPaise'], path);
    return {
      lotId: requireString(lot.lotId, `${path}.lotId`),
      instrumentId: requireString(lot.instrumentId, `${path}.instrumentId`),
      quantity: requireIntegerString(lot.quantity, `${path}.quantity`),
      buyDate: requireIsoDate(lot.buyDate, `${path}.buyDate`),
      costPerUnitPaise: requireIntegerString(lot.costPerUnitPaise, `${path}.costPerUnitPaise`),
    };
  });
  const expected = requireRecord(expectedValue, `${id}.expected`);
  requireExactKeys(
    expected,
    ['consumedLots', 'ltcgGrossPaise', 'stclPaise', 'netLtcgPaise', 'remainingLots', 'totalTaxPaise'],
    `${id}.expected`,
  );
  if (!Array.isArray(expected.consumedLots)) {
    throw new Error(`${id}.expected.consumedLots must be an array`);
  }
  if (!Array.isArray(expected.remainingLots)) {
    throw new Error(`${id}.expected.remainingLots must be an array`);
  }
  const consumedLots = expected.consumedLots.map((item, index) => {
    const path = `${id}.expected.consumedLots[${index}]`;
    const lot = requireRecord(item, path);
    requireExactKeys(lot, ['lotId', 'units', 'term'], path);
    return {
      lotId: requireString(lot.lotId, `${path}.lotId`),
      units: requireIntegerString(lot.units, `${path}.units`),
      term: requireChoice(lot.term, ['ST', 'LT'], `${path}.term`),
    };
  });
  const remainingLots = expected.remainingLots.map((item, index) => {
    const path = `${id}.expected.remainingLots[${index}]`;
    const lot = requireRecord(item, path);
    requireExactKeys(lot, ['lotId', 'quantity'], path);
    return {
      lotId: requireString(lot.lotId, `${path}.lotId`),
      quantity: requireIntegerString(lot.quantity, `${path}.quantity`),
    };
  });

  return {
    id,
    kind: 'harvest',
    input: {
      lots,
      prices: requireIntegerMap(input.prices, `${id}.input.prices`),
      sellDate: requireIsoDate(input.sellDate, `${id}.input.sellDate`),
      sellUnits: requireIntegerString(input.sellUnits, `${id}.input.sellUnits`),
      frictionPaise: requireIntegerString(input.frictionPaise, `${id}.input.frictionPaise`),
    },
    expected: {
      consumedLots,
      ltcgGrossPaise: requireIntegerString(expected.ltcgGrossPaise, `${id}.expected.ltcgGrossPaise`),
      stclPaise: requireIntegerString(expected.stclPaise, `${id}.expected.stclPaise`),
      netLtcgPaise: requireIntegerString(expected.netLtcgPaise, `${id}.expected.netLtcgPaise`),
      remainingLots,
      totalTaxPaise: requireIntegerString(expected.totalTaxPaise, `${id}.expected.totalTaxPaise`),
    },
  };
}

function parseDebtInterestVector(inputValue: unknown, expectedValue: unknown): DebtInterestVector {
  const id = 'TV-15';
  const input = requireRecord(inputValue, `${id}.input`);
  requireExactKeys(input, ['principalPaise', 'annualRateBps', 'days'], `${id}.input`);
  const expected = requireRecord(expectedValue, `${id}.expected`);
  requireExactKeys(expected, ['interestPaise'], `${id}.expected`);
  return {
    id,
    kind: 'debt-interest',
    input: {
      principalPaise: requireIntegerString(input.principalPaise, `${id}.input.principalPaise`),
      annualRateBps: requireIntegerString(input.annualRateBps, `${id}.input.annualRateBps`),
      days: requireIntegerString(input.days, `${id}.input.days`),
    },
    expected: { interestPaise: requireIntegerString(expected.interestPaise, `${id}.expected.interestPaise`) },
  };
}

export function parseVectorFixture(value: unknown, source = 'vector fixture'): VectorFixture {
  const fixture = requireRecord(value, source);
  requireExactKeys(fixture, ['id', 'kind', 'input', 'expected'], source);
  const id = requireChoice(fixture.id, VECTOR_IDS, `${source}.id`);
  const kind = requireChoice(fixture.kind, ['tax', 'harvest', 'debt-interest'], `${source}.kind`);

  if (kind === 'tax') {
    if (id === 'TV-14' || id === 'TV-15') throw new Error(`${source}.kind does not match ${id}`);
    return parseTaxVector(id, fixture.input, fixture.expected);
  }
  if (kind === 'harvest') {
    if (id !== 'TV-14') throw new Error(`${source}.kind does not match ${id}`);
    return parseHarvestVector(fixture.input, fixture.expected);
  }
  if (id !== 'TV-15') throw new Error(`${source}.kind does not match ${id}`);
  return parseDebtInterestVector(fixture.input, fixture.expected);
}

export function loadVectorFixtures(vectorDirectory = defaultVectorDirectory): VectorFixture[] {
  const directory = resolve(vectorDirectory);
  const files = readdirSync(directory)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort(compareText);
  const expectedFiles = VECTOR_IDS.map((id) => `${id}.json`);
  if (files.length !== expectedFiles.length || files.some((fileName, index) => fileName !== expectedFiles[index])) {
    throw new Error(`Expected exactly ${expectedFiles.join(', ')} in ${directory}`);
  }

  return files.map((fileName) => {
    const filePath = join(directory, fileName);
    const source: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
    const fixture = parseVectorFixture(source, fileName);
    if (`${fixture.id}.json` !== fileName) throw new Error(`${fileName} contains ${fixture.id}`);
    return fixture;
  });
}
