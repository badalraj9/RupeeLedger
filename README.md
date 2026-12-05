# RupeeLedger

**Clear numbers for Indian household finance.**

RupeeLedger brings Indian income-tax calculations, FIFO tax-loss harvesting, and loan-interest analysis into one browser-based project. Designed for salaried resident individuals and retail investors, it makes the calculation behind each result explicit through a deterministic engine and a detailed audit trail.

The tax engine targets **Tax Year 2026–27**, covering 1 April 2026 to 31 March 2027.

## Calculation engines

### Income tax

- Compare the NEW and OLD regimes with a component-by-component breakdown and a deduction break-even search.
- Account for salary deductions, HRA, employer NPS, age-based OLD-regime slabs, and supported deduction claims.
- Calculate listed-equity short-term and long-term capital-gains tax alongside normal income.
- Model rebates, marginal relief, cess, and supported surcharge cases.
- Explore salary changes in ₹1,000 increments to see how tax changes around income thresholds.

### FIFO tax-loss harvesting

- Track investment lots by instrument, purchase date, quantity, and cost.
- Apply FIFO sales and calendar-based holding periods.
- Set off capital losses in the specified order and report losses carried forward.
- Evaluate sale quantities against the full tax calculation and the cost of selling and rebuying.
- Surface rebate-threshold warnings and record the future cost-basis effect separately.

### Loan interest

- Calculate interest using actual civil days and a fixed 365-day denominator.
- Split periods at floating-rate changes and apply the rate effective in each segment.
- Show the interest calculation for each segment, including periods spanning leap years.

## Precise and explainable

Money is represented as integer paise using `bigint`, with half-even rounding for division. Rates use integer basis points or parts per million. Identical inputs produce identical results and audit traces.

Calculation steps record their inputs, formula, rule, and result. Statutory parameters carry verification metadata, and unsupported inputs return an explicit reason. Transaction-friction assumptions are user supplied and identified as illustrative where applicable.

## Private by design

RupeeLedger runs entirely on the client. It needs no account, backend, database, external API, or LLM service. Calculation inputs stay on the device, and the app makes no network requests after loading.

The responsive workspace takes its visual cues from the Indian rupee note, with engraved borders, local artwork, and dedicated Tax, Harvest, Debt, and Audit views.

## Run locally

Use Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

To generate the static site:

```sh
npm run build
```

The exported files are written to `out/` and can be served by a static host.

## Technology

Next.js with static export, React, strict TypeScript, and Tailwind CSS. The calculation engines are pure TypeScript modules independent of the interface.

---

**NOT TAX ADVICE.** RupeeLedger is an educational calculator. Results depend on the supplied inputs and configured assumptions; they are estimates for understanding and comparison.
