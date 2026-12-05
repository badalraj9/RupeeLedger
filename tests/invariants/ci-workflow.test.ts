import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml') as { load: (source: string) => unknown };
const source = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a workflow mapping.');
  return value as Record<string, unknown>;
}

describe('CI workflow', () => {
  it('parses valid YAML, triggers on push and PR, and uses read-only repository permissions', () => {
    const workflow = record(yaml.load(source));
    expect(workflow.on).toEqual(['push', 'pull_request', 'workflow_dispatch']);
    expect(workflow.permissions).toEqual({ contents: 'read' });
    expect(record(workflow.env).NEXT_TELEMETRY_DISABLED).toBe('1');
  });

  it('installs the lockfile before all five required checks and does not ignore their failures', () => {
    const workflow = record(yaml.load(source));
    const job = record(record(workflow.jobs).verify);
    expect(job['runs-on']).toBe('ubuntu-latest');
    const steps: unknown = job.steps;
    if (!Array.isArray(steps)) throw new Error('Expected workflow steps.');
    const mappings = steps.map((step: unknown) => record(step));
    expect(mappings.flatMap((step) => typeof step.run === 'string' ? [step.run] : [])).toEqual([
      'npm ci', 'npm run typecheck', 'npm run lint', 'npm run test', 'npm run test:invariants', 'npm run test:traceability', 'npm run build',
    ]);
    expect(mappings.every((step) => step['continue-on-error'] === undefined && step.if === undefined)).toBe(true);
    const checkout = mappings.find((step) => typeof step.uses === 'string' && step.uses.startsWith('actions/checkout@'));
    expect(record(checkout?.with)['persist-credentials']).toBe(false);
    const node = mappings.find((step) => typeof step.uses === 'string' && step.uses.startsWith('actions/setup-node@'));
    expect(record(node?.with)).toMatchObject({ 'node-version': '22', cache: 'npm', 'cache-dependency-path': 'package-lock.json' });
  });
});
