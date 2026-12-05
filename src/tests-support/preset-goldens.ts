import { createHash } from 'node:crypto';
import { serialize } from '../core/audit/serialize';
import { computeTax } from '../core/tax/compute';
import { compareRegimes } from '../core/tax/compare';
import { salarySweep } from '../core/tax/sweep';
import { planHarvest } from '../core/harvest/solver';
import { buildSchedule } from '../core/debt/schedule';
import { compareScenarios } from '../core/debt/scenarios';
import { compareMultiLoan } from '../core/debt/multiLoan';
import type { Result } from '../core/types';
import { loadPresets } from '../presets/loader';
import type { Preset } from '../presets/schema';

interface GoldenOutcome {
  result: unknown;
  auditSha256: string;
  auditStepCount: string;
  unverifiedRules: string[];
}

export interface PresetGolden {
  presetId: string;
  name: string;
  inputSha256: string;
  outputs: Record<string, GoldenOutcome>;
}

function hash(value: unknown): string {
  return createHash('sha256').update(serialize(value)).digest('hex');
}

export function buildPresetGolden(preset: Preset): PresetGolden {
  const outputs: Record<string, GoldenOutcome> = {};
  function add<T>(name: string, outcome: Result<T>): void {
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      throw new Error(`${preset.id}/${name}: ${outcome.status}: ${outcome.reason ?? 'missing result'}`);
    }
    outputs[name] = { result: outcome.result, auditSha256: hash(outcome.auditSteps),
      auditStepCount: outcome.auditSteps.length.toString(),
      unverifiedRules: [...new Set(outcome.auditSteps.filter((step) => !step.verified).map((step) => step.ruleId))].sort() };
  }
  if (preset.tax.regime === 'COMPARE') add('taxComparison', compareRegimes(preset.tax));
  else add('tax', computeTax(preset.tax));
  if (preset.kind === 'TAX') {
    const sweep = preset.salarySweep;
    add('salarySweep', salarySweep(preset.tax, sweep.fromSalary, sweep.toSalary, sweep.step));
    add('whatIf', computeTax({ ...preset.tax, grossSalary: sweep.whatIfSalary }));
  } else if (preset.kind === 'NPS') {
    add('newNps', computeTax({ ...preset.tax, regime: 'NEW', employerNps: preset.nps.newEmployerNps }));
    add('oldNps', computeTax({ ...preset.tax, regime: 'OLD', employerNps: preset.nps.oldEmployerNps }));
  } else if (preset.kind === 'HARVEST') {
    add('harvest', planHarvest({ ...preset.harvest, tax: preset.tax }));
  } else {
    for (const loan of [...preset.loans].sort((left, right) => left.loanId < right.loanId ? -1 : left.loanId > right.loanId ? 1 : 0)) {
      add(`schedule.${loan.loanId}`, buildSchedule(loan));
    }
    add('scenarios', compareScenarios(preset.loans, preset.surplus, { ...preset.scenario, tax: preset.tax }));
    if (preset.kind === 'MULTI_LOAN') {
      add('avalanche', compareMultiLoan(preset.loans, preset.surplus, 'AVALANCHE'));
      add('snowball', compareMultiLoan(preset.loans, preset.surplus, 'SNOWBALL'));
    }
  }
  return { presetId: preset.id, name: preset.name,
    inputSha256: hash({ ...preset, schemaVersion: preset.schemaVersion.toString() }), outputs };
}

export function buildAllPresetGoldens(): PresetGolden[] {
  const outcome = loadPresets();
  if (outcome.status !== 'OK' || outcome.result === undefined) throw new Error(outcome.reason ?? 'Preset load failed.');
  return outcome.result.map(buildPresetGolden);
}

export function encodeGolden(value: unknown): string {
  return `${JSON.stringify(JSON.parse(serialize(value)), null, 2)}\n`;
}

function summary(value: unknown): string {
  if (Array.isArray(value)) return `${value.length} entries`;
  if (value === null || typeof value !== 'object') return String(value);
  const record = value as Record<string, unknown>;
  const fields: string[] = [];
  for (const key of Object.keys(record).sort()) {
    const item = record[key];
    if (typeof item === 'bigint' || typeof item === 'string' || typeof item === 'boolean' || item === null) {
      fields.push(`${key}=${String(item)}`);
    } else if (['new', 'old', 'tenureReduction', 'emiReduction', 'indexDeployment'].includes(key)) {
      fields.push(`${key}: ${summary(item)}`);
    }
  }
  return fields.join('; ');
}

export function renderGoldenReview(goldens: PresetGolden[]): string {
  const lines = ['# T-073 preset golden review packet', '',
    'Review status: candidate outputs awaiting Claude and Raj review before golden files are committed.', '',
    'All money is integer paise; rates use basis points. Results are engine-generated. Each file includes full solver results, a canonical input hash, a complete audit-trace hash and the rules whose audit steps remain unverified.', '',
    'Regenerate deliberately with UPDATE_PRESET_GOLDENS=1 and the preset-goldens Vitest file. Ordinary test runs compare candidates byte-for-byte and never rewrite them.', '',
    'Review the arithmetic, sample assumptions, unsupported cases, unverified provenance and the full JSON files before approval. These files capture current behavior; they do not independently prove statutory correctness.', ''];
  for (const golden of goldens) {
    lines.push(`## ${golden.presetId}: ${golden.name}`, '', `Input SHA-256: \`${golden.inputSha256}\``, '',
      `[Full candidate JSON](../../../tests/core/__snapshots__/${golden.presetId}.golden.json)`, '');
    for (const key of Object.keys(golden.outputs).sort()) {
      const output = golden.outputs[key];
      if (output === undefined) throw new Error('Missing generated output.');
      lines.push(`- ${key}: ${summary(output.result)}.`,
        `  Audit: ${output.auditStepCount} steps; SHA-256 \`${output.auditSha256}\`; unverified rules: ${output.unverifiedRules.join(', ') || 'none'}.`);
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}
