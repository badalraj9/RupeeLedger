import type { AgeBand, Bps, Paise } from '../types';

export type RegisterId =
  | 'SPR-01'
  | 'SPR-02'
  | 'SPR-03'
  | 'SPR-04'
  | 'SPR-05'
  | 'SPR-06'
  | 'SPR-07'
  | 'SPR-08'
  | 'SPR-09'
  | 'SPR-10'
  | 'SPR-11'
  | 'SPR-12'
  | 'SPR-13';

export type RegisterStatus =
  | 'VERIFIED-2'
  | 'VERIFIED-2 (section level only)'
  | 'UNVERIFIED'
  | 'Rates known; 2025-Act section number UNVERIFIED'
  | 'UNVERIFIED; excluded from all vectors'
  | 'UNVERIFIED and changes with Budgets'
  | 'VERIFIED-PRIMARY';

export interface RegisterEntry<Id extends RegisterId, Value> {
  readonly id: Id;
  readonly status: RegisterStatus;
  readonly verified: boolean;
  readonly value: Value;
}

export interface SlabBand {
  readonly upperLimitPaise: Paise | null;
  readonly rateBps: Bps;
}

type StatutoryRegister = {
  readonly 'SPR-01': RegisterEntry<'SPR-01', readonly SlabBand[]>;
  readonly 'SPR-02': RegisterEntry<
    'SPR-02',
    {
      readonly newRegimeSlabs: string;
      readonly rebate: string;
      readonly equityStcg: string;
      readonly otherLtcg: string;
      readonly equityLtcg: string;
      readonly section123: string;
      readonly section126: string;
      readonly homeLoanInterest: string;
    }
  >;
  readonly 'SPR-03': RegisterEntry<'SPR-03', { readonly detail: string }>;
  readonly 'SPR-04': RegisterEntry<
    'SPR-04',
    {
      readonly maximumRebatePaise: Paise;
      readonly totalIncomeLimitPaise: Paise;
      readonly specialRateIncomeIncluded: boolean;
      readonly specialRateTaxProtected: boolean;
    }
  >;
  readonly 'SPR-05': RegisterEntry<
    'SPR-05',
    { readonly newRegimePaise: Paise; readonly oldRegimePaise: Paise }
  >;
  readonly 'SPR-06': RegisterEntry<
    'SPR-06',
    {
      readonly equityStcgRateBps: Bps;
      readonly equityLtcgRateBps: Bps;
      readonly equityLtcgExemptionPaise: Paise;
      readonly longTermHoldingMonths: bigint;
      readonly longTermRequiresStrictlyMore: boolean;
    }
  >;
  readonly 'SPR-07': RegisterEntry<
    'SPR-07',
    {
      readonly newRegimeEmployerNpsCapBps: Bps;
      readonly oldRegimePrivateEmployerNpsCapBps: Bps;
      readonly actSection: null;
    }
  >;
  readonly 'SPR-08': RegisterEntry<
    'SPR-08',
    {
      readonly slabsByAgeBand: Readonly<Record<AgeBand, readonly SlabBand[]>>;
      readonly rebatePaise: Paise;
      readonly rebateIncomeLimitPaise: Paise;
    }
  >;
  readonly 'SPR-09': RegisterEntry<
    'SPR-09',
    {
      readonly surchargeBands: readonly {
        readonly thresholdPaise: Paise;
        readonly rateBps: Bps;
      }[];
      readonly newRegimeMaximumRateBps: Bps;
      readonly specialRateMaximumRateBps: Bps;
      readonly marginalReliefApplies: boolean;
    }
  >;
  readonly 'SPR-10': RegisterEntry<
    'SPR-10',
    { readonly roundingUnitPaise: Paise; readonly defaultMode: 'NONE' }
  >;
  readonly 'SPR-11': RegisterEntry<
    'SPR-11',
    {
      readonly source: 'user-supplied table';
      readonly presetLabel: 'ILLUSTRATIVE';
      readonly rates: null;
    }
  >;
  readonly 'SPR-12': RegisterEntry<
    'SPR-12',
    {
      readonly section123CapPaise: Paise;
      readonly homeLoanInterestCapPaise: Paise;
      readonly rentLessBasicDaRateBps: Bps;
      readonly metroBasicDaCapBps: Bps;
      readonly nonMetroBasicDaCapBps: Bps;
    }
  >;
  readonly 'SPR-13': RegisterEntry<'SPR-13', { readonly rateBps: Bps }>;
};

export const STATUTORY_PARAMETERS = {
  'SPR-01': {
    id: 'SPR-01',
    status: 'VERIFIED-2',
    verified: true,
    value: [
      { upperLimitPaise: 40_000_000n, rateBps: 0n },
      { upperLimitPaise: 80_000_000n, rateBps: 500n },
      { upperLimitPaise: 120_000_000n, rateBps: 1_000n },
      { upperLimitPaise: 160_000_000n, rateBps: 1_500n },
      { upperLimitPaise: 200_000_000n, rateBps: 2_000n },
      { upperLimitPaise: 240_000_000n, rateBps: 2_500n },
      { upperLimitPaise: null, rateBps: 3_000n },
    ],
  },
  'SPR-02': {
    id: 'SPR-02',
    status: 'VERIFIED-2 (section level only)',
    verified: true,
    value: {
      newRegimeSlabs: 's.202',
      rebate: 's.156',
      equityStcg: 's.196',
      otherLtcg: 's.197',
      equityLtcg: 's.198',
      section123: 's.123',
      section126: 's.126',
      homeLoanInterest: 's.22',
    },
  },
  'SPR-03': {
    id: 'SPR-03',
    status: 'UNVERIFIED',
    verified: false,
    value: { detail: 'Sub-section citations are intentionally not exposed.' },
  },
  'SPR-04': {
    id: 'SPR-04',
    status: 'VERIFIED-2',
    verified: true,
    value: {
      maximumRebatePaise: 6_000_000n,
      totalIncomeLimitPaise: 120_000_000n,
      specialRateIncomeIncluded: true,
      specialRateTaxProtected: true,
    },
  },
  'SPR-05': {
    id: 'SPR-05',
    status: 'VERIFIED-2',
    verified: true,
    value: { newRegimePaise: 7_500_000n, oldRegimePaise: 5_000_000n },
  },
  'SPR-06': {
    id: 'SPR-06',
    status: 'VERIFIED-2',
    verified: true,
    value: {
      equityStcgRateBps: 2_000n,
      equityLtcgRateBps: 1_250n,
      equityLtcgExemptionPaise: 12_500_000n,
      longTermHoldingMonths: 12n,
      longTermRequiresStrictlyMore: true,
    },
  },
  'SPR-07': {
    id: 'SPR-07',
    status: 'Rates known; 2025-Act section number UNVERIFIED',
    verified: false,
    value: {
      newRegimeEmployerNpsCapBps: 1_400n,
      oldRegimePrivateEmployerNpsCapBps: 1_000n,
      actSection: null,
    },
  },
  'SPR-08': {
    id: 'SPR-08',
    status: 'VERIFIED-2',
    verified: true,
    value: {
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
    },
  },
  'SPR-09': {
    id: 'SPR-09',
    status: 'UNVERIFIED',
    verified: false,
    value: {
      surchargeBands: [
        { thresholdPaise: 500_000_000n, rateBps: 1_000n },
        { thresholdPaise: 1_000_000_000n, rateBps: 1_500n },
        { thresholdPaise: 2_000_000_000n, rateBps: 2_500n },
      ],
      newRegimeMaximumRateBps: 2_500n,
      specialRateMaximumRateBps: 1_500n,
      marginalReliefApplies: true,
    },
  },
  'SPR-10': {
    id: 'SPR-10',
    status: 'UNVERIFIED; excluded from all vectors',
    verified: false,
    value: { roundingUnitPaise: 1_000n, defaultMode: 'NONE' },
  },
  'SPR-11': {
    id: 'SPR-11',
    status: 'UNVERIFIED and changes with Budgets',
    verified: false,
    value: { source: 'user-supplied table', presetLabel: 'ILLUSTRATIVE', rates: null },
  },
  'SPR-12': {
    id: 'SPR-12',
    status: 'VERIFIED-2',
    verified: true,
    value: {
      section123CapPaise: 15_000_000n,
      homeLoanInterestCapPaise: 20_000_000n,
      rentLessBasicDaRateBps: 1_000n,
      metroBasicDaCapBps: 5_000n,
      nonMetroBasicDaCapBps: 4_000n,
    },
  },
  'SPR-13': {
    id: 'SPR-13',
    status: 'VERIFIED-PRIMARY',
    verified: true,
    value: { rateBps: 400n },
  },
} as const satisfies StatutoryRegister;
