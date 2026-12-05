import { addMonths, daysFromCivil } from '../core/date/civil';
import type { FrictionModel, HarvestInput, Loan, Result, TaxInput } from '../core/types';

export const PRESET_IDS = ['PRESET-01', 'PRESET-02', 'PRESET-03', 'PRESET-04', 'PRESET-05'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

interface PresetBase {
  schemaVersion: 1;
  id: PresetId;
  name: string;
  description: string;
  taxYear: '2026-27';
  sampleData: true;
  assumptions: string[];
  tax: TaxInput;
}

export interface TaxPreset extends PresetBase {
  kind: 'TAX';
  salarySweep: { fromSalary: bigint; toSalary: bigint; step: bigint; whatIfSalary: bigint };
}

export interface DebtPreset extends PresetBase {
  kind: 'DEBT' | 'MULTI_LOAN';
  loans: Loan[];
  surplus: bigint;
  scenario: { horizonMonths: bigint; annualReturnBps: bigint; lumpSum: bigint };
}

export interface NpsPreset extends PresetBase {
  kind: 'NPS';
  nps: { newEmployerNps: bigint; oldEmployerNps: bigint };
}

export interface HarvestPreset extends PresetBase {
  kind: 'HARVEST';
  harvest: Omit<HarvestInput, 'tax'>;
}

export type Preset = TaxPreset | DebtPreset | NpsPreset | HarvestPreset;

function record(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path}: expected an object.`);
  }
  return value as Record<string, unknown>;
}

function keys(value: Record<string, unknown>, expected: readonly string[], path: string): void {
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (actual.length !== wanted.length || actual.some((key, index) => key !== wanted[index])) {
    throw new Error(`${path}: expected exactly these fields: ${wanted.join(', ')}.`);
  }
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`${path}: expected non-empty text.`);
  return value;
}

function identifier(value: unknown, path: string): string {
  const result = text(value, path);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(result)) throw new Error(`${path}: invalid identifier.`);
  return result;
}

function amount(value: unknown, path: string): bigint {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value)) {
    throw new Error(`${path}: expected a non-negative integer encoded as a decimal string.`);
  }
  return BigInt(value);
}

function bool(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${path}: expected a boolean.`);
  return value;
}

function choice<const T extends readonly string[]>(value: unknown, options: T, path: string): T[number] {
  if (typeof value !== 'string' || !options.includes(value)) throw new Error(`${path}: expected ${options.join(' or ')}.`);
  return value as T[number];
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${path}: expected an array.`);
  return value;
}

function date(value: unknown, path: string): string {
  const result = text(value, path);
  try { daysFromCivil(result); } catch (error) {
    if (error instanceof RangeError) throw new Error(`${path}: expected a valid YYYY-MM-DD civil date.`);
    throw error;
  }
  return result;
}

function taxInput(value: unknown): TaxInput {
  const path = 'preset.tax';
  const input = record(value, path);
  keys(input, ['regime', 'ageBand', 'grossSalary', 'basicDa', 'hraReceived', 'rentPaid', 'metro',
    'employerNps', 'otherNormalIncome', 'stcgEquity', 'ltcgEquityGross', 'sec123', 'sec126',
    'homeLoanInterest', 'surchargeEnabled', 'roundingMode'], path);
  return {
    regime: choice(input.regime, ['NEW', 'OLD', 'COMPARE'], `${path}.regime`),
    ageBand: choice(input.ageBand, ['BELOW_60', 'SENIOR', 'SUPER_SENIOR'], `${path}.ageBand`),
    grossSalary: amount(input.grossSalary, `${path}.grossSalary`), basicDa: amount(input.basicDa, `${path}.basicDa`),
    hraReceived: amount(input.hraReceived, `${path}.hraReceived`), rentPaid: amount(input.rentPaid, `${path}.rentPaid`),
    metro: bool(input.metro, `${path}.metro`), employerNps: amount(input.employerNps, `${path}.employerNps`),
    otherNormalIncome: amount(input.otherNormalIncome, `${path}.otherNormalIncome`),
    stcgEquity: amount(input.stcgEquity, `${path}.stcgEquity`), ltcgEquityGross: amount(input.ltcgEquityGross, `${path}.ltcgEquityGross`),
    sec123: amount(input.sec123, `${path}.sec123`), sec126: amount(input.sec126, `${path}.sec126`),
    homeLoanInterest: amount(input.homeLoanInterest, `${path}.homeLoanInterest`),
    surchargeEnabled: bool(input.surchargeEnabled, `${path}.surchargeEnabled`),
    roundingMode: choice(input.roundingMode, ['NONE', 'STATUTORY_10'], `${path}.roundingMode`),
  };
}

function parseLoan(value: unknown, path: string): Loan {
  const input = record(value, path);
  keys(input, ['loanId', 'principal', 'annualRate', 'startDate', 'emiDay', 'tenureMonths', 'rateChanges',
    ...(Object.hasOwn(input, 'emi') ? ['emi'] : [])], path);
  const result: Loan = {
    loanId: identifier(input.loanId, `${path}.loanId`), principal: amount(input.principal, `${path}.principal`),
    annualRate: amount(input.annualRate, `${path}.annualRate`), startDate: date(input.startDate, `${path}.startDate`),
    emiDay: amount(input.emiDay, `${path}.emiDay`), tenureMonths: amount(input.tenureMonths, `${path}.tenureMonths`),
    rateChanges: list(input.rateChanges, `${path}.rateChanges`).map((item, index) => {
      const changePath = `${path}.rateChanges[${index}]`;
      const change = record(item, changePath);
      keys(change, ['from', 'annualRate'], changePath);
      return { from: date(change.from, `${changePath}.from`), annualRate: amount(change.annualRate, `${changePath}.annualRate`) };
    }).sort((left, right) => left.from < right.from ? -1 : left.from > right.from ? 1 : 0),
    ...(Object.hasOwn(input, 'emi') ? { emi: amount(input.emi, `${path}.emi`) } : {}),
  };
  if (result.emiDay < 1n || result.emiDay > 31n || result.tenureMonths === 0n || result.emi === 0n) {
    throw new Error(`${path}: require EMI day 1..31, positive tenure and positive supplied EMI.`);
  }
  if (new Set(result.rateChanges.map((change) => change.from)).size !== result.rateChanges.length) {
    throw new Error(`${path}.rateChanges: duplicate effective date.`);
  }
  const anchor = `${result.startDate.slice(0, 4)}-01-${result.emiDay.toString().padStart(2, '0')}`;
  try { addMonths(anchor, BigInt(result.startDate.slice(5, 7)) - 1n + result.tenureMonths); } catch (error) {
    if (error instanceof RangeError) throw new Error(`${path}.tenureMonths: exceeds the supported calendar range.`);
    throw error;
  }
  return result;
}

function friction(value: unknown): FrictionModel {
  const path = 'preset.harvest.friction';
  const input = record(value, path);
  keys(input, ['label', 'source', 'asOfDate', 'illustrative', 'sttBuy', 'sttSell', 'exchangeBoth',
    'stampBuy', 'gstOnExchange', 'flatPerOrder'], path);
  if (input.illustrative !== true) throw new Error(`${path}.illustrative: shipped sample fees must be illustrative.`);
  const label = text(input.label, `${path}.label`);
  if (!label.includes('ILLUSTRATIVE')) throw new Error(`${path}.label: must contain ILLUSTRATIVE.`);
  return { label, source: text(input.source, `${path}.source`), asOfDate: date(input.asOfDate, `${path}.asOfDate`),
    illustrative: true, sttBuy: amount(input.sttBuy, `${path}.sttBuy`), sttSell: amount(input.sttSell, `${path}.sttSell`),
    exchangeBoth: amount(input.exchangeBoth, `${path}.exchangeBoth`), stampBuy: amount(input.stampBuy, `${path}.stampBuy`),
    gstOnExchange: amount(input.gstOnExchange, `${path}.gstOnExchange`), flatPerOrder: amount(input.flatPerOrder, `${path}.flatPerOrder`) };
}

function harvestInput(value: unknown): HarvestPreset['harvest'] {
  const path = 'preset.harvest';
  const input = record(value, path);
  keys(input, ['sellDate', 'lots', 'prices', 'realized', 'friction'], path);
  const sellDate = date(input.sellDate, `${path}.sellDate`);
  const lots = list(input.lots, `${path}.lots`).map((item, index) => {
    const lotPath = `${path}.lots[${index}]`;
    const lot = record(item, lotPath);
    keys(lot, ['lotId', 'instrumentId', 'quantity', 'buyDate', 'costPerUnit'], lotPath);
    const parsed = { lotId: identifier(lot.lotId, `${lotPath}.lotId`), instrumentId: identifier(lot.instrumentId, `${lotPath}.instrumentId`),
      quantity: amount(lot.quantity, `${lotPath}.quantity`), buyDate: date(lot.buyDate, `${lotPath}.buyDate`),
      costPerUnit: amount(lot.costPerUnit, `${lotPath}.costPerUnit`) };
    if (parsed.quantity === 0n || parsed.buyDate > sellDate) throw new Error(`${lotPath}: require positive units purchased no later than the sell date.`);
    return parsed;
  });
  const lotIds = lots.map((lot) => `${lot.instrumentId.length}:${lot.instrumentId}${lot.lotId}`);
  if (lots.length === 0 || new Set(lotIds).size !== lots.length) throw new Error(`${path}.lots: require distinct non-empty lots.`);
  const priceData = record(input.prices, `${path}.prices`);
  const instrumentIds = [...new Set(lots.map((lot) => lot.instrumentId))].sort();
  keys(priceData, instrumentIds, `${path}.prices`);
  const prices: Record<string, bigint> = {};
  for (const id of instrumentIds) prices[id] = amount(priceData[id], `${path}.prices.${id}`);
  const realizedData = record(input.realized, `${path}.realized`);
  keys(realizedData, ['stcg', 'ltcg', 'stcl', 'ltcl'], `${path}.realized`);
  return { lots, prices, sellDate, realized: {
    stcg: amount(realizedData.stcg, `${path}.realized.stcg`), ltcg: amount(realizedData.ltcg, `${path}.realized.ltcg`),
    stcl: amount(realizedData.stcl, `${path}.realized.stcl`), ltcl: amount(realizedData.ltcl, `${path}.realized.ltcl`),
  }, friction: friction(input.friction) };
}

function validate(value: unknown): Preset {
  const input = record(value, 'preset');
  const id = choice(input.id, PRESET_IDS, 'preset.id');
  const kind = choice(input.kind, ['TAX', 'DEBT', 'NPS', 'HARVEST', 'MULTI_LOAN'], 'preset.kind');
  const kindById = { 'PRESET-01': 'TAX', 'PRESET-02': 'DEBT', 'PRESET-03': 'NPS', 'PRESET-04': 'HARVEST', 'PRESET-05': 'MULTI_LOAN' };
  if (kindById[id] !== kind) throw new Error('preset.kind: does not match the prescribed preset ID.');
  const kindKeys = kind === 'TAX' ? ['salarySweep'] : kind === 'NPS' ? ['nps']
    : kind === 'HARVEST' ? ['harvest'] : ['loans', 'surplus', 'scenario'];
  keys(input, ['schemaVersion', 'id', 'name', 'description', 'kind', 'taxYear', 'sampleData', 'assumptions', 'tax', ...kindKeys], 'preset');
  if (input.schemaVersion !== 1) throw new Error('preset.schemaVersion: expected version 1.');
  if (input.sampleData !== true) throw new Error('preset.sampleData: sample label is required.');
  const base: PresetBase = { schemaVersion: 1, id, name: text(input.name, 'preset.name'),
    description: text(input.description, 'preset.description'), taxYear: choice(input.taxYear, ['2026-27'], 'preset.taxYear'),
    sampleData: true, assumptions: list(input.assumptions, 'preset.assumptions').map((item, index) => text(item, `preset.assumptions[${index}]`)),
    tax: taxInput(input.tax) };
  if (base.assumptions.length === 0) throw new Error('preset.assumptions: sample assumptions are required.');
  if (kind === 'TAX') {
    const sweep = record(input.salarySweep, 'preset.salarySweep');
    keys(sweep, ['fromSalary', 'toSalary', 'step', 'whatIfSalary'], 'preset.salarySweep');
    const salarySweep = { fromSalary: amount(sweep.fromSalary, 'preset.salarySweep.fromSalary'),
      toSalary: amount(sweep.toSalary, 'preset.salarySweep.toSalary'), step: amount(sweep.step, 'preset.salarySweep.step'),
      whatIfSalary: amount(sweep.whatIfSalary, 'preset.salarySweep.whatIfSalary') };
    if (salarySweep.step !== 100_000n || salarySweep.toSalary < salarySweep.fromSalary) {
      throw new Error('preset.salarySweep: require increasing bounds and a Rs 1,000 step.');
    }
    return { ...base, kind, salarySweep };
  }
  if (kind === 'NPS') {
    const npsData = record(input.nps, 'preset.nps');
    keys(npsData, ['newEmployerNps', 'oldEmployerNps'], 'preset.nps');
    const nps = { newEmployerNps: amount(npsData.newEmployerNps, 'preset.nps.newEmployerNps'),
      oldEmployerNps: amount(npsData.oldEmployerNps, 'preset.nps.oldEmployerNps') };
    if (base.tax.regime !== 'COMPARE' || base.tax.employerNps !== nps.newEmployerNps) {
      throw new Error('preset.nps: require COMPARE and matching NEW contribution in tax inputs.');
    }
    return { ...base, kind, nps };
  }
  if (kind === 'HARVEST') return { ...base, kind, harvest: harvestInput(input.harvest) };
  const loans = list(input.loans, 'preset.loans').map((item, index) => parseLoan(item, `preset.loans[${index}]`));
  if (loans.length === 0 || new Set(loans.map((loan) => loan.loanId)).size !== loans.length) {
    throw new Error('preset.loans: require non-empty loans with unique IDs.');
  }
  const first = loans[0];
  if (loans.some((loan) => loan.startDate !== first?.startDate || loan.emiDay !== first?.emiDay)) {
    throw new Error('preset.loans: require a common start date and EMI day.');
  }
  const data = record(input.scenario, 'preset.scenario');
  keys(data, ['horizonMonths', 'annualReturnBps', 'lumpSum'], 'preset.scenario');
  const scenario = { horizonMonths: amount(data.horizonMonths, 'preset.scenario.horizonMonths'),
    annualReturnBps: amount(data.annualReturnBps, 'preset.scenario.annualReturnBps'), lumpSum: amount(data.lumpSum, 'preset.scenario.lumpSum') };
  if (scenario.horizonMonths === 0n) throw new Error('preset.scenario.horizonMonths: must be positive.');
  return { ...base, kind, loans, surplus: amount(input.surplus, 'preset.surplus'), scenario };
}

export function parsePreset(value: unknown): Result<Preset> {
  try {
    const result = validate(value);
    return { status: 'OK', result, auditSteps: [{ stepId: 'PRESET.VALIDATED', ruleId: 'R-403', statuteRef: null,
      description: 'Validate explicit sample inputs and convert decimal strings to bigint.',
      inputs: { presetId: result.id, schemaVersion: '1', sampleData: 'true' },
      formula: 'strict fields, primitive types, units, civil dates and cross-field checks', result: result.id, verified: true }] };
  } catch (error) {
    if (error instanceof Error) return { status: 'UNSUPPORTED', reason: error.message, auditSteps: [] };
    throw error;
  }
}
