import { describe, expect, it } from 'vitest';
import raw01 from '../../src/presets/01-tax-cliff.json';
import raw02 from '../../src/presets/02-home-loan.json';
import raw03 from '../../src/presets/03-nps.json';
import raw04 from '../../src/presets/04-harvest.json';
import raw05 from '../../src/presets/05-multi-loan.json';
import vector03 from '../vectors/TV-03.json';
import { loadPreset, loadPresets, parsePresetJson } from '../../src/presets/loader';
import { parsePreset, PRESET_IDS, type Preset } from '../../src/presets/schema';
import { computeTax } from '../../src/core/tax/compute';
import { compareRegimes } from '../../src/core/tax/compare';
import { salarySweep } from '../../src/core/tax/sweep';
import { planHarvest } from '../../src/core/harvest/solver';
import { buildSchedule } from '../../src/core/debt/schedule';
import { compareScenarios } from '../../src/core/debt/scenarios';
import { compareMultiLoan } from '../../src/core/debt/multiLoan';
import type { Result } from '../../src/core/types';

function requireResult<T>(outcome: Result<T>): T {
  expect(outcome.status, outcome.reason).toBe('OK');
  if (outcome.status !== 'OK' || outcome.result === undefined) throw new Error(outcome.reason);
  return outcome.result;
}

function requirePreset(id: string): Preset {
  return requireResult(loadPreset(id));
}

describe('bundled presets', () => {
  it('loads exactly five explicit sample datasets in prescribed order with bigint inputs', () => {
    const outcome = loadPresets();
    const presets = requireResult(outcome);
    expect(presets.map((preset) => preset.id)).toEqual(PRESET_IDS);
    expect(outcome.auditSteps).toHaveLength(5);
    for (const preset of presets) {
      expect(preset.schemaVersion).toBe(1);
      expect(preset.taxYear).toBe('2026-27');
      expect(preset.sampleData).toBe(true);
      expect(preset.assumptions.length).toBeGreaterThan(0);
      expect(typeof preset.tax.grossSalary).toBe('bigint');
    }
  });

  it('preserves preset 1 anchors and reproduces TV-03 in the separate what-if calculation', () => {
    const preset = requirePreset('PRESET-01');
    if (preset.kind !== 'TAX') throw new Error('Expected tax preset.');
    expect(preset.tax.grossSalary).toBe(124_000_000n);
    expect(preset.tax.basicDa).toBe(49_600_000n);
    expect(preset.salarySweep).toEqual({ fromSalary: 120_000_000n, toSalary: 140_000_000n,
      step: 100_000n, whatIfSalary: 127_510_000n });
    requireResult(computeTax(preset.tax));
    const points = requireResult(salarySweep(preset.tax, preset.salarySweep.fromSalary, preset.salarySweep.toSalary, preset.salarySweep.step));
    expect(points).toHaveLength(201);
    const whatIf = requireResult(computeTax({ ...preset.tax, grossSalary: preset.salarySweep.whatIfSalary }));
    expect(whatIf.totalTax).toBe(BigInt(vector03.expected.totalTaxPaise));
  });

  it('preserves preset 2 tax, loan and annualized-rent inputs and computes all scenarios', () => {
    const preset = requirePreset('PRESET-02');
    if (preset.kind !== 'DEBT') throw new Error('Expected debt preset.');
    expect(preset.tax.grossSalary).toBe(185_000_000n);
    expect(preset.tax.basicDa).toBe(74_000_000n);
    expect(preset.tax.hraReceived).toBe(37_000_000n);
    expect(preset.tax.rentPaid).toBe(33_600_000n);
    expect(preset.tax.metro).toBe(true);
    expect(preset.tax.sec123).toBe(15_000_000n);
    expect(preset.tax.homeLoanInterest).toBe(20_000_000n);
    expect(preset.loans[0]).toMatchObject({ principal: 650_000_000n, annualRate: 875n, tenureMonths: 240n, emiDay: 5n });
    expect(preset.surplus).toBe(2_000_000n);
    requireResult(compareRegimes(preset.tax));
    for (const loan of preset.loans) expect(requireResult(buildSchedule(loan)).rows.at(-1)?.closing).toBe(0n);
    requireResult(compareScenarios(preset.loans, preset.surplus, { ...preset.scenario, tax: preset.tax }));
  });

  it('preserves preset 3 contributions and computes NEW, OLD and COMPARE without hand-written outputs', () => {
    const preset = requirePreset('PRESET-03');
    if (preset.kind !== 'NPS') throw new Error('Expected NPS preset.');
    expect(preset.tax.grossSalary).toBe(280_000_000n);
    expect(preset.tax.basicDa).toBe(140_000_000n);
    expect(preset.tax.sec123).toBe(15_000_000n);
    expect(preset.tax.sec126).toBe(2_500_000n);
    expect(preset.tax.homeLoanInterest).toBe(20_000_000n);
    expect(preset.nps).toEqual({ newEmployerNps: 19_600_000n, oldEmployerNps: 14_000_000n });
    const comparison = requireResult(compareRegimes(preset.tax));
    expect(comparison.new).toEqual(requireResult(computeTax({ ...preset.tax, regime: 'NEW', employerNps: preset.nps.newEmployerNps })));
    expect(comparison.old).toEqual(requireResult(computeTax({ ...preset.tax, regime: 'OLD', employerNps: preset.nps.oldEmployerNps })));
  });

  it('loads seven preset 4 lots across three instruments and computes a harvest with illustrative fee provenance', () => {
    const preset = requirePreset('PRESET-04');
    if (preset.kind !== 'HARVEST') throw new Error('Expected harvest preset.');
    expect(preset.tax.grossSalary).toBe(90_000_000n);
    expect(preset.harvest.sellDate).toBe('2027-03-10');
    expect(preset.harvest.realized.ltcg).toBe(4_000_000n);
    expect(preset.harvest.lots).toHaveLength(7);
    expect(new Set(preset.harvest.lots.map((lot) => lot.instrumentId)).size).toBe(3);
    expect(preset.harvest.friction.illustrative).toBe(true);
    expect(preset.harvest.friction.label).toContain('ILLUSTRATIVE');
    expect(preset.harvest.friction.source).not.toBe('');
    const outcome = planHarvest({ ...preset.harvest, tax: preset.tax });
    const plan = requireResult(outcome);
    expect(plan.taxAfter + plan.friction).toBeLessThanOrEqual(plan.taxBefore);
    expect(outcome.auditSteps.filter((step) => step.ruleId === 'SPR-11').every((step) => !step.verified)).toBe(true);
  });

  it('preserves preset 5 amounts and rates, and computes both strategies and the 60-month comparison', () => {
    const preset = requirePreset('PRESET-05');
    if (preset.kind !== 'MULTI_LOAN') throw new Error('Expected multi-loan preset.');
    expect(preset.loans.map(({ loanId, principal, annualRate }) => ({ loanId, principal, annualRate }))).toEqual([
      { loanId: 'HOME', principal: 400_000_000n, annualRate: 860n },
      { loanId: 'CAR', principal: 60_000_000n, annualRate: 950n },
      { loanId: 'PERSONAL', principal: 30_000_000n, annualRate: 1_350n },
    ]);
    expect(preset.surplus).toBe(2_500_000n);
    expect(preset.scenario.horizonMonths).toBe(60n);
    requireResult(compareMultiLoan(preset.loans, preset.surplus, 'AVALANCHE'));
    requireResult(compareMultiLoan(preset.loans, preset.surplus, 'SNOWBALL'));
    requireResult(compareScenarios(preset.loans, preset.surplus, { ...preset.scenario, tax: preset.tax }));
  });

  it('returns fresh independent objects and deterministic serialization', () => {
    const first = requireResult(loadPresets());
    const encode = (value: unknown) => JSON.stringify(value, (_key, item: unknown) => typeof item === 'bigint' ? item.toString() : item);
    const expected = encode(first);
    first[0]!.tax.grossSalary = 0n;
    first[0]!.assumptions.push('Changed by caller');
    expect(encode(requireResult(loadPresets()))).toBe(expected);
    expect(loadPreset('unknown').status).toBe('UNSUPPORTED');
    expect(parsePresetJson('{broken').status).toBe('UNSUPPORTED');
    for (const raw of [raw01, raw02, raw03, raw04, raw05]) {
      expect(parsePresetJson(JSON.stringify(raw))).toEqual(parsePreset(raw));
    }
  });
});

describe('preset validation', () => {
  const invalid: Array<[string, unknown, string]> = [
    ['null', null, 'preset'], ['array', [], 'preset'],
    ['version', { ...raw01, schemaVersion: 2 }, 'schemaVersion'],
    ['year', { ...raw01, taxYear: '2025-26' }, 'taxYear'],
    ['ID', { ...raw01, id: 'PRESET-06' }, 'id'],
    ['kind', { ...raw01, kind: 'DEBT' }, 'kind'],
    ['extra key', { ...raw01, unexpected: true }, 'fields'],
    ['missing sample label', { ...raw01, sampleData: false }, 'sampleData'],
    ['empty assumptions', { ...raw01, assumptions: [] }, 'assumptions'],
    ['bad name', { ...raw01, name: ' ' }, 'name'],
    ['numeric money', { ...raw01, tax: { ...raw01.tax, grossSalary: 124000000 } }, 'grossSalary'],
    ['decimal money', { ...raw01, tax: { ...raw01.tax, grossSalary: '1.5' } }, 'grossSalary'],
    ['negative money', { ...raw01, tax: { ...raw01.tax, grossSalary: '-1' } }, 'grossSalary'],
    ['exponent money', { ...raw01, tax: { ...raw01.tax, grossSalary: '1e6' } }, 'grossSalary'],
    ['leading zeros', { ...raw01, tax: { ...raw01.tax, grossSalary: '001' } }, 'grossSalary'],
    ['bad boolean', { ...raw01, tax: { ...raw01.tax, metro: 'false' } }, 'metro'],
    ['bad regime', { ...raw01, tax: { ...raw01.tax, regime: 'AUTO' } }, 'regime'],
    ['bad sweep', { ...raw01, salarySweep: { ...raw01.salarySweep, step: '1' } }, 'salarySweep'],
    ['reversed sweep', { ...raw01, salarySweep: { ...raw01.salarySweep, toSalary: '0' } }, 'salarySweep'],
    ['NPS mismatch', { ...raw03, nps: { ...raw03.nps, newEmployerNps: '1' } }, 'nps'],
    ['invalid loan date', { ...raw02, loans: [{ ...raw02.loans[0], startDate: '2026-02-30' }] }, 'startDate'],
    ['invalid loan day', { ...raw02, loans: [{ ...raw02.loans[0], emiDay: '32' }] }, 'EMI day'],
    ['invalid tenure', { ...raw02, loans: [{ ...raw02.loans[0], tenureMonths: '0' }] }, 'tenure'],
    ['date overflow', { ...raw02, loans: [{ ...raw02.loans[0], tenureMonths: '999999' }] }, 'calendar'],
    ['zero EMI', { ...raw02, loans: [{ ...raw02.loans[0], emi: '0' }] }, 'EMI'],
    ['duplicate loans', { ...raw02, loans: [raw02.loans[0], raw02.loans[0]] }, 'unique'],
    ['empty loans', { ...raw02, loans: [] }, 'loans'],
    ['mixed dates', { ...raw05, loans: raw05.loans.map((loan, index) => ({ ...loan, emiDay: index === 0 ? '1' : '5' })) }, 'common'],
    ['zero horizon', { ...raw02, scenario: { ...raw02.scenario, horizonMonths: '0' } }, 'horizonMonths'],
    ['bad change date', { ...raw02, loans: [{ ...raw02.loans[0], rateChanges: [{ from: 'bad', annualRate: '1' }] }] }, 'from'],
    ['duplicate change dates', { ...raw02, loans: [{ ...raw02.loans[0], rateChanges: [{ from: '2026-06-01', annualRate: '1' }, { from: '2026-06-01', annualRate: '2' }] }] }, 'duplicate'],
    ['unlabelled friction', { ...raw04, harvest: { ...raw04.harvest, friction: { ...raw04.harvest.friction, illustrative: false } } }, 'illustrative'],
    ['missing illustrative label', { ...raw04, harvest: { ...raw04.harvest, friction: { ...raw04.harvest.friction, label: 'fees' } } }, 'ILLUSTRATIVE'],
    ['invalid fee date', { ...raw04, harvest: { ...raw04.harvest, friction: { ...raw04.harvest.friction, asOfDate: 'bad' } } }, 'asOfDate'],
    ['future lot', { ...raw04, harvest: { ...raw04.harvest, lots: [{ ...raw04.harvest.lots[0], buyDate: '2028-01-01' }] } }, 'sell date'],
    ['duplicate lots', { ...raw04, harvest: { ...raw04.harvest, lots: [raw04.harvest.lots[0], raw04.harvest.lots[0]] } }, 'distinct'],
    ['zero units', { ...raw04, harvest: { ...raw04.harvest, lots: [{ ...raw04.harvest.lots[0], quantity: '0' }] } }, 'positive'],
    ['missing price', { ...raw04, harvest: { ...raw04.harvest, prices: {} } }, 'prices'],
    ['prototype key', { ...raw04, harvest: { ...raw04.harvest, lots: [{ ...raw04.harvest.lots[0], instrumentId: '__proto__' }] } }, 'identifier'],
  ];

  it.each(invalid)('rejects %s atomically with a validation path', (_, value, path) => {
    const result = parsePreset(value);
    expect(result.status).toBe('UNSUPPORTED');
    expect(result.reason).toContain(path);
    expect(result.result).toBeUndefined();
    expect(result.auditSteps).toEqual([]);
  });
});
