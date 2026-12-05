export type Paise = bigint;
export type Bps = bigint;
export type Ppm = bigint;
export type IsoDate = string;

export type Status = 'OK' | 'ABSTAIN' | 'UNSUPPORTED';
export type Regime = 'NEW' | 'OLD' | 'COMPARE';
export type AgeBand = 'BELOW_60' | 'SENIOR' | 'SUPER_SENIOR';

export interface AuditStep {
  stepId: string;
  ruleId: string;
  statuteRef: string | null;
  description: string;
  inputs: Record<string, string>;
  formula: string;
  result: string;
  verified: boolean;
}

export interface Result<T> {
  status: Status;
  reason?: string;
  result?: T;
  auditSteps: AuditStep[];
}

export interface TaxInput {
  regime: Regime;
  ageBand: AgeBand;
  grossSalary: Paise;
  basicDa: Paise;
  hraReceived: Paise;
  rentPaid: Paise;
  metro: boolean;
  employerNps: Paise;
  otherNormalIncome: Paise;
  stcgEquity: Paise;
  ltcgEquityGross: Paise;
  sec123: Paise;
  sec126: Paise;
  homeLoanInterest: Paise;
  surchargeEnabled: boolean;
  roundingMode: 'NONE' | 'STATUTORY_10';
}

export interface TaxBreakdown {
  regime: 'NEW' | 'OLD';
  normalTaxable: Paise;
  totalIncome: Paise;
  slabTax: Paise;
  rebate: Paise;
  marginalRelief: Paise;
  slabTaxAfter: Paise;
  specialTax: Paise;
  surcharge: Paise;
  cess: Paise;
  totalTax: Paise;
  effectiveRateBps: Bps;
}

export interface TaxComparison {
  new: TaxBreakdown;
  old: TaxBreakdown;
  recommended: 'NEW' | 'OLD';
  savings: Paise;
  /** Component amounts are OLD minus NEW and may be negative. */
  componentDifferences: {
    normalTaxable: Paise;
    totalIncome: Paise;
    slabTax: Paise;
    rebate: Paise;
    marginalRelief: Paise;
    slabTaxAfter: Paise;
    specialTax: Paise;
    surcharge: Paise;
    cess: Paise;
    totalTax: Paise;
    effectiveRateBps: Bps;
  };
  /** Smallest additional aggregate OLD deduction that makes OLD tax strictly lower, or null. */
  breakEvenDeductionPaise: Paise | null;
}

export interface SalarySweepPoint {
  grossSalary: Paise;
  totalTax: Paise;
}

export interface Lot {
  lotId: string;
  instrumentId: string;
  quantity: bigint;
  buyDate: IsoDate;
  costPerUnit: Paise;
}

export interface FifoInput {
  lots: Lot[];
  prices: Record<string, Paise>;
  sellUnitsByInstrument: Record<string, bigint>;
  sellDate: IsoDate;
}

export interface FifoRealizedLot {
  lotId: string;
  instrumentId: string;
  units: bigint;
  gain: Paise;
  term: 'ST' | 'LT';
}

export interface FifoRealization {
  consumedLots: FifoRealizedLot[];
  remainingLots: Lot[];
  realized: { stcg: Paise; ltcg: Paise; stcl: Paise; ltcl: Paise };
}

export interface LossSetoffResult {
  netStcg: Paise;
  netLtcg: Paise;
  stclUsedAgainstStcg: Paise;
  stclUsedAgainstLtcg: Paise;
  ltclUsedAgainstLtcg: Paise;
  carryForwardStcl: Paise;
  carryForwardLtcl: Paise;
}

export interface FrictionModel {
  label: string;
  source: string;
  asOfDate: IsoDate;
  illustrative: boolean;
  sttBuy: Ppm;
  sttSell: Ppm;
  exchangeBoth: Ppm;
  stampBuy: Ppm;
  gstOnExchange: Bps;
  flatPerOrder: Paise;
}

export interface RoundTripFrictionInput {
  units: bigint;
  pricePerUnitPaise: Paise;
  model: FrictionModel;
}

export interface RoundTripFrictionResult {
  sellValuePaise: Paise;
  rebuyValuePaise: Paise;
  sellCharges: {
    sttPaise: Paise;
    exchangePaise: Paise;
    gstOnExchangePaise: Paise;
    flatOrderPaise: Paise;
    totalPaise: Paise;
  };
  rebuyCharges: {
    sttPaise: Paise;
    exchangePaise: Paise;
    gstOnExchangePaise: Paise;
    stampDutyPaise: Paise;
    flatOrderPaise: Paise;
    totalPaise: Paise;
  };
  totalPaise: Paise;
}

export interface HarvestInput {
  lots: Lot[];
  prices: Record<string, Paise>;
  sellDate: IsoDate;
  realized: { stcg: Paise; ltcg: Paise; stcl: Paise; ltcl: Paise };
  tax: TaxInput;
  friction: FrictionModel;
}

export interface HarvestPlan {
  sells: Array<{ instrumentId: string; units: bigint }>;
  perLot: Array<{
    lotId: string;
    unitsSold: bigint;
    gain: Paise;
    term: 'ST' | 'LT';
  }>;
  taxBefore: Paise;
  taxAfter: Paise;
  friction: Paise;
  netBenefit: Paise;
  carryForward: { stcl: Paise; ltcl: Paise };
  warnings: string[];
}

export interface Loan {
  loanId: string;
  principal: Paise;
  annualRate: Bps;
  startDate: IsoDate;
  emiDay: bigint;
  tenureMonths: bigint;
  rateChanges: LoanRateChange[];
  emi?: Paise;
}

export interface LoanRateChange {
  from: IsoDate;
  annualRate: Bps;
}

export interface LoanInterestInput {
  openingBalance: Paise;
  fromDate: IsoDate;
  toDate: IsoDate;
  annualRate: Bps;
  rateChanges: LoanRateChange[];
}

export interface LoanInterestSegment {
  from: IsoDate;
  to: IsoDate;
  annualRate: Bps;
  days: bigint;
  interest: Paise;
}

export interface LoanInterestResult {
  segments: LoanInterestSegment[];
  totalInterest: Paise;
}

export interface LoanPrepayment {
  date: IsoDate;
  amount: Paise;
}

export interface LoanSchedule {
  rows: Array<{
    date: IsoDate;
    opening: Paise;
    interest: Paise;
    principal: Paise; // R-302: total principal reduction, including prepay.
    prepay: Paise;
    closing: Paise;
  }>;
  totalInterest: Paise;
  payoffDate: IsoDate;
}

export interface ScenarioComparison {
  horizon: IsoDate;
  tenureReduction: {
    totalInterest: Paise;
    payoffDate: IsoDate;
    netPosition: Paise;
  };
  emiReduction: { totalInterest: Paise; newEmi: Paise; netPosition: Paise };
  indexDeployment: { gross: Paise; taxOnExit: Paise; netPosition: Paise };
  winner: 'TENURE' | 'EMI' | 'INDEX';
}

export type DebtStrategy = 'AVALANCHE' | 'SNOWBALL';

export interface LoanFees {
  loanId: string;
  processingFee: Paise;
  prepaymentPenaltyBps: Bps;
}

export interface ScenarioAssumptions {
  horizonMonths: bigint;
  annualReturnBps: Bps;
  tax: TaxInput;
  lumpSum?: Paise;
  fees?: LoanFees[];
  employerNpsOption?: Paise;
}

export interface DebtPortfolioInput {
  mode: 'TENURE' | 'EMI' | 'INDEX';
  surplus: Paise;
  horizonMonths: bigint;
  annualReturnBps: Bps;
  lumpSum?: Paise;
  fees?: LoanFees[];
  strategy?: DebtStrategy;
  rollFreedEmis?: boolean;
}

export interface DebtPortfolio {
  horizon: IsoDate;
  gross: Paise;
  invested: Paise;
  outstanding: Paise;
  totalInterest: Paise;
  totalFees: Paise;
  payoffDate: IsoDate;
  newEmi: Paise;
  schedules: Array<{ loanId: string; schedule: LoanSchedule }>;
  allocations: Array<{ date: IsoDate; loanId: string; principal: Paise; penalty: Paise }>;
}

export interface MultiLoanComparison {
  strategy: DebtStrategy;
  totalInterest: Paise;
  payoffDate: IsoDate;
  unusedCash: Paise;
  schedules: DebtPortfolio['schedules'];
  allocations: DebtPortfolio['allocations'];
}
