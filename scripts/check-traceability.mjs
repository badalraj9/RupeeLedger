import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const testName = /\.test\.[cm]?[jt]sx?$/;

function inside(root, target) {
  const path = relative(root, target);
  return path !== '..' && !path.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) && !isAbsolute(path);
}

function requirementIds(cell) {
  const ids = new Set([...cell.matchAll(/\bR-\d{3}\b/g)].map((match) => match[0]));
  for (const match of cell.matchAll(/\bR-(\d{3})\s*(?:–|—|-|\.\.)\s*R-(\d{3})\b/g)) {
    const from = BigInt(match[1]);
    const to = BigInt(match[2]);
    if (to < from) throw new Error(`Reversed requirement range: ${match[0]}`);
    for (let id = from; id <= to; id += 1n) ids.add(`R-${id.toString().padStart(3, '0')}`);
  }
  return [...ids].sort();
}

export function checkTraceability(rootDirectory = defaultRoot) {
  const root = resolve(rootDirectory);
  const srsPath = resolve(root, 'docs/01-SRS.md');
  const tracePath = resolve(root, 'docs/TRACEABILITY.md');
  const srs = readFileSync(srsPath, 'utf8');
  const requirements = [...new Set([...srs.matchAll(/^\|\s*(R-\d{3})\s*\|/gm)].map((match) => match[1]))].sort();
  const vectorIds = [...new Set([...srs.matchAll(/^\|\s*(TV-\d{2})\s*\|/gm)].map((match) => match[1]))].sort();
  const failures = [];
  if (requirements.length === 0) failures.push('No requirement rows were found in the SRS.');
  if (vectorIds.length === 0) failures.push('No mandatory vector rows were found in the SRS.');
  const mapped = new Set();
  for (const line of readFileSync(tracePath, 'utf8').split(/\r?\n/)) {
    if (!line.trimStart().startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    const ids = requirementIds(cells[0] ?? '');
    if (ids.length === 0) continue;
    const testLinks = [...cells.slice(1).join(' ').matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
      .map((match) => match[1].split('#')[0]).filter((path) => testName.test(path));
    let validTest = false;
    for (const link of testLinks) {
      const target = resolve(dirname(tracePath), link);
      if (!inside(resolve(root, 'tests'), target)) {
        failures.push(`${ids.join(', ')}: test link escapes the tests directory: ${link}`);
        continue;
      }
      try {
        if (!statSync(target).isFile()) throw new Error('not a file');
        validTest = true;
      } catch {
        failures.push(`${ids.join(', ')}: missing test file: ${link}`);
      }
    }
    for (const id of ids) {
      if (!requirements.includes(id)) failures.push(`Unknown requirement in traceability: ${id}`);
      else if (validTest) mapped.add(id);
    }
  }
  for (const id of requirements) if (!mapped.has(id)) failures.push(`Missing test mapping: ${id}`);

  const vectorDirectory = resolve(root, 'tests/vectors');
  const files = readdirSync(vectorDirectory).filter((file) => file.endsWith('.json')).sort();
  const expectedFiles = vectorIds.map((id) => `${id}.json`);
  if (JSON.stringify(files) !== JSON.stringify(expectedFiles)) {
    failures.push(`Vector files must exactly match the ${vectorIds.length} SRS vectors: ${expectedFiles.join(', ')}`);
  }
  const seen = new Set();
  for (const file of files) {
    try {
      const vector = JSON.parse(readFileSync(resolve(vectorDirectory, file), 'utf8'));
      if (vector === null || typeof vector !== 'object' || Array.isArray(vector) || typeof vector.id !== 'string') {
        throw new Error('missing string id');
      }
      if (seen.has(vector.id)) failures.push(`Duplicate vector ID: ${vector.id}`);
      seen.add(vector.id);
      if (!vectorIds.includes(vector.id) || file !== `${vector.id}.json`) failures.push(`Vector ID/filename mismatch: ${file}`);
    } catch (error) {
      failures.push(`Invalid vector ${file}: ${error instanceof Error ? error.message : 'invalid JSON'}`);
    }
  }
  return { requirementCount: requirements.length, mappedCount: mapped.size, vectorCount: files.length, failures };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkTraceability(process.argv[2] ?? defaultRoot);
    for (const failure of result.failures) process.stderr.write(`${failure}\n`);
    process.stdout.write(`Traceability: ${result.mappedCount}/${result.requirementCount} requirements; ${result.vectorCount} vector files.\n`);
    if (result.failures.length > 0) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`Traceability check failed: ${error instanceof Error ? error.message : 'unknown error'}\n`);
    process.exitCode = 1;
  }
}
