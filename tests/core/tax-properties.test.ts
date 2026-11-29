import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { divRoundHalfEven } from '../../src/core/math/round';
import { applyBps } from '../../src/core/math/rate';
import { STATUTORY_PARAMETERS } from '../../src/core/params';
import { computeTax } from '../../src/core/tax/compute';
import { slabTaxNew } from '../../src/core/tax/slabs';
import type { Paise, TaxBreakdown, TaxInput } from '../../src/core/types';

const propertyOptions = { numRuns: 5_000, seed: 23023 };
const incomeMagnitude = 2n ** 80n;
const standardDeductionPaise = STATUTORY_PARAMETERS['SPR-05'].value.newRegimePaise;
const rebateLimitPaise = STATUTORY_PARAMETERS['SPR-04'].value.totalIncomeLimitPaise;

function taxInput(normalTaxablePaise: Paise, stcgEquity: Paise = 0n, ltcgEquityGross: Paise = 0n): TaxInput {
  return {
    regime: 'NEW',
    ageBand: 'BELOW_60',
    grossSalary: normalTaxablePaise + standardDeductionPaise,
    basicDa: 0n,
    hraReceived: 0n,
    rentPaid: 0n,
    metro: false,
    employerNps: 0n,
    otherNormalIncome: 0n,
    stcgEquity,
    ltcgEquityGross,
    sec123: 0n,
    sec126: 0n,
    homeLoanInterest: 0n,
    surchargeEnabled: false,
    roundingMode: 'NONE',
  };
}

function taxBreakdown(normalTaxablePaise: Paise): TaxBreakdown {
  const outcome = computeTax(taxInput(normalTaxablePaise));
  if (outcome.status !== 'OK' || outcome.result === undefined) {
    throw new Error('Expected the NEW tax calculation to succeed.');
  }
  return outcome.result;
}

function reliefEndIncomePaise(): Paise {
  let belowEndPaise: Paise = rebateLimitPaise;
  let atOrAboveEndPaise: Paise = rebateLimitPaise * 2n;

  // R-103: Find the first income where slab tax no longer exceeds the excess income.
  while (atOrAboveEndPaise - belowEndPaise > 1n) {
    const middlePaise =
      belowEndPaise + divRoundHalfEven(atOrAboveEndPaise - belowEndPaise, 2n);
    if (slabTaxNew(middlePaise) <= middlePaise - rebateLimitPaise) {
      atOrAboveEndPaise = middlePaise;
    } else {
      belowEndPaise = middlePaise;
    }
  }

  return atOrAboveEndPaise;
}

describe('new-regime tax properties', () => {
  it('keeps slab tax monotone for 5,000 seeded income pairs', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: incomeMagnitude }),
        fc.bigInt({ min: 0n, max: incomeMagnitude }),
        (firstPaise, secondPaise) => {
          const lowerPaise = firstPaise < secondPaise ? firstPaise : secondPaise;
          const upperPaise = firstPaise < secondPaise ? secondPaise : firstPaise;
          return slabTaxNew(lowerPaise) <= slabTaxNew(upperPaise);
        },
      ),
      propertyOptions,
    );
  });

  it('keeps tax continuous around the marginal-relief endpoint for 5,000 seeded cases', () => {
    const reliefEndPaise = reliefEndIncomePaise();
    const beforeEndpoint = taxBreakdown(reliefEndPaise - 1n);
    const atEndpoint = taxBreakdown(reliefEndPaise);

    expect(beforeEndpoint.marginalRelief).toBeGreaterThan(0n);
    expect(atEndpoint.marginalRelief).toBe(0n);

    fc.assert(
      fc.property(fc.bigInt({ min: -10_000n, max: 10_000n }), (offsetPaise) => {
        const lowerIncomePaise = reliefEndPaise + offsetPaise;
        const beforePaise = taxBreakdown(lowerIncomePaise).totalTax;
        const afterPaise = taxBreakdown(lowerIncomePaise + 1n).totalTax;
        const increasePaise = afterPaise - beforePaise;

        // R-101/R-103: A one-paise income step can raise slab tax and rounded cess by at most one each.
        return increasePaise >= 0n && increasePaise <= 2n;
      }),
      propertyOptions,
    );
  });

  it('preserves cess and total-tax identities for 5,000 seeded income and gain sets', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: incomeMagnitude }),
        fc.bigInt({ min: 0n, max: incomeMagnitude }),
        fc.bigInt({ min: 0n, max: incomeMagnitude }),
        (normalTaxablePaise, stcgEquity, ltcgEquityGross) => {
          const outcome = computeTax(taxInput(normalTaxablePaise, stcgEquity, ltcgEquityGross));
          if (outcome.status !== 'OK' || outcome.result === undefined) return false;

          const breakdown = outcome.result;
          const taxBeforeSurchargePaise = breakdown.slabTaxAfter + breakdown.specialTax;
          const expectedCessPaise = applyBps(
            taxBeforeSurchargePaise + breakdown.surcharge,
            STATUTORY_PARAMETERS['SPR-13'].value.rateBps,
          );
          // R-101: Cess is applied after relief and surcharge, then added to total tax.
          return (
            breakdown.cess === expectedCessPaise &&
            breakdown.totalTax === taxBeforeSurchargePaise + breakdown.surcharge + breakdown.cess
          );
        },
      ),
      propertyOptions,
    );
  });
});
