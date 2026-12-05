import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { checkTraceability } from '../../scripts/check-traceability.mjs';

const directories: string[] = [];
const scanner = resolve('scripts/check-traceability.mjs');

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'rupee-trace-'));
  directories.push(root);
  for (const path of ['docs', 'tests/core', 'tests/vectors']) mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, 'docs/01-SRS.md'), '| R-001 | First |\n| R-002 | Second |\n| R-003 | Third |\n| TV-01 | Vector |\n');
  writeFileSync(join(root, 'docs/TRACEABILITY.md'), '| Requirement | Verification |\n| R-001–R-003 | [Proof](../tests/core/proof.test.ts) |\n');
  writeFileSync(join(root, 'tests/core/proof.test.ts'), 'export {};\n');
  writeFileSync(join(root, 'tests/vectors/TV-01.json'), '{"id":"TV-01"}');
  return root;
}

afterEach(() => {
  for (const root of directories.splice(0)) {
    if (dirname(resolve(root)) !== resolve(tmpdir()) || !basename(root).startsWith('rupee-trace-')) {
      throw new Error('Refusing to remove a directory outside the task-owned temporary fixtures.');
    }
    rmSync(root, { recursive: true, force: true });
  }
});

describe('traceability and vector checker', () => {
  it('accepts existing test mappings, including ranges, and exact SRS vector IDs', () => {
    expect(checkTraceability(fixture())).toEqual({ requirementCount: 3, mappedCount: 3, vectorCount: 1, failures: [] });
  });

  it('fails when a requirement loses its mapping instead of counting mentions in prose', () => {
    const root = fixture();
    writeFileSync(join(root, 'docs/TRACEABILITY.md'), '| R-001 / R-002 | [Proof](../tests/core/proof.test.ts); R-003 is unfinished |\n');
    expect(checkTraceability(root).failures).toContain('Missing test mapping: R-003');
    const command = spawnSync(process.execPath, [scanner, root], { encoding: 'utf8' });
    expect(command.status).toBe(1);
    expect(command.stderr).toContain('R-003');
  });

  it('rejects a missing test file and a link outside the test tree', () => {
    const root = fixture();
    writeFileSync(join(root, 'docs/TRACEABILITY.md'), '| R-001 | [Missing](../tests/core/missing.test.ts) |\n| R-002 / R-003 | [Outside](../../outside.test.ts) |\n');
    expect(checkTraceability(root).failures.join('\n')).toContain('missing test file');
    expect(checkTraceability(root).failures.join('\n')).toContain('escapes the tests directory');
  });

  it('rejects unknown requirements, reversed ranges and an empty specification', () => {
    const root = fixture();
    writeFileSync(join(root, 'docs/TRACEABILITY.md'), '| R-999 | [Proof](../tests/core/proof.test.ts) |\n');
    expect(checkTraceability(root).failures).toContain('Unknown requirement in traceability: R-999');
    writeFileSync(join(root, 'docs/TRACEABILITY.md'), '| R-003–R-001 | [Proof](../tests/core/proof.test.ts) |\n');
    expect(() => checkTraceability(root)).toThrow('Reversed requirement range');
    writeFileSync(join(root, 'docs/TRACEABILITY.md'), '');
    writeFileSync(join(root, 'docs/01-SRS.md'), '');
    expect(checkTraceability(root).failures).toContain('No requirement rows were found in the SRS.');
  });

  it('rejects missing, extra, malformed, duplicate and misnamed vector files', () => {
    const root = fixture();
    const vector = join(root, 'tests/vectors/TV-01.json');
    const original = readFileSync(vector, 'utf8');
    rmSync(vector);
    expect(checkTraceability(root).failures.join('\n')).toContain('must exactly match');
    writeFileSync(vector, '{broken');
    expect(checkTraceability(root).failures.join('\n')).toContain('Invalid vector');
    writeFileSync(vector, '{"id":"TV-02"}');
    expect(checkTraceability(root).failures.join('\n')).toContain('ID/filename mismatch');
    writeFileSync(vector, original);
    writeFileSync(join(root, 'tests/vectors/extra.json'), original);
    expect(checkTraceability(root).failures.join('\n')).toContain('Duplicate vector ID');
  });

  it('has a successful CLI exit only for complete mappings and vector sets', () => {
    const command = spawnSync(process.execPath, [scanner, fixture()], { encoding: 'utf8' });
    expect(command.status).toBe(0);
    expect(command.stdout).toContain('3/3 requirements; 1 vector files');
  });
});
