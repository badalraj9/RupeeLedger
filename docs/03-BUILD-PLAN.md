# RUPEE-LEDGER: 30-Day Build Plan and Reasoning-Effort Matrix

Version 1.0 | Stage 2 (Plan) | Window Nov 28 - Dec 28, 2026 (IST)

## 1. Operating rules

- One Codex run = one task ID below = one evidence entry in `docs/CODEX-EVIDENCE.md` (surface, model, effort, why, commit SHA, verify output, verdict).
- Model tiers (log the exact model name shown in the Codex picker at run time, since names change):
  - FAST = smallest/cheapest available Codex-capable model.
  - STRONG = most capable reasoning model available.
- Reasoning effort: LOW, MEDIUM, HIGH. Rule: HIGH only for money math, statutory logic, solvers, and property tests; LOW for scaffolding, UI layout, fixtures, CI.
- A run is accepted only if `npm run typecheck`, `npm run test:invariants`, `npm run build` pass and the task's gate holds. During P0, invariant checks cover the safeguards introduced to date. By the end of P0, the suite must include the purity scan and validation of all 15 vector fixtures. Each solver's expected-output and determinism checks become mandatory in the task that implements that solver. Rejected runs are logged alongside accepted runs.
- Claude (architect) reviews every HIGH diff before merge (Stage 6). Raj commits small, imperative commits as the work lands; no end-of-project squash.

## 2. Phases, tasks, effort, gates

| Phase | Dates | Stage(s) |
|-------|-------|----------|
| P0 Scaffold and guardrails | Nov 28-29 | 1, 2, 8 |
| P1 Core primitives | Nov 29 - Dec 2 | 3, 4, 5 |
| P2 New-regime tax engine | Dec 2 - Dec 7 | 4, 5, 6 |
| P3 Old regime, comparison, sweep, surcharge | Dec 7 - Dec 10 | 4, 5, 6 |
| P4 UI shell and tax view (parallel from Dec 6) | Dec 6 - Dec 12 | 4 |
| P5 Harvester | Dec 10 - Dec 16 | 4, 5, 6 |
| P6 Debt engine | Dec 14 - Dec 20 | 4, 5, 6 |
| P7 Presets, persistence, audit view | Dec 17 - Dec 21 | 4, 5 |
| P8 Review, verification, ship | Dec 21 - Dec 25 | 6, 7 |
| P9 Automate and buffer | Dec 25 - Dec 28 | 8 |

### P0 Scaffold and guardrails (Stages 1, 2)

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-001 create-next-app, TS strict, Tailwind, vitest, folder tree, AGENTS.md, scripts | CLI | FAST | LOW | Boilerplate | scaffold verification passes; commit on main |
| T-002 `check-core-purity.mjs` banned-token scan plus its tests | CLI | FAST | MEDIUM | Small but guards every later run | Scan fails on injected `number`, `Date.now`, `any` |
| T-003 Vector JSON files TV-01..TV-15 from SRS section 8 (paise strings) plus loader | CLI | FAST | LOW | Mechanical transcription; Claude verifies values | Vector count = 15, schema validated |
| Gate P0 | | | | | Purity and all 15 vector fixture checks pass; evidence for T-001 through T-003; SRS, DESIGN, PLAN, AGENTS committed (Stage 1-3 artifacts) |

### P1 Core primitives (Stages 3, 4, 5)

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-010 `types.ts`, `AuditBuilder`, `serialize` | CLI | FAST | MEDIUM | Typed plumbing, little ambiguity | Types compile; serialize determinism test |
| T-011 `divRoundHalfEven`, `applyBps`, `applyPpm` plus tie-break table tests and property tests | CLI | STRONG | HIGH | Silent rounding bugs poison every number | Table tests incl. negative ties; 10k-case properties pass |
| T-012 `civil.ts` (daysFromCivil, addMonths clamp, daysBetween) plus leap-year tests | CLI | STRONG | HIGH | Calendar edge cases (29 Feb, month ends) | Test 2024-02-29 +12m = 2025-02-28; known day counts |
| T-013 Statutory params as data with SPR ids/status | CLI | FAST | MEDIUM | Transcription from SRS section 0 | Params file has all SPR rows; statuses match SRS |
| Gate P1 | | | | | typecheck/invariants pass; evidence for T-010 through T-013 |

### P2 New-regime tax engine (Stages 4, 5, 6)

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-020 `slabTaxNew` plus tests at every slab top | CLI | STRONG | HIGH | Piecewise correctness | Values at 4L, 8L, 12L, 16L, 20L, 24L match SRS 3.2 |
| T-021 `computeTax` NEW: std deduction, NPS cap, special tax, rebate on total income, marginal relief on slab only, cess | CLI | STRONG | HIGH | Core statutory logic and the rebate trap | TV-01..TV-06, TV-08, TV-10..TV-13 pass to the paise |
| T-022 Audit steps for every sub-calculation with rule ids | CLI | STRONG | MEDIUM | Traceability to SRS | Every step carries ruleId from SRS; snapshot test |
| T-023 Property tests: slab monotonicity, relief continuity at the end point, cess identity | CLI | STRONG | HIGH | Finds boundary bugs vectors miss | 5k-case properties pass |
| T-024 Independent re-derivation: Cloud task re-implements vectors in a scratch script (not committed) and diffs against engine | Cloud | STRONG | HIGH | Second opinion in an isolated environment (Codex surface variety) | Zero diffs; log result |
| Gate P2 | | | | | Claude reviews diff; record the review in Stage 6; verify passes |

### P3 Old regime, comparison, sweep, surcharge

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-030 Old-regime slabs by age, HRA, s.123/126/interest caps, rebate | CLI | STRONG | HIGH | Many interacting caps | TV-07 passes plus HRA table tests |
| T-031 Surcharge with marginal relief (flagged, UNSUPPORTED with special income) | CLI | STRONG | HIGH | Recursive relief, easy to get subtly wrong | TV-09 passes; threshold tests at 50L, 1Cr, 2Cr |
| T-032 `compareRegimes` plus break-even search | CLI | STRONG | MEDIUM | Orchestration of verified pieces | Tie goes to NEW; deterministic output |
| T-033 `salarySweep` (bounded 2,000 points) | CLI | FAST | MEDIUM | Loop over verified engine | Sweep reproduces TV-02..TV-05 points |
| Gate P3 | | | | | Statute verification task O-1 completed (Raj) and SPR statuses updated |

### P4 UI shell and tax view (parallel)

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-040 Tailwind tokens, terminal primitives (Panel, Table, Stat, TraceTree) | CLI | FAST | LOW | Layout only | Storybook-less visual check; typecheck |
| T-041 Paise display formatter (Indian grouping) plus tests | CLI | FAST | MEDIUM | Display edge only; bigint-safe | 12,34,567.89 cases pass |
| T-042 Tax view wired to core (inputs, NEW vs OLD table, trace) | CLI | FAST | MEDIUM | Wiring | Preset 1 renders; no `number` money in UI math |
| T-043 Salary-sweep SVG chart | CLI | FAST | LOW | Presentation | Plateau and relief slope visible |
| Gate P4 | | | | | Playwright smoke: page loads, headline numbers match engine |

### P5 Harvester

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-050 Lot model, FIFO consumption, long-term test | CLI | STRONG | HIGH | Date and quantity edge cases | TV-14 passes; 12-month boundary tests (day before/after) |
| T-051 Set-off order and carry-forward | CLI | STRONG | HIGH | Statutory ordering | STCL->STCG->LTCG, LTCL->LTCG tests incl. carry-forward |
| T-052 Friction model and round-trip cost | CLI | STRONG | MEDIUM | Ppm arithmetic | Hand-computed cases pass |
| T-053 Solver: candidate quantities, exhaustive search with caps, full tax-engine objective, ABSTAIN | CLI | STRONG | HIGH | Combinatorial search with the rebate cliff | Brute-force oracle (tiny cases) agrees; permutation invariance property |
| T-054 Harvest view | CLI | FAST | LOW | UI | Preset 4 renders plan and warnings |
| Gate P5 | | | | | Claude diff review; evidence entries; cut check (see section 3) |

### P6 Debt engine

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-060 ACT/365 interest with rate-change segments | CLI | STRONG | HIGH | Day-count and segment splitting | TV-15 passes; leap-year period test |
| T-061 EMI calc and schedule, final-payment clearing | CLI | STRONG | HIGH | Rounding drift control | Closing balance exactly 0; principal sums to loan |
| T-062 Scenarios A, B, C plus common-horizon comparison | CLI | STRONG | HIGH | Financial logic and tax interplay | Hand-checked small case; winner deterministic |
| T-063 Multi-loan avalanche vs snowball | CLI | STRONG | MEDIUM | Ordering and tie-breaks | Tie-break tests |
| T-064 Debt view | CLI | FAST | LOW | UI | Presets 2 and 5 render |
| Gate P6 | | | | | Evidence entries; Claude review |

### P7 Presets, persistence, audit view

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-070 Five preset JSON files from DESIGN section 6 plus loader/validator | CLI | FAST | LOW | Data entry | All presets load and compute |
| T-071 localStorage, import/export, validation, migration stub | CLI | FAST | MEDIUM | Defensive parsing | Corrupt input falls back; atomic import test |
| T-072 Audit view and JSON copy | CLI | FAST | LOW | UI | Trace renders for every preset |
| T-073 Golden files for preset outputs (engine-generated, then reviewed) | CLI | FAST | LOW | Snapshot | Reviewed by Claude and Raj before commit |

### P8 Review and ship (Stages 6, 7)

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-080 Full-diff review of core (Codex review mode) | CLI | STRONG | HIGH | Final correctness pass | Findings triaged and logged |
| T-081 Playwright no-network assertion, a11y checks | CLI | FAST | MEDIUM | Test code | Zero outbound requests |
| T-082 README, screenshots, 60-second demo path, disclaimer | CLI | FAST | LOW | Docs | README reviewed |
| T-083 Vercel deploy, tag v1.0.0, release notes | Raj | n/a | n/a | Manual | Live URL loads preset 1 |

### P9 Automate and buffer (Stage 8)

| Task | Surface | Model | Effort | Why | Gate |
|------|---------|-------|--------|-----|------|
| T-090 GitHub Actions CI: typecheck, invariants, tests, build on push and PR | CLI | FAST | LOW | Standard config | Green run on main |
| T-091 CI check for traceability script and vector count | CLI | FAST | LOW | Small script | Fails when an R-ID lacks a test |
| T-092 Scheduled workflow for param-register freshness reminder (opens an issue if SPR statuses UNVERIFIED) | CLI | FAST | LOW | Automation story | Workflow validated |

Note: if CI is wanted earlier, T-090 can run right after P0 (it is cheap); doing it early strengthens Stage 8 evidence.

## 3. Cut rules (decided now, not under pressure)

1. If P2 gate is not met by Dec 8, freeze scope to tax engine plus the loan engine without surcharge; harvester becomes "stretch".
2. If P5 gate is not met by Dec 17, ship the harvester as FIFO realization and set-off report only (no solver), and mark the solver as roadmap.
3. If P6 gate is not met by Dec 21, ship without scenario C (index deployment) and say so in the README.
4. Never cut: audit trace, determinism tests, no-network test, disclaimer, UNVERIFIED tagging.

## 4. Evidence mapping to the rubric

The [evidence ledger](CODEX-EVIDENCE.md#stage-index) tracks progress by stage and records runs by task ID. Evidence IDs are assigned in run order, including retries.

| Stage | Artifacts | Evidence |
|-------|-----------|----------|
| 1 Understand | SRS, statutory register, brief corrections | [SRS](01-SRS.md) and research notes |
| 2 Plan | this plan, cut rules, effort matrix | Task decisions and gate changes in the ledger |
| 3 Design | DESIGN, types, wireframes | [Design spec](02-DESIGN.md), [Design DNA](codex-evidence/prompts/design-dna.md), and design run entries |
| 4 Build | Scaffold, engine, and UI commits | Run entries with task IDs and commit SHAs |
| 5 Test | vectors, property tests, invariants | verify logs per phase |
| 6 Review | diff reviews, rejected runs, T-080 findings | Stage 6 notes |
| 7 Ship | Vercel URL, tag, README | T-083 |
| 8 Automate | CI, traceability check, scheduled workflow | T-090..T-092 |

## 5. Risks

| Risk | Mitigation |
|------|-----------|
| Statutory misreading | SPR register, UNVERIFIED tags, vectors tied to sources, verification task O-1 by Dec 4 |
| Scope too large | Cut rules above; presets and UI kept thin |
| Codex invents rules | AGENTS.md bans guessing; params are data from the SRS only |
| Rounding drift | Single audited rounding helper; property tests |
| Judge cannot understand output | Audit trace beside every headline number |
