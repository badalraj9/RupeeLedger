import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const scannerPath = resolve(repositoryRoot, 'scripts/check-core-purity.mjs');
const temporaryDirectories: string[] = [];

function makeCoreDirectory() {
  const directory = mkdtempSync(join(tmpdir(), 'rupeeledger-purity-'));
  temporaryDirectories.push(directory);
  const coreDirectory = join(directory, 'src', 'core');
  mkdirSync(coreDirectory, { recursive: true });
  return coreDirectory;
}

function runScanner(coreDirectory: string) {
  return spawnSync(process.execPath, [scannerPath, coreDirectory], {
    encoding: 'utf8',
  });
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('core purity scanner', () => {
  it('passes the current core source tree', () => {
    const result = spawnSync(process.execPath, [scannerPath], { encoding: 'utf8' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Core purity scan passed');
  });

  it('passes clean source in an isolated core directory', () => {
    const coreDirectory = makeCoreDirectory();
    writeFileSync(join(coreDirectory, 'safe.ts'), 'export const paise = 100n;\n');

    const result = runScanner(coreDirectory);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('1 source files');
  });

  it('fails when an injected numeric type, clock API, or dynamic type escape appears', () => {
    const coreDirectory = makeCoreDirectory();
    const dynamicType = ['a', 'ny'].join('');
    writeFileSync(
      join(coreDirectory, 'numeric.ts'),
      'export const amount: number = 3;\n' +
        'export type Values = Record<string, number>;\n' +
        'export type Mixed = string | number;\n' +
        'export type List = number[];\n' +
        'export type Mapper = (text: string) => number;\n',
    );
    writeFileSync(join(coreDirectory, 'clock.ts'), 'export const now = Date.now();\n');
    writeFileSync(join(coreDirectory, 'escape.ts'), `export type Unsafe = ${dynamicType};\n`);

    const result = runScanner(coreDirectory);
    const output = `${result.stdout}${result.stderr}`;
    expect(result.status).toBe(1);
    expect(output).toContain('numeric.ts:1 [TypeScript numeric type]');
    expect(output).toContain('numeric.ts:2 [TypeScript numeric type]');
    expect(output).toContain('numeric.ts:3 [TypeScript numeric type]');
    expect(output).toContain('numeric.ts:4 [TypeScript numeric type]');
    expect(output).toContain('numeric.ts:5 [TypeScript numeric type]');
    expect(output).toContain('clock.ts:1 [runtime date API]');
    expect(output).toContain('escape.ts:1 [dynamic type escape]');
  });

  it('rejects framework, platform, and application-layer imports', () => {
    const coreDirectory = makeCoreDirectory();
    writeFileSync(join(coreDirectory, 'framework.ts'), "import { useState } from 'react';\n");
    writeFileSync(join(coreDirectory, 'platform.ts'), "import { readFileSync } from 'node:fs';\n");
    writeFileSync(join(coreDirectory, 'ui.ts'), "import { Panel } from '../ui/panel';\n");

    const result = runScanner(coreDirectory);
    const output = `${result.stdout}${result.stderr}`;
    expect(result.status).toBe(1);
    expect(output).toContain('framework.ts:1 [framework import]');
    expect(output).toContain('platform.ts:1 [platform API import]');
    expect(output).toContain('ui.ts:1 [application-layer import]');
  });
});
