import { describe, expect, it } from 'vitest';
import {
  STATUTORY_PARAMETERS,
  type RegisterId,
  type RegisterStatus,
} from '../../src/core/params';

const registerIds: RegisterId[] = [
  'SPR-01',
  'SPR-02',
  'SPR-03',
  'SPR-04',
  'SPR-05',
  'SPR-06',
  'SPR-07',
  'SPR-08',
  'SPR-09',
  'SPR-10',
  'SPR-11',
  'SPR-12',
  'SPR-13',
];

const expectedStatuses: Record<RegisterId, RegisterStatus> = {
  'SPR-01': 'VERIFIED-2',
  'SPR-02': 'VERIFIED-2 (section level only)',
  'SPR-03': 'UNVERIFIED',
  'SPR-04': 'VERIFIED-2',
  'SPR-05': 'VERIFIED-2',
  'SPR-06': 'VERIFIED-2',
  'SPR-07': 'Rates known; 2025-Act section number UNVERIFIED',
  'SPR-08': 'VERIFIED-2',
  'SPR-09': 'UNVERIFIED',
  'SPR-10': 'UNVERIFIED; excluded from all vectors',
  'SPR-11': 'UNVERIFIED and changes with Budgets',
  'SPR-12': 'VERIFIED-2',
  'SPR-13': 'VERIFIED-PRIMARY',
};

describe('statutory parameter register', () => {
  it('contains every SPR row with the status recorded in the SRS', () => {
    expect(Object.keys(STATUTORY_PARAMETERS).sort()).toEqual([...registerIds].sort());

    for (const id of registerIds) {
      expect(STATUTORY_PARAMETERS[id].id).toBe(id);
      expect(STATUTORY_PARAMETERS[id].status).toBe(expectedStatuses[id]);
      expect(STATUTORY_PARAMETERS[id].verified).toBe(
        expectedStatuses[id] === 'VERIFIED-2' ||
          expectedStatuses[id] === 'VERIFIED-2 (section level only)' ||
          expectedStatuses[id] === 'VERIFIED-PRIMARY',
      );
    }
  });

  it('stores paise, basis-point rates, thresholds, and section-level references as data', () => {
    expect(STATUTORY_PARAMETERS['SPR-01'].value).toEqual([
      { upperLimitPaise: 40_000_000n, rateBps: 0n },
      { upperLimitPaise: 80_000_000n, rateBps: 500n },
      { upperLimitPaise: 120_000_000n, rateBps: 1_000n },
      { upperLimitPaise: 160_000_000n, rateBps: 1_500n },
      { upperLimitPaise: 200_000_000n, rateBps: 2_000n },
      { upperLimitPaise: 240_000_000n, rateBps: 2_500n },
      { upperLimitPaise: null, rateBps: 3_000n },
    ]);
    expect(STATUTORY_PARAMETERS['SPR-02'].value).toEqual({
      newRegimeSlabs: 's.202',
      rebate: 's.156',
      equityStcg: 's.196',
      otherLtcg: 's.197',
      equityLtcg: 's.198',
      section123: 's.123',
      section126: 's.126',
      homeLoanInterest: 's.22',
    });
    expect(STATUTORY_PARAMETERS['SPR-04'].value).toEqual({
      maximumRebatePaise: 6_000_000n,
      totalIncomeLimitPaise: 120_000_000n,
      specialRateIncomeIncluded: true,
      specialRateTaxProtected: true,
    });
    expect(STATUTORY_PARAMETERS['SPR-05'].value).toEqual({
      newRegimePaise: 7_500_000n,
      oldRegimePaise: 5_000_000n,
    });
    expect(STATUTORY_PARAMETERS['SPR-06'].value).toEqual({
      equityStcgRateBps: 2_000n,
      equityLtcgRateBps: 1_250n,
      equityLtcgExemptionPaise: 12_500_000n,
      longTermHoldingMonths: 12n,
      longTermRequiresStrictlyMore: true,
    });
    expect(STATUTORY_PARAMETERS['SPR-07'].value).toEqual({
      newRegimeEmployerNpsCapBps: 1_400n,
      oldRegimePrivateEmployerNpsCapBps: 1_000n,
      actSection: null,
    });
    expect(STATUTORY_PARAMETERS['SPR-08'].value).toEqual({
      slabsByAgeBand: {
        BELOW_60: [
          { upperLimitPaise: 25_000_000n, rateBps: 0n },
          { upperLimitPaise: 50_000_000n, rateBps: 500n },
          { upperLimitPaise: 100_000_000n, rateBps: 2_000n },
          { upperLimitPaise: null, rateBps: 3_000n },
        ],
        SENIOR: [
          { upperLimitPaise: 30_000_000n, rateBps: 0n },
          { upperLimitPaise: 50_000_000n, rateBps: 500n },
          { upperLimitPaise: 100_000_000n, rateBps: 2_000n },
          { upperLimitPaise: null, rateBps: 3_000n },
        ],
        SUPER_SENIOR: [
          { upperLimitPaise: 50_000_000n, rateBps: 0n },
          { upperLimitPaise: 100_000_000n, rateBps: 2_000n },
          { upperLimitPaise: null, rateBps: 3_000n },
        ],
      },
      rebatePaise: 1_250_000n,
      rebateIncomeLimitPaise: 50_000_000n,
    });
    expect(STATUTORY_PARAMETERS['SPR-09'].value).toEqual({
      surchargeBands: [
        { thresholdPaise: 500_000_000n, rateBps: 1_000n },
        { thresholdPaise: 1_000_000_000n, rateBps: 1_500n },
        { thresholdPaise: 2_000_000_000n, rateBps: 2_500n },
      ],
      newRegimeMaximumRateBps: 2_500n,
      specialRateMaximumRateBps: 1_500n,
      marginalReliefApplies: true,
    });
    expect(STATUTORY_PARAMETERS['SPR-10'].value).toEqual({
      roundingUnitPaise: 1_000n,
      defaultMode: 'NONE',
    });
    expect(STATUTORY_PARAMETERS['SPR-11'].value).toEqual({
      source: 'user-supplied table',
      presetLabel: 'ILLUSTRATIVE',
      rates: null,
    });
    expect(STATUTORY_PARAMETERS['SPR-12'].value).toEqual({
      section123CapPaise: 15_000_000n,
      homeLoanInterestCapPaise: 20_000_000n,
      rentLessBasicDaRateBps: 1_000n,
      metroBasicDaCapBps: 5_000n,
      nonMetroBasicDaCapBps: 4_000n,
    });
    expect(STATUTORY_PARAMETERS['SPR-13'].value).toEqual({ rateBps: 400n });
  });

  it('keeps unverified subsection citations out of the register data', () => {
    const subsectionEntry = JSON.stringify(STATUTORY_PARAMETERS['SPR-03']);
    expect(subsectionEntry).not.toMatch(/\d+\(\d+\)/);
  });
});
