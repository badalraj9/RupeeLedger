import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REMINDER_MARKER = '<!-- rupee-ledger:param-freshness -->';
export const REMINDER_TITLE = '[RupeeLedger] Verify UNVERIFIED statutory parameters';

export function createReminderPlan(registerText) {
  const entries = [];
  const ids = new Set();
  for (const line of registerText.split(/\r?\n/)) {
    if (!/^\|\s*SPR-\d{2}\s*\|/.test(line)) continue;
    const fields = line.split('|').slice(1, -1).map((field) => field.trim());
    const id = fields[0];
    const status = fields.at(-1);
    if (fields.length !== 4 || !status || ids.has(id)) throw new Error('Invalid or duplicate statutory register row.');
    ids.add(id);
    if (status.includes('UNVERIFIED')) entries.push({ id, status });
  }
  if (ids.size === 0) throw new Error('No statutory register rows were found.');
  if (entries.length === 0) return null;
  entries.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
  return { entries, title: REMINDER_TITLE, body: [
    REMINDER_MARKER, '', 'The statutory register still contains UNVERIFIED entries.', '',
    '| Register ID | Status |', '| --- | --- |',
    ...entries.map((entry) => `| ${entry.id} | ${entry.status} |`), '',
    'Review `docs/01-SRS.md` against primary sources. Update parameter data, status metadata and affected vectors together when a rule is verified.', '',
    'This is a freshness reminder, not a statutory verification. It does not change application parameters or mark entries verified.',
    '', 'Keep this issue open while verification is in progress; later runs reuse an existing open reminder rather than creating duplicates.', '',
  ].join('\n') };
}

export async function remindParameters({ registerText, repository, token, fetchImpl = globalThis.fetch }) {
  const plan = createReminderPlan(registerText);
  if (plan === null) return { status: 'CLEAR', parameterIds: [] };
  const parts = typeof repository === 'string' ? repository.split('/') : [];
  if (parts.length !== 2 || !parts.every((part) => /^(?!\.{1,2}$)[A-Za-z0-9_.-]+$/.test(part))) {
    throw new Error('Expected GITHUB_REPOSITORY in owner/repository form.');
  }
  if (typeof token !== 'string' || token.length === 0) throw new Error('GITHUB_TOKEN is required to open a reminder.');
  const endpoint = `https://api.github.com/repos/${parts.map(encodeURIComponent).join('/')}/issues`;
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' };
  async function request(url, options = {}) {
    const response = await fetchImpl(url, { ...options, headers, signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`GitHub issue request failed with HTTP ${response.status}.`);
    return response.json();
  }
  const parameterIds = plan.entries.map((entry) => entry.id);
  for (let page = 1; ; page += 1) {
    const issues = await request(`${endpoint}?state=open&per_page=100&page=${page}`);
    if (!Array.isArray(issues)) throw new Error('GitHub issue list response must be an array.');
    const existing = issues.find((issue) => issue !== null && typeof issue === 'object' &&
      !Object.hasOwn(issue, 'pull_request') && issue.title === REMINDER_TITLE &&
      typeof issue.body === 'string' && issue.body.includes(REMINDER_MARKER));
    if (existing !== undefined) {
      if (!Number.isInteger(existing.number) || existing.number <= 0) throw new Error('Existing reminder has no valid issue number.');
      return { status: 'EXISTS', parameterIds, issueNumber: existing.number };
    }
    if (issues.length < 100) break;
  }
  const sourceUrl = `https://github.com/${parts.map(encodeURIComponent).join('/')}/blob/main/docs/01-SRS.md#0-statutory-parameters-register-spr`;
  const body = plan.body.replace('`docs/01-SRS.md`', `[statutory register](${sourceUrl})`);
  const created = await request(endpoint, { method: 'POST', body: JSON.stringify({ title: plan.title, body }) });
  if (created === null || typeof created !== 'object' || !Number.isInteger(created.number) || created.number <= 0) {
    throw new Error('GitHub issue creation response did not contain an issue number.');
  }
  return { status: 'CREATED', parameterIds, issueNumber: created.number };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const registerText = readFileSync(resolve(root, 'docs/01-SRS.md'), 'utf8');
    const result = process.argv.includes('--dry-run')
      ? { status: 'DRY_RUN', plan: createReminderPlan(registerText) }
      : await remindParameters({ registerText, repository: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN });
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(`Parameter freshness reminder failed: ${error instanceof Error ? error.message : 'unknown error'}\n`);
    process.exitCode = 1;
  }
}
