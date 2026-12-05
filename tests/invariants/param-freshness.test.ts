import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createReminderPlan, remindParameters, REMINDER_MARKER, REMINDER_TITLE } from '../../scripts/remind-param-freshness.mjs';

const register = '| SPR-01 | Verified | value | VERIFIED-2 |\n| SPR-03 | Unverified citation | value | UNVERIFIED |\n';
const require = createRequire(import.meta.url);
const yaml = require('js-yaml') as { load: (source: string) => unknown };
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

describe('parameter freshness reminder', () => {
  it('lists only unverified statuses in deterministic order without quoting unverified citations', () => {
    const plan = createReminderPlan(register);
    expect(plan?.entries).toEqual([{ id: 'SPR-03', status: 'UNVERIFIED' }]);
    expect(plan?.body).toContain(REMINDER_MARKER);
    expect(plan?.body).not.toContain('Unverified citation');
    expect(createReminderPlan('| SPR-01 | Name says UNVERIFIED | value | VERIFIED-2 |')).toBeNull();
    expect(() => createReminderPlan('')).toThrow('No statutory');
    expect(() => createReminderPlan(`${register}${register}`)).toThrow('duplicate');
  });

  it('does not contact GitHub when every entry is verified', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(remindParameters({ registerText: '| SPR-01 | A | 0 | VERIFIED-2 |', repository: '', token: '', fetchImpl }))
      .resolves.toEqual({ status: 'CLEAR', parameterIds: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('creates one issue after searching all open-issue pages', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response({ number: 7 }, 201));
    const outcome = await remindParameters({ registerText: register, repository: 'owner/repo', token: 'unit-test', fetchImpl });
    expect(outcome).toEqual({ status: 'CREATED', parameterIds: ['SPR-03'], issueNumber: 7 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0]?.[0]).toContain('state=open&per_page=100&page=1');
    const request = fetchImpl.mock.calls[1]?.[1];
    expect(request?.method).toBe('POST');
    const payload: unknown = JSON.parse(String(request?.body));
    expect(payload).toMatchObject({ title: REMINDER_TITLE, body: expect.stringContaining(REMINDER_MARKER) });
    expect(payload).toMatchObject({ body: expect.stringContaining('https://github.com/owner/repo/blob/main/docs/01-SRS.md') });
  });

  it('avoids duplicate reminders even when the open issue is on a later page', async () => {
    const issues = Array.from({ length: 100 }, (_, number) => ({ number, title: 'Other', body: '' }));
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(response(issues))
      .mockResolvedValueOnce(response([{ number: 42, title: REMINDER_TITLE, body: REMINDER_MARKER }]));
    const result = await remindParameters({ registerText: register, repository: 'owner/repo', token: 'unit-test', fetchImpl });
    expect(result.status).toBe('EXISTS');
    expect(fetchImpl.mock.calls[1]?.[0]).toContain('page=2');
    expect(fetchImpl.mock.calls.every((call) => call[1]?.method !== 'POST')).toBe(true);
  });

  it('does not mistake a pull request or an unrelated issue title for its own reminder', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(response([
      { number: 1, title: REMINDER_TITLE, body: REMINDER_MARKER, pull_request: {} },
      { number: 2, title: REMINDER_TITLE, body: 'Different issue' },
    ])).mockResolvedValueOnce(response({ number: 3 }, 201));
    expect((await remindParameters({ registerText: register, repository: 'owner/repo', token: 'unit-test', fetchImpl })).status).toBe('CREATED');
  });

  it('fails clearly on permissions, malformed responses or missing credentials without exposing the token', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response({ message: 'Denied' }, 403));
    const options = { registerText: register, repository: 'owner/repo', token: 'unit-test', fetchImpl };
    await expect(remindParameters(options)).rejects.toThrow('HTTP 403');
    await expect(remindParameters({ ...options, token: '' })).rejects.toThrow('GITHUB_TOKEN');
    await expect(remindParameters({ ...options, repository: '../../other' })).rejects.toThrow('owner/repository');
    await expect(remindParameters({ ...options, fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(response({})) })).rejects.toThrow('must be an array');
  });

  it('dry-runs the actual five unverified entries without credentials or issue creation', () => {
    const run = spawnSync(process.execPath, [resolve('scripts/remind-param-freshness.mjs'), '--dry-run'], { encoding: 'utf8' });
    expect(run.status).toBe(0);
    const result: unknown = JSON.parse(run.stdout);
    expect(result).toMatchObject({ status: 'DRY_RUN', plan: { entries: [
      { id: 'SPR-03' }, { id: 'SPR-07' }, { id: 'SPR-09' }, { id: 'SPR-10' }, { id: 'SPR-11' },
    ] } });
  });

  it('validates the weekly workflow schedule, scoped write permission and no-overlap concurrency', () => {
    const workflow = yaml.load(readFileSync(resolve('.github/workflows/param-freshness.yml'), 'utf8')) as Record<string, unknown>;
    expect(workflow.on).toEqual({ schedule: [{ cron: '0 4 * * 1' }], workflow_dispatch: null });
    expect(workflow.permissions).toEqual({ contents: 'read' });
    expect(workflow.concurrency).toEqual({ group: 'parameter-freshness-reminder', 'cancel-in-progress': false });
    expect(workflow.jobs).toMatchObject({ remind: { permissions: { contents: 'read', issues: 'write' }, steps: expect.arrayContaining([
      expect.objectContaining({ run: 'node scripts/remind-param-freshness.mjs', env: { GITHUB_TOKEN: '${{ github.token }}', GITHUB_REPOSITORY: '${{ github.repository }}' } }),
    ]) } });
  });
});
