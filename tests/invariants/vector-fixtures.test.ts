import { describe, expect, it } from 'vitest';
import {
  loadVectorFixtures,
  parseVectorFixture,
  VECTOR_IDS,
  type HarvestVector,
  type TaxVector,
} from '../../src/tests-support/vector-loader';

describe('mandatory SRS vector fixtures', () => {
  it('loads exactly TV-01 through TV-15 with validated family schemas', () => {
    const fixtures = loadVectorFixtures();

    expect(fixtures.map((fixture) => fixture.id)).toEqual([...VECTOR_IDS]);
    expect(fixtures.filter((fixture) => fixture.kind === 'tax')).toHaveLength(13);
    expect(fixtures.filter((fixture) => fixture.kind === 'harvest')).toHaveLength(1);
    expect(fixtures.filter((fixture) => fixture.kind === 'debt-interest')).toHaveLength(1);
  });

  it('preserves all 13 tax inputs, intermediates, and totals from the SRS', () => {
    const taxVectors = loadVectorFixtures().filter(
      (fixture): fixture is TaxVector => fixture.kind === 'tax',
    );

    expect(
      taxVectors.map((fixture) => ({
        id: fixture.id,
        input: {
          regime: fixture.input.regime,
          grossSalaryPaise: fixture.input.grossSalaryPaise,
          basicDaPaise: fixture.input.basicDaPaise,
          employerNpsPaise: fixture.input.employerNpsPaise,
          stcgEquityPaise: fixture.input.stcgEquityPaise,
          ltcgEquityGrossPaise: fixture.input.ltcgEquityGrossPaise,
          surchargeEnabled: fixture.input.surchargeEnabled,
        },
        expected: {
          totalTaxPaise: fixture.expected.totalTaxPaise,
          intermediates: fixture.expected.intermediates,
        },
      })),
    ).toEqual([
      {
        id: 'TV-01',
        input: {
          regime: 'NEW', grossSalaryPaise: '47500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '0',
          intermediates: { normalTaxablePaise: '40000000', slabTaxPaise: '0' },
        },
      },
      {
        id: 'TV-02',
        input: {
          regime: 'NEW', grossSalaryPaise: '127500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '0',
          intermediates: { normalTaxablePaise: '120000000', slabTaxPaise: '6000000', rebatePaise: '6000000' },
        },
      },
      {
        id: 'TV-03',
        input: {
          regime: 'NEW', grossSalaryPaise: '127510000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '10400',
          intermediates: {
            normalTaxablePaise: '120010000', slabTaxPaise: '6001500', excessPaise: '10000',
            slabTaxAfterPaise: '10000', cessPaise: '400',
          },
        },
      },
      {
        id: 'TV-04',
        input: {
          regime: 'NEW', grossSalaryPaise: '134558800', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '7341152',
          intermediates: {
            normalTaxablePaise: '127058800', slabTaxPaise: '7058820', excessPaise: '7058800',
            slabTaxAfterPaise: '7058800', marginalReliefPaise: '20', cessPaise: '282352',
          },
        },
      },
      {
        id: 'TV-05',
        input: {
          regime: 'NEW', grossSalaryPaise: '134558900', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '7341188',
          intermediates: {
            normalTaxablePaise: '127058900', slabTaxPaise: '7058835', marginalReliefPaise: '0',
            cessPaise: '282353',
          },
        },
      },
      {
        id: 'TV-06',
        input: {
          regime: 'NEW', grossSalaryPaise: '247500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '31200000',
          intermediates: { normalTaxablePaise: '240000000', slabTaxPaise: '30000000', cessPaise: '1200000' },
        },
      },
      {
        id: 'TV-07',
        input: {
          regime: 'OLD', grossSalaryPaise: '100000000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '10660000',
          intermediates: { normalTaxablePaise: '95000000', slabTaxPaise: '10250000', cessPaise: '410000' },
        },
      },
      {
        id: 'TV-08',
        input: {
          regime: 'NEW', grossSalaryPaise: '200000000', basicDaPaise: '100000000', employerNpsPaise: '16000000',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '16328000',
          intermediates: {
            employerNpsCapPaise: '14000000', normalTaxablePaise: '178500000',
            slabTaxPaise: '15700000', cessPaise: '628000',
          },
        },
      },
      {
        id: 'TV-09',
        input: {
          regime: 'NEW', grossSalaryPaise: '517500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '0', surchargeEnabled: true,
        },
        expected: {
          totalTaxPaise: '122720000',
          intermediates: {
            normalTaxablePaise: '510000000', slabTaxPaise: '111000000', unrelievedSurchargePaise: '11100000',
            surchargeCapPaise: '118000000', surchargePaise: '7000000', cessPaise: '4720000',
          },
        },
      },
      {
        id: 'TV-10',
        input: {
          regime: 'NEW', grossSalaryPaise: '127500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '20000000', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '7215000',
          intermediates: {
            normalTaxablePaise: '120000000', totalIncomePaise: '140000000', slabTaxPaise: '6000000',
            specialTaxPaise: '937500', cessPaise: '277500',
          },
        },
      },
      {
        id: 'TV-11',
        input: {
          regime: 'NEW', grossSalaryPaise: '127500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '1000000', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '1040000',
          intermediates: {
            totalIncomePaise: '121000000', specialTaxPaise: '200000',
            slabTaxAfterPaise: '800000', cessPaise: '40000',
          },
        },
      },
      {
        id: 'TV-12',
        input: {
          regime: 'NEW', grossSalaryPaise: '127500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '5000000', ltcgEquityGrossPaise: '0', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '5200000',
          intermediates: {
            totalIncomePaise: '125000000', specialTaxPaise: '1000000',
            slabTaxAfterPaise: '4000000', cessPaise: '200000',
          },
        },
      },
      {
        id: 'TV-13',
        input: {
          regime: 'NEW', grossSalaryPaise: '127500000', basicDaPaise: '0', employerNpsPaise: '0',
          stcgEquityPaise: '0', ltcgEquityGrossPaise: '12500000', surchargeEnabled: false,
        },
        expected: {
          totalTaxPaise: '6240000',
          intermediates: {
            totalIncomePaise: '132500000', specialTaxPaise: '0', slabTaxPaise: '6000000',
            rebatePaise: '0', cessPaise: '240000',
          },
        },
      },
    ]);
  });

  it('preserves FIFO lot outcomes and ACT/365 interest from the SRS', () => {
    const fixtures = loadVectorFixtures();
    const harvest = fixtures.find((fixture): fixture is HarvestVector => fixture.kind === 'harvest');
    const debt = fixtures.find((fixture) => fixture.kind === 'debt-interest');

    expect(harvest).toBeDefined();
    expect(harvest?.input).toEqual({
      lots: [
        {
          lotId: 'A', instrumentId: 'INDEX', quantity: '100', buyDate: '2025-01-10',
          costPerUnitPaise: '10000',
        },
        {
          lotId: 'B', instrumentId: 'INDEX', quantity: '100', buyDate: '2025-08-01',
          costPerUnitPaise: '15000',
        },
        {
          lotId: 'C', instrumentId: 'INDEX', quantity: '50', buyDate: '2026-06-10',
          costPerUnitPaise: '20000',
        },
      ],
      prices: { INDEX: '18000' },
      sellDate: '2027-03-20',
      sellUnits: '220',
      frictionPaise: '0',
    });
    expect(harvest?.expected).toEqual({
      consumedLots: [
        { lotId: 'A', units: '100', term: 'LT' },
        { lotId: 'B', units: '100', term: 'LT' },
        { lotId: 'C', units: '20', term: 'ST' },
      ],
      ltcgGrossPaise: '1100000',
      stclPaise: '40000',
      netLtcgPaise: '1060000',
      remainingLots: [{ lotId: 'C', quantity: '30' }],
      totalTaxPaise: '0',
    });
    expect(debt?.input).toEqual({
      principalPaise: '100000000',
      annualRateBps: '900',
      days: '31',
    });
    expect(debt?.expected).toEqual({ interestPaise: '764384' });
  });

  it('rejects non-integer money strings, malformed dates, and extra schema keys', () => {
    const fixtures = loadVectorFixtures();
    const tax = fixtures.find((fixture): fixture is TaxVector => fixture.kind === 'tax');
    const harvest = fixtures.find((fixture): fixture is HarvestVector => fixture.kind === 'harvest');
    if (tax === undefined || harvest === undefined) throw new Error('Required vectors are missing');

    const invalidMoney = structuredClone(tax);
    invalidMoney.input.grossSalaryPaise = '47500000.5';
    expect(() => parseVectorFixture(invalidMoney)).toThrow('integer encoded as a string');

    const invalidDate = structuredClone(harvest);
    invalidDate.input.sellDate = '2027-02-30';
    expect(() => parseVectorFixture(invalidDate)).toThrow();

    expect(() => parseVectorFixture({ ...tax, extra: true })).toThrow('exactly');
  });
});
