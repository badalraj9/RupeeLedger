# RupeeLedger Engine Build Tracker

This file tracks the engine-first work estimate and task status. `docs/03-BUILD-PLAN.md` remains the source of truth for task requirements, sequencing gates, and acceptance criteria. This tracker does not change those specifications.

## Operating rule

One run handles one task ID. Agents may check `[x]` only after that task's acceptance gate and all required commands pass and the task commit is recorded. Leave incomplete, rejected, and blocked tasks as `[ ]`; record their state in `docs/CODEX-EVIDENCE.md`. The explicit scope is engine and non-frontend support work. Do not modify frontend files.

## Completed foundation

- [x] T-001 — Static scaffold and strict TypeScript setup.
- [x] T-002 — Core purity scanner and invariant tests.
- [x] T-003 — All 15 SRS vector fixtures and schema-validating loader.
- [x] T-010 — Core types, audit builder, and serializer.
- [x] T-011 — Half-even and rate arithmetic with properties.
- [x] T-012 — Civil-date arithmetic and boundary tests.
- [x] T-013 — Statutory parameter data.
- [x] T-040 — Existing UI shell; recorded as already complete, with no further frontend work in this tracker.

## Remaining engine work

Estimates are focused engineering hours. They include implementation, task-specific tests, evidence, required verification commands, and a task commit. They exclude external review and statutory-verification turnaround.

### P2 — New-regime tax engine · 14–24 hours

- [x] T-020 — Implement `slabTaxNew` and tests at every slab top. **2–4 h**
- [x] T-021 — Implement NEW `computeTax`, including deductions, gains, rebate, marginal relief, and cess. **5–8 h**
- [x] T-022 — Add audit steps for each tax sub-calculation and snapshot coverage. **2–4 h**
- [x] T-023 — Add slab monotonicity, relief-continuity, and cess-identity properties. **3–5 h**
- [ ] T-024 — Independently re-derive vectors in a scratch environment and compare outputs. **2–3 h**

**Gate:** TV-01..TV-06, TV-08, TV-10..TV-13 pass exactly; P2 review and verification gates pass.

### P3 — Old regime, comparison, sweep, and surcharge · 12–24 hours

- [x] T-030 — Implement old-regime slabs, HRA, deduction caps, age bands, and rebate. **4–8 h**
- [x] T-031 — Implement flagged surcharge and marginal relief, with explicit unsupported cases. **4–8 h**
- [x] T-032 — Implement regime comparison and deterministic break-even search. **2–4 h**
- [x] T-033 — Implement the bounded salary sweep. **2–4 h**

**Gate:** TV-07 and TV-09 pass; comparison and sweep acceptance checks pass; SRS O-1 is completed by its assigned owner.

### P5 — FIFO harvest engine · 13–23 hours

- [x] T-050 — Implement FIFO lot consumption and the calendar-month long-term test. **3–5 h**
- [x] T-051 — Implement STCL/LTCL set-off and carry-forward reporting. **2–4 h**
- [x] T-052 — Implement the friction model and round-trip cost. **2–4 h**
- [x] T-053 — Implement bounded candidate search, tax objective, warnings, and abstention behavior. **6–10 h**

**Gate:** TV-14, tiny-case oracle checks, and permutation-invariance properties pass.

### P6 — Debt engine · 14–26 hours

- [x] T-060 — Implement ACT/365 interest with rate-change segments. **3–5 h**
- [x] T-061 — Implement EMI calculation and schedules with exact final-payment clearing. **4–8 h**
- [ ] T-062 — Implement tenure, EMI, and index-deployment scenarios at a common horizon. **5–9 h**
- [ ] T-063 — Implement deterministic avalanche and snowball ordering. **2–4 h**

**Gate:** TV-15, zero closing balance, principal conservation, scenario comparison, and tie-break checks pass.

### Engine support and automation · 14–27 hours

- [ ] T-070 — Add five preset data files and a validating loader. **2–4 h**
- [ ] T-073 — Generate and review golden outputs after all engines pass their vectors. **2–4 h**
- [ ] T-080 — Review the full core diff and triage findings. **4–8 h**
- [ ] T-090 — Add CI for typecheck, tests, invariants, and build. **2–4 h**
- [ ] T-091 — Add CI checks for requirement traceability and vector count. **2–4 h**
- [ ] T-092 — Add the scheduled parameter-register freshness workflow. **2–3 h**

## Estimate and dependencies

- Engine implementation: 17 task runs, about **53–97 hours**.
- Engine support and automation: 6 task runs, about **14–27 hours**.
- Total tracked work: 23 task runs, about **67–124 focused hours** (roughly 9–16 full workdays).
- Recommended order follows P2 → P3 → P5 → P6, then presets/goldens/review and automation. T-053 depends on the tax engine; T-062 also uses tax calculations.

## External gates and exclusions

- T-024 requires the Cloud surface named in the build plan; its availability and review turnaround are not included in the estimate.
- P2, P5, and P6 call for Claude review. The SRS assigns O-1 statutory verification to Raj and also lists O-3 for confirmation; these external tasks can extend calendar time.
- The 95% core-coverage requirement has no current coverage command in `package.json`; decide how to measure it before calling the project complete, without adding an unapproved dependency.
- Frontend and presentation tasks are deliberately outside this tracker: T-041..T-043, T-054, T-064, T-071..T-072, T-081..T-083. They remain in `docs/03-BUILD-PLAN.md` and are not authorized by this engine-only scope.
