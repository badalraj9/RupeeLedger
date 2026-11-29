import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const defaultCoreDirectory = resolve(scriptDirectory, '../src/core');
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.mjs']);
const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0);
const dynamicTypePattern = new RegExp(`\\b${['a', 'ny'].join('')}\\b`);
const ignoreDirectivePattern = new RegExp(`@ts-${['ig', 'nore'].join('')}`);
const expectDirectivePattern = new RegExp(`@ts-${['expect', 'error'].join('-')}`);
const lintDirectivePattern = new RegExp(['eslint', 'disable'].join('-'));
const placeholderPattern = new RegExp(['TO', 'DO'].join(''));
const importPattern = /\b(?:from\s*|import\s*(?:\(\s*)?)['"]([^'"]+)['"]/g;

const forbiddenPatterns = [
  {
    rule: 'TypeScript numeric type',
    pattern: /[:<,\[|&=]\s*number\b|\bas\s+number\b|\bextends\s+number\b|=>\s*number\b/,
  },
  { rule: 'numeric constructor', pattern: /\bNumber\s*\(/ },
  { rule: 'integer string parser', pattern: /\bparseInt\s*\(/ },
  { rule: 'floating string parser', pattern: /\bparseFloat\s*\(/ },
  { rule: 'Math API', pattern: /\bMath\s*\./ },
  { rule: 'runtime date API', pattern: /\bDate\b/ },
  { rule: 'dynamic type escape', pattern: dynamicTypePattern },
  { rule: 'TypeScript ignore directive', pattern: ignoreDirectivePattern },
  { rule: 'TypeScript expected-error directive', pattern: expectDirectivePattern },
  { rule: 'lint suppression directive', pattern: lintDirectivePattern },
  { rule: 'console API', pattern: /\bconsole\s*\./ },
  { rule: 'infinite numeric value', pattern: /\bInfinity\b/ },
  { rule: 'not-a-number numeric value', pattern: /\bNaN\b/ },
  { rule: 'placeholder marker', pattern: placeholderPattern },
  {
    rule: 'environment or I/O API',
    pattern: /\b(?:window|document|DOM|localStorage|fetch|process|performance|fs)\b/,
  },
  {
    rule: 'decimal or scientific numeric literal',
    pattern: /(?<![\w.\u00a7])(?:\d[\d_]*\.\d[\d_]*|\d[\d_]*(?:\.\d[\d_]*)?[eE][+-]?\d[\d_]*)(?![\w.])/,
  },
];

function collectSourceFiles(directory, rootDirectory) {
  const entries = readdirSync(directory, { withFileTypes: true }).sort((left, right) =>
    compareText(left.name, right.name),
  );
  const files = [];

  for (const entry of entries) {
    const entryPath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(entryPath, rootDirectory));
    } else if (entry.isFile() && sourceExtensions.has(extname(entry.name))) {
      files.push({
        absolutePath: entryPath,
        relativePath: relative(rootDirectory, entryPath).split(sep).join('/'),
      });
    }
  }

  return files;
}

function restrictedImportRule(specifier, sourcePath, coreDirectory) {
  if (/^(?:next|react|react-dom)(?:\/|$)/.test(specifier)) {
    return 'framework import';
  }
  if (specifier.startsWith('node:')) return 'platform API import';
  if (/^@\/(?:app|ui|presets)(?:\/|$)/.test(specifier)) {
    return 'application-layer import';
  }
  if (specifier.startsWith('.')) {
    const importedPath = resolve(dirname(sourcePath), specifier);
    const pathFromCore = relative(coreDirectory, importedPath);
    if (pathFromCore === '..' || pathFromCore.startsWith(`..${sep}`)) {
      return 'application-layer import';
    }
  }
  return null;
}

export function scanCoreDirectory(coreDirectory = defaultCoreDirectory) {
  const rootDirectory = resolve(coreDirectory);
  if (!existsSync(rootDirectory) || !statSync(rootDirectory).isDirectory()) {
    throw new Error(`Core source directory does not exist: ${rootDirectory}`);
  }

  const sourceFiles = collectSourceFiles(rootDirectory, rootDirectory);
  const violations = [];

  for (const sourceFile of sourceFiles) {
    const sourceText = readFileSync(sourceFile.absolutePath, 'utf8');
    for (const forbidden of forbiddenPatterns) {
      const matcher = new RegExp(forbidden.pattern.source, `${forbidden.pattern.flags}g`);
      for (const match of sourceText.matchAll(matcher)) {
        const line = sourceText.slice(0, match.index).split('\n').length;
        violations.push({ filePath: sourceFile.relativePath, line, rule: forbidden.rule });
      }
    }

    for (const match of sourceText.matchAll(importPattern)) {
      const specifier = match[1];
      const rule = specifier
        ? restrictedImportRule(specifier, sourceFile.absolutePath, rootDirectory)
        : null;
      if (rule) {
        const line = sourceText.slice(0, match.index).split('\n').length;
        violations.push({ filePath: sourceFile.relativePath, line, rule });
      }
    }
  }

  return { sourceCount: sourceFiles.length, violations };
}

function run() {
  const coreDirectory = process.argv[2] ? resolve(process.argv[2]) : defaultCoreDirectory;
  try {
    const { sourceCount, violations } = scanCoreDirectory(coreDirectory);
    if (violations.length === 0) {
      process.stdout.write(`Core purity scan passed (${sourceCount} source files).\n`);
      return;
    }

    for (const violation of violations) {
      process.stderr.write(
        `${violation.filePath}:${violation.line} [${violation.rule}]\n`,
      );
    }
    process.stderr.write(`Core purity scan failed (${violations.length} violation(s)).\n`);
    process.exitCode = 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown scanner failure';
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run();
}
