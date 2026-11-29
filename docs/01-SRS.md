# RUPEE-LEDGER: Software Requirements Specification

Version 1.0 | Stage 1 (Understand) | Build window Nov 28 - Dec 28, 2026
Scope: Indian resident individual, Tax Year 2026-27 (1 Apr 2026 - 31 Mar 2027), Income-tax Act, 2025.

NOT TAX ADVICE. The app is an educational calculator. Every screen shows this disclaimer.

---

## 0. Statutory Parameters Register (SPR)

Every statutory number lives in `src/core/params/` as data, and every entry carries its register ID and status. The UI must never display a statute sub-section citation whose status is UNVERIFIED.

Status key: VERIFIED-2 = agreed by multiple independent secondary sources (Nov 2026 research), still to be cross-checked against incometaxindia.gov.in before ship; UNVERIFIED = not confirmed; treated as configuration, not fact.

| ID | Parameter | Value | Status |
|----|-----------|-------|--------|
| SPR-01 | New-regime slabs, TY 2026-27 (unchanged by Budget 2026) | 0-4L 0%; 4-8L 5%; 8-12L 10%; 12-16L 15%; 16-20L 20%; 20-24L 25%; above 24L 30% | VERIFIED-2 |
| SPR-02 | Section numbers, Act 2025 | New regime slabs s.202; rebate s.156 (old 87A); equity STCG s.196 (111A); other LTCG s.197 (112); equity LTCG s.198 (112A); 80C -> s.123; 80D -> s.126; home-loan interest -> s.22 | VERIFIED-2 (section level only) |
| SPR-03 | Sub-section citations such as 156(2)(a), 156(2)(b), 198(7), 19(1) Table 2 | as written in the project brief | UNVERIFIED |
| SPR-04 | New-regime rebate: up to Rs 60,000, available only if TOTAL income (including special-rate gains) is at most Rs 12,00,000; never reduces tax on special-rate income | see section 3.4 | VERIFIED-2 |
| SPR-05 | Standard deduction on salary | new Rs 75,000; old Rs 50,000 | VERIFIED-2 |
| SPR-06 | Listed equity STCG 20%; listed equity LTCG 12.5% above Rs 1,25,000 per year; long-term means held more than 12 months | see section 4 | VERIFIED-2 |
| SPR-07 | Employer NPS deduction: new regime up to 14% of Basic+DA; old regime up to 10% of Basic+DA (private employer) | | Rates known; 2025-Act section number UNVERIFIED |
| SPR-08 | Old-regime slabs by age; rebate Rs 12,500 if total income at most Rs 5,00,000 | see section 3.7 | VERIFIED-2 |
| SPR-09 | Surcharge: above 50L 10%; above 1Cr 15%; above 2Cr 25% (new regime cap); special-rate gains surcharge capped at 15%; marginal relief | see section 3.6 | UNVERIFIED |
| SPR-10 | Statutory rounding of income and tax payable (old ss.288A/288B) | nearest Rs 10 | UNVERIFIED; excluded from all vectors |
| SPR-11 | Transaction friction (STT, exchange charges, stamp duty, GST) | user-supplied table; shipped presets are labelled ILLUSTRATIVE | UNVERIFIED and changes with Budgets |
| SPR-12 | Old-regime caps: s.123 Rs 1,50,000; home-loan interest Rs 2,00,000; HRA formula | | VERIFIED-2 |
| SPR-13 | Health and Education Cess on income-tax and surcharge | 4% (400 bps) | VERIFIED-PRIMARY |

Register addendum (2026-11-29): `VERIFIED-PRIMARY` means the parameter was checked against an official primary source. SPR-13 is confirmed by the [Finance Act, 2026, section 3](https://egazette.gov.in/WriteReadData/2026/271439.pdf), which states a 4% cess on income-tax plus applicable surcharge for the 2026-27 tax year.

Brief corrections that the engine implements (important):
1. The Rs 12,00,000 rebate test applies to total income including capital gains, not only normal taxable income. Gains can remove the rebate on salary tax (vectors TV-10, TV-13).
2. Marginal relief reduces only the slab tax on normal income, never the tax on special-rate gains (TV-11, TV-12).
3. Long-term means more than 12 calendar months, not a flat 365 days.

## 1. Purpose, users, non-goals

Problem: salaried households hit statutory cliffs (rebate edge, gains destroying the rebate, regime choice, year-end loss harvesting, prepay-vs-invest) that generic calculators get wrong or hide.

Users: salaried resident individuals and retail investors; judges exploring presets.

Non-goals: no backend, accounts, external APIs, LLM calls, filing, TDS reconciliation, non-residents, business income, F&O, crypto, grandfathering of pre-2018 equity cost, set-off of gains against unexhausted basic exemption, AMT, Hindu Undivided Families.

## 2. Arithmetic and platform rules

| ID | Requirement |
|----|-------------|
| R-001 | In `src/core/`, money is `Paise = bigint` (1 INR = 100n). Rates are `Bps = bigint` (1% = 100n; 100% = 10000n). Friction rates use `Ppm = bigint` (1% = 10000n). The type `number` is forbidden in `src/core/`. |
| R-002 | All division goes through `divRoundHalfEven(n, d)` in `src/core/math/round.ts`. Negative operands are handled symmetrically; `d = 0n` throws `DivisionByZero`. Tests cover ties for positive and negative values. |
| R-003 | Rate application is `applyBps(amount, bps) = divRoundHalfEven(amount * bps, 10000n)`. Same for `applyPpm` with 1,000,000n. |
| R-004 | No `Date.now`, `new Date`, `Math.random`, DOM, React, `fetch`, or I/O in `src/core/`. Dates are ISO strings `YYYY-MM-DD` handled by `src/core/date/civil.ts` (days-from-civil algorithm, leap-year aware). Evaluation dates are explicit inputs. |
| R-005 | Every solver returns `{ result, auditSteps }`. Audit steps are produced in a stable order. |
| R-006 | Same input yields byte-identical output. Collections are sorted with explicit tie-breakers; no reliance on object key order. Serialization converts bigint to decimal strings. |
| R-007 | Statutory rounding (SPR-10) is an optional post-processing layer (`roundingMode: 'NONE' | 'STATUTORY_10'`). Default is `NONE`. |
| R-008 | Unsupported situations return an explicit status (`UNSUPPORTED`, `ABSTAIN`) with a reason, never a guessed number. |

## 3. Tax engine (new vs old regime)

### 3.1 Inputs (`TaxInput`)
`regime` ('NEW' | 'OLD' | 'COMPARE'), `ageBand`, `grossSalary`, `basicDa`, `hraReceived`, `rentPaid`, `metro`, `employerNps`, `otherNormalIncome`, `stcgEquity` (net of set-off), `ltcgEquityGross` (net of set-off, before the 1.25L exemption), old-regime deduction claims (`sec123`, `sec126`, `homeLoanInterest`), `taxYear` (fixed 2026-27 in v1), `roundingMode`.

### 3.2 Slab function
`slabTaxNew(x)` applies SPR-01 piecewise. Cumulative tax at slab tops: 4L = 0; 8L = 20,000; 12L = 60,000; 16L = 1,20,000; 20L = 2,00,000; 24L = 3,00,000; above 24L add 30%.

### 3.3 New-regime normal taxable income
1. `std = min(75,000, grossSalary)`.
2. `npsDed = min(employerNps, applyBps(basicDa, 1400n))`.
3. `normalTaxable = max(0, grossSalary + otherNormalIncome - std - npsDed)`.
4. `N = normalTaxable + stcgEquity + ltcgEquityGross` (total income for the rebate test).

### 3.4 Special-rate tax, rebate, marginal relief
1. `specialTax = applyBps(stcgEquity, 2000n) + applyBps(max(0, ltcgEquityGross - 125000_00n), 1250n)`.
2. `slab = slabTaxNew(normalTaxable)`.
3. If `N <= 12,00,000`: `rebate = min(60,000, slab)`; `slabAfter = slab - rebate`.
4. If `N > 12,00,000`: `excess = N - 12,00,000`; `slabAfter = min(slab, max(0, excess - specialTax))`; relief amount is `slab - slabAfter`.
5. `taxBeforeSurcharge = slabAfter + specialTax`.

### 3.5 Cess and total
`cess = applyBps(taxBeforeSurcharge + surcharge, 400n)`; `total = taxBeforeSurcharge + surcharge + cess`.

### 3.6 Surcharge (SPR-09, UNVERIFIED, behind a flag until verified)
Supported only when `stcgEquity = 0` and `ltcgEquityGross = 0`; otherwise return `UNSUPPORTED_SURCHARGE_WITH_SPECIAL_INCOME`.
For normal income `N` above a threshold `T` in {50L, 1Cr, 2Cr} with rate r in {10%, 15%, 25%}: `TTS(N) = tax(N) + min(applyBps(tax(N), r), TTS(T) + (N - T) - tax(N))`, where `TTS(T)` is the same function at income exactly `T` (which falls in the lower band; TTS at 50L has no surcharge). The recursion is implemented explicitly and tested at each threshold.

### 3.7 Old regime
Slabs (age below 60): 0-2.5L 0%; 2.5-5L 5%; 5-10L 20%; above 10L 30%. Senior (60-79): exemption 3L. Super senior (80+): exemption 5L. Deductions: standard 50,000; HRA exemption = min(HRA received, rent paid - 10% of basicDa, 50% basicDa metro or 40% non-metro) floored at 0; s.123 capped 1,50,000; s.126 as supplied and capped by the user-entered limit; home-loan interest capped 2,00,000; employer NPS up to 10% of basicDa. Rebate: if `N <= 5,00,000`, `min(12,500, slab)`; the same special-income exclusions and total-income test apply. No marginal relief at the old-regime edge in v1.

### 3.8 Regime comparison
`COMPARE` runs both and returns `recommended` = lower total tax; ties go to NEW. Output includes the per-component difference and the break-even deduction level at which OLD wins (searched deterministically in Rs 1,000 steps up to 5,00,000).

### 3.9 Requirements

| ID | Requirement |
|----|-------------|
| R-101 | Implement sections 3.2-3.5 exactly; vectors TV-01 to TV-06, TV-08, TV-10 to TV-13 pass to the paise. |
| R-102 | Rebate test uses total income N including special-rate gains (SPR-04). |
| R-103 | Marginal relief never reduces `specialTax`. |
| R-104 | Employer NPS deduction capped at 14% of basicDa (new) / 10% (old). |
| R-105 | Surcharge per 3.6 with explicit UNSUPPORTED status; TV-09 passes. |
| R-106 | Old regime per 3.7; TV-07 passes. |
| R-107 | Regime comparison per 3.8 with audit steps for both regimes. |
| R-108 | A "salary sweep" function returns tax at every Rs 1,000 step between two salaries for the cliff chart; deterministic and bounded to 2,000 points. |

## 4. FIFO harvester

### 4.1 Domain
Lot: `{ lotId, instrumentId, quantity (integer units), buyDate, costPerUnit (Paise) }`. Price: `{ instrumentId, pricePerUnit }`. Realized YTD: `realizedStcg, realizedLtcg, realizedStcl, realizedLtcl` (all Paise). `asOf` and `sellDate` explicit. Lots are consumed per instrument in FIFO order (buyDate, then lotId).

Long-term rule: a lot is long-term if `sellDate` is strictly after `addMonths(buyDate, 12)` where `addMonths` clamps the day-of-month to the target month length (29 Feb + 12 months = 28 Feb).

Gain per consumed slice = `qty * (sellPrice - costPerUnit)` minus allocated sell-side friction.

### 4.2 Set-off order (SPR-06 and the brief)
1. STCL sets off against STCG first, then LTCG.
2. LTCL sets off against LTCG only.
3. Unabsorbed losses are reported as carry-forward amounts (no tax effect this year).
4. LTCG exemption of Rs 1,25,000 applies to net LTCG after set-off (inside the tax engine).

### 4.3 Friction model
`FrictionModel` entries in `Ppm`: `sttBuy`, `sttSell`, `exchangeBoth`, `stampBuy`, plus `gstBps` on exchange charges, and `flatPerOrder: Paise`. Round-trip cost of selling and rebuying `q` units at price `p`: sell value and rebuy value each charged per entry. Each preset carries `source` and `asOfDate`; shipped tables are ILLUSTRATIVE and rendered with a visible label (SPR-11).

### 4.4 Solver
Decision variables: units to sell per instrument (integers). Objective (lexicographic): minimize `thisYearTotalTax + roundTripFriction`; then minimize units sold; then lowest instrument id. Candidate quantities per instrument are the lot boundaries, the quantity that exactly exhausts the remaining LTCG exemption (floor), and zero. The search is exhaustive over candidate combinations with a hard cap of 8 instruments and 200,000 evaluated combinations; exceeding it returns `ABSTAIN` with the reason. Every candidate is evaluated by the full tax engine (section 3), so rebate cliffs are priced in. Output includes the future-basis effect (rebuy resets cost to market price) as an informational audit step, never netted into the objective.

### 4.5 Requirements

| ID | Requirement |
|----|-------------|
| R-201 | FIFO consumption and the long-term test per 4.1; TV-14 passes. |
| R-202 | Set-off per 4.2 with carry-forward reporting. |
| R-203 | Solver per 4.4 returns `HarvestPlan` with sell quantities, per-lot realized gains, tax before and after, friction, and `ABSTAIN` when limits are exceeded. |
| R-204 | Solver warns (audit step `REBATE_LOSS_WARNING`) if a plan pushes total income across Rs 12,00,000. |
| R-205 | Harvest never recommends selling more than held; quantities are integers. |
| R-206 | Property tests: harvest tax is never above the tax of selling nothing plus friction when a zero-sell candidate exists, and results are permutation-invariant over lot input order. |

## 5. Debt engine (ACT/365)

### 5.1 Interest
For each period between payment dates: `interest = divRoundHalfEven(openingBalance * annualRateBps * days, 10000n * 365n)`, `days` from civil-date arithmetic. Leap years still divide by 365 (the stated ACT/365 convention). Floating rates: a sorted `rateChanges` list; interest splits by rate segments inside a period.

### 5.2 Schedule
Monthly EMI date on a fixed day (clamped to month end). `EMI` supplied or computed by the standard formula on the monthly rate `annualRate/12` using bigint rational arithmetic with half-even rounding; the final payment clears the remaining balance exactly.

### 5.3 Scenarios for a monthly surplus S (and optional one-off lump sum)
- A. Tenure reduction: EMI unchanged, surplus prepaid on each EMI date.
- B. EMI reduction: surplus applied as part-prepayment, then EMI recomputed for the original remaining tenure.
- C. Index deployment: surplus invested at a user-supplied annual return (bps, deterministic compounding monthly); terminal value taxed as LTCG per section 3 rules at the horizon; compared by net position = investment after tax - outstanding loan, at a common horizon date.
- Multi-loan: avalanche (highest rate first) vs snowball (smallest balance first); ties by loan id.
- CTC restructuring: employer NPS option reuses the tax engine to compute the take-home delta, which feeds S.

| ID | Requirement |
|----|-------------|
| R-301 | Interest per 5.1; TV-15 passes. |
| R-302 | Schedule per 5.2; balance reaches exactly zero; sum of principal equals the original principal. |
| R-303 | Scenarios A, B, C per 5.3 with a common-horizon comparison table and audit trace. |
| R-304 | Avalanche and snowball per 5.3 with deterministic tie-breaking. |
| R-305 | Prepayment penalties and processing fees are optional inputs, default 0; floating-rate changes supported. |

## 6. Audit trace and UI requirements

| ID | Requirement |
|----|-------------|
| R-401 | `AuditStep = { stepId, ruleId, statuteRef (string or null), description, inputs, formula, result }`; ruleId maps to an SRS requirement or SPR entry. |
| R-402 | The UI renders the trace as an expandable statutory proof next to every headline number. |
| R-403 | Five presets load in one click and boot straight into a computed result (see DESIGN). |
| R-404 | Inputs persist in `localStorage` (versioned key) with JSON import/export and validation; corrupt data falls back to the default preset with a notice. |
| R-405 | UNVERIFIED parameters are shown with a visible "unverified" tag where used. |
| R-406 | Money displays in Indian grouping (12,34,567.89), converted from paise at the display edge only. |

## 7. Non-functional requirements

| ID | Requirement |
|----|-------------|
| R-501 | `npm run typecheck`, `npm run test:invariants`, `npm run build` pass on every commit; CI enforces it. |
| R-502 | Core test coverage at least 95% lines; every R-ID has at least one mapped test in `docs/TRACEABILITY.md`. |
| R-503 | Tax engine evaluates under 5 ms for one input; harvester under 2 s at limits; salary sweep under 500 ms. |
| R-504 | Accessibility: keyboard navigable, visible focus, status not conveyed by color alone. |
| R-505 | No network requests after page load (verified by a Playwright network assertion). |

## 8. Mandatory test vectors (all values in paise)

All vectors: resident individual under 60, Tax Year 2026-27, `roundingMode = NONE`, zero friction, no surcharge unless stated. "Rs" amounts are shown only for reading; the machine-checked values are the paise columns.

| ID | Input | Key intermediates (paise) | Expected total tax incl. cess (paise) |
|----|-------|---------------------------|----------------------------------------|
| TV-01 | NEW, salary Rs 4,75,000 | taxable 40,000,000; slab 0 | 0 |
| TV-02 | NEW, salary Rs 12,75,000 | taxable 120,000,000; slab 6,000,000; rebate 6,000,000 | 0 |
| TV-03 | NEW, salary Rs 12,75,100 | taxable 120,010,000; slab 6,001,500; excess 10,000; slabAfter 10,000; cess 400 | 10,400 |
| TV-04 | NEW, salary Rs 13,45,588 | taxable 127,058,800; slab 7,058,820; excess 7,058,800; slabAfter 7,058,800; relief 20; cess 282,352 | 7,341,152 |
| TV-05 | NEW, salary Rs 13,45,589 | taxable 127,058,900; slab 7,058,835; no relief; cess 282,353 (282,353.4 half-even) | 7,341,188 |
| TV-06 | NEW, salary Rs 24,75,000 | taxable 240,000,000; slab 30,000,000; cess 1,200,000 | 31,200,000 |
| TV-07 | OLD, salary Rs 10,00,000, no deductions beyond standard | taxable 95,000,000; slab 10,250,000; cess 410,000 | 10,660,000 |
| TV-08 | NEW, salary Rs 20,00,000, basicDa Rs 10,00,000, employer NPS Rs 1,60,000 | NPS cap 14,000,000; taxable 178,500,000; slab 15,700,000; cess 628,000 | 16,328,000 |
| TV-09 | NEW, salary Rs 51,75,000, surcharge flag ON | taxable 510,000,000; slab 111,000,000; unrelieved surcharge 11,100,000; cap 118,000,000; surcharge 7,000,000; cess 4,720,000 | 122,720,000 |
| TV-10 | NEW, salary Rs 12,75,000 + LTCG gross Rs 2,00,000 | N 140,000,000; slab 6,000,000 (no rebate, no relief); special 937,500; cess 277,500 | 7,215,000 |
| TV-11 | NEW, salary Rs 12,75,000 + STCG Rs 10,000 | N 121,000,000; special 200,000; slabAfter 800,000; cess 40,000 | 1,040,000 |
| TV-12 | NEW, salary Rs 12,75,000 + STCG Rs 50,000 | N 125,000,000; special 1,000,000; slabAfter 4,000,000; cess 200,000 | 5,200,000 |
| TV-13 | NEW, salary Rs 12,75,000 + LTCG gross Rs 1,25,000 | N 132,500,000; special 0; slab 6,000,000 (rebate lost); cess 240,000 | 6,240,000 |
| TV-14 | FIFO: A 100u @ Rs 100 (2025-01-10), B 100u @ Rs 150 (2025-08-01), C 50u @ Rs 200 (2026-06-10); sell 220u @ Rs 180 on 2027-03-20 | consumed A100, B100, C20; LTCG gross 1,100,000; STCL 40,000; net LTCG 1,060,000; remaining C 30u; LTCG tax 0 (below exemption) | 0 |
| TV-15 | Loan Rs 10,00,000, 9.00% (900 bps), 31 days | 100,000,000 x 900 x 31 / 3,650,000 = 764,383.56... half-even rounds up | interest 764,384 |

Notes on vectors: TV-04 and TV-05 straddle the marginal-relief end point (taxable Rs 12,70,588); TV-13 shows that Rs 1.25L of exempt LTCG still costs the salary rebate; TV-10 to TV-13 rest on SPR-04 and must be re-verified against the official Act text before ship. If verification changes a rule, the vector and the register entry are updated in the same commit.

## 9. Presets

Five presets (parameters in DESIGN section 6) must load instantly and compute without user input: R-403.

## 10. Open items

- O-1: Verify SPR-03, SPR-04, SPR-09, SPR-10 against primary sources (incometaxindia.gov.in) and update statuses. Owner: Raj. Due: Dec 4.
- O-2: Decide whether basic-exemption shortfall adjustment for gains is in scope (default: out).
- O-3: Confirm whether the 12.5% and 20% rates and Rs 1.25L threshold stay unchanged for TY 2026-27 in the Finance Act text (secondary sources say unchanged).
