import { describe, expect, it } from 'vitest';
import { applyLossSetoff } from '../../src/core/harvest/setoff';
import type { FifoRealization } from '../../src/core/types';
import { loadVectorFixtures, type HarvestVector } from '../../src/tests-support/vector-loader';

function loadHarvestVector(): HarvestVector {
  const fixture = loadVectorFixtures().find(
    (item): item is HarvestVector => item.kind === 'harvest',
  );
  if (fixture === undefined) throw new Error('Expected TV-14 in the vector fixtures.');
  return fixture;
}

function requireSetoff(input: FifoRealization['realized']) {
  const outcome = applyLossSetoff(input);
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error(outcome.reason ?? 'Expected loss set-off to succeed.');
  }
  return outcome.result;
}

describe('applyLossSetoff', () => {
  it('matches TV-14 net LTCG after STCL set-off', () => {
    const vector = loadHarvestVector();
    const outcome = applyLossSetoff({
      stcg: 0n,
      ltcg: BigInt(vector.expected.ltcgGrossPaise),
      stcl: BigInt(vector.expected.stclPaise),
      ltcl: 0n,
    });

    expect(outcome.status).toBe('OK');
    expect(outcome.result?.netLtcg).toBe(BigInt(vector.expected.netLtcgPaise));
    expect(outcome.result?.netStcg).toBe(0n);
    expect(outcome.result?.carryForwardStcl).toBe(0n);
    expect(outcome.result?.carryForwardLtcl).toBe(0n);
  });

  it('uses STCL against STCG before applying the remainder to LTCG', () => {
    const result = requireSetoff({ stcg: 70n, ltcg: 40n, stcl: 100n, ltcl: 0n });

    expect(result.stclUsedAgainstStcg).toBe(70n);
    expect(result.stclUsedAgainstLtcg).toBe(30n);
    expect(result.netStcg).toBe(0n);
    expect(result.netLtcg).toBe(10n);
    expect(result.carryForwardStcl).toBe(0n);
  });

  it('sets LTCL off against LTCG only and carries the excess forward', () => {
    const result = requireSetoff({ stcg: 500n, ltcg: 80n, stcl: 0n, ltcl: 100n });

    expect(result.netStcg).toBe(500n);
    expect(result.netLtcg).toBe(0n);
    expect(result.ltclUsedAgainstLtcg).toBe(80n);
    expect(result.carryForwardLtcl).toBe(20n);
  });

  it('reports both losses as carry-forward when there are no eligible gains', () => {
    const result = requireSetoff({ stcg: 0n, ltcg: 0n, stcl: 15n, ltcl: 25n });

    expect(result.carryForwardStcl).toBe(15n);
    expect(result.carryForwardLtcl).toBe(25n);
    expect(result.stclUsedAgainstStcg).toBe(0n);
    expect(result.stclUsedAgainstLtcg).toBe(0n);
    expect(result.ltclUsedAgainstLtcg).toBe(0n);
  });

  it('returns ordered R-202 audit steps with verified rule data', () => {
    const outcome = applyLossSetoff({ stcg: 70n, ltcg: 40n, stcl: 100n, ltcl: 50n });

    expect(outcome.auditSteps.map((step) => step.stepId)).toEqual([
      'HARVEST.SETOFF.STCL',
      'HARVEST.SETOFF.LTCL',
    ]);
    expect(outcome.auditSteps.every((step) => step.ruleId === 'R-202')).toBe(true);
    expect(outcome.auditSteps.every((step) => step.verified)).toBe(true);
  });

  it.each(['stcg', 'ltcg', 'stcl', 'ltcl'] as const)(
    'rejects a negative %s amount as unsupported',
    (field) => {
      const input: FifoRealization['realized'] = {
        stcg: 0n,
        ltcg: 0n,
        stcl: 0n,
        ltcl: 0n,
      };
      input[field] = -1n;

      const outcome = applyLossSetoff(input);

      expect(outcome.status).toBe('UNSUPPORTED');
      expect(outcome.reason).toBeDefined();
      expect(outcome.auditSteps).toEqual([]);
    },
  );
});
