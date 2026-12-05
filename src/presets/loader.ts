import preset01 from './01-tax-cliff.json';
import preset02 from './02-home-loan.json';
import preset03 from './03-nps.json';
import preset04 from './04-harvest.json';
import preset05 from './05-multi-loan.json';
import type { Result } from '../core/types';
import { parsePreset, PRESET_IDS, type Preset } from './schema';

const bundled: readonly unknown[] = [preset01, preset02, preset03, preset04, preset05];

export function loadPresets(): Result<Preset[]> {
  const presets: Preset[] = [];
  const auditSteps: Result<Preset[]>['auditSteps'] = [];
  for (const value of bundled) {
    const outcome = parsePreset(value);
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      return { status: 'UNSUPPORTED', reason: outcome.reason ?? 'A bundled preset failed validation.', auditSteps: outcome.auditSteps };
    }
    presets.push(outcome.result);
    auditSteps.push(...outcome.auditSteps);
  }
  if (presets.length !== PRESET_IDS.length || presets.some((preset, index) => preset.id !== PRESET_IDS[index])) {
    return { status: 'UNSUPPORTED', reason: 'Bundled presets must contain the five prescribed IDs in order.', auditSteps };
  }
  return { status: 'OK', result: presets, auditSteps };
}

export function loadPreset(id: string): Result<Preset> {
  const index = PRESET_IDS.findIndex((presetId) => presetId === id);
  if (index < 0) return { status: 'UNSUPPORTED', reason: `Unknown preset ID: ${id}.`, auditSteps: [] };
  return parsePreset(bundled[index]);
}

export function parsePresetJson(json: string): Result<Preset> {
  let value: unknown;
  try { value = JSON.parse(json); } catch {
    return { status: 'UNSUPPORTED', reason: 'preset: invalid JSON.', auditSteps: [] };
  }
  return parsePreset(value);
}
