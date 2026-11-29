# AGENTS.md: Rules for OpenAI Codex on RUPEE-LEDGER

You are the builder. The architect writes the specs. Follow them exactly. If a task conflicts with this file or `docs/01-SRS.md`, stop and report the conflict instead of choosing for yourself.

## 1. Project in two lines
RUPEE-LEDGER is a 100% client-side, deterministic Indian household tax (Tax Year 2026-27), FIFO tax-loss harvesting, and ACT/365 loan optimizer. No backend, database, external API, or LLM call exists anywhere in the app.

## 2. Source of truth (read before every task)
1. `docs/01-SRS.md` (requirements, statutory register, test vectors)
2. `docs/02-DESIGN.md` (structure, types, UI)
3. `docs/03-BUILD-PLAN.md` (the task you were given is one row here)
Never edit these three files unless the task explicitly says so.

Treat the SRS, design, and build plan as binding for their respective scopes. If you find an error, a contradiction, or a gap that prevents faithful implementation, cite the affected sections, explain the impact, and ask the user how to resolve it before deviating.

## 3. Non-negotiable invariants

| ID | Rule |
|----|------|
| INV-01 | In `src/core/`, money is `bigint` paise (`type Paise = bigint`), rates are `bigint` basis points (`Bps`) or parts per million (`Ppm`). The TypeScript type `number` is banned in `src/core/`, including parameters, returns, generics, and numeric literals with a decimal point. |
| INV-02 | Every division in `src/core/` goes through `divRoundHalfEven` in `src/core/math/round.ts`. No raw `/` on bigint money, no `Math.round`, `Math.floor`, `parseFloat`, `toFixed`. |
| INV-03 | `src/core/` has zero side effects: no `Date.now()`, `new Date()`, `Math.random()`, `performance.now()`, DOM, React, `window`, `localStorage`, `fetch`, `process`, `fs`, or any I/O. Dates are ISO strings handled by `src/core/date/civil.ts`. |
| INV-04 | Every public solver returns `Result<T>` with `auditSteps`. Never return a bare value from a solver. |
| INV-05 | Determinism: same input gives byte-identical output. Sort with explicit tie-breakers. Never depend on object key order or `Set`/`Map` iteration order unless it is sorted first. |
| INV-06 | Statutory numbers come only from `src/core/params/` (data). Never hardcode a rate, threshold, or section number in logic. Never invent or "correct" a statutory rule; if the SRS looks wrong, stop and report. |
| INV-07 | Parameters marked UNVERIFIED in the SRS register must carry `verified: false` into audit steps and be shown with the unverified tag in the UI. Never show a sub-section citation (SPR-03). |
| INV-08 | Unsupported or ambiguous situations return `status: 'UNSUPPORTED'` or `'ABSTAIN'` with a `reason`. Never guess a number. |
| INV-09 | `src/core/` imports nothing from `src/app/`, `src/ui/`, `src/presets/`, Next, or React. |
| INV-10 | No new runtime dependency without explicit permission in the task. Allowed dev tools: TypeScript, Vitest, fast-check, Playwright, ESLint, Tailwind, and the scaffold integrations and type declarations listed in DESIGN §1. |
| INV-11 | No network requests after page load. No analytics, fonts from CDNs, or remote images. |
| INV-12 | The app shows "NOT TAX ADVICE" on every screen. Do not remove it. |

## 4. Banned patterns (the scan fails the build)

In `src/core/`: `: number`, `<number>`, `as number`, `Number(`, `parseInt`, `parseFloat`, `Math.`, `Date`, `any`, `as any`, `@ts-ignore`, `@ts-expect-error`, `// eslint-disable`, `console.`, `Infinity`, `NaN`, decimal literals such as `0.5`, `1e3`.
Everywhere: `any`, `@ts-ignore`, committed `.only`/`.skip` in tests, hardcoded secrets, `TODO` or placeholder implementations in merged code.

## 5. Required commands (run all before declaring done)

```
npm run typecheck        # tsc --noEmit, strict
npm run lint
npm run test             # vitest unit and property tests
npm run test:invariants  # stage-specific checks per BUILD-PLAN §1
npm run build            # production build
```

All must pass. Paste the full output summary in your final report. If something fails and you cannot fix it within the task scope, report it; do not weaken a test or a rule to get green.

## 6. Test rules
- Write tests with the code, in the same task. A function without a test is not done.
- Test vectors in `tests/vectors/` are authoritative. Never change an expected value to match your implementation. If a vector fails, fix the implementation or report a possible SRS error with your own working shown.
- Use `fast-check` for properties that the task names. Seed fixed in CI so runs are reproducible.
- Money assertions compare exact `bigint` paise values (`toBe(123n)`), never approximate.
- Coverage on `src/core` must stay at or above 95% lines.

## 7. Workflow rules
- Do only the task given. One task ID per run. No refactors, renames, or "improvements" outside it.
- Use the root `BUILD.md` as the engine-work progress tracker. After the current task's acceptance gate and all required commands pass and its commit is recorded, change only that task's checkbox from `[ ]` to `[x]`. Leave incomplete, rejected, or blocked tasks unchecked and report their state in the evidence ledger. `docs/03-BUILD-PLAN.md` remains authoritative for task scope and gates; do not use it as a progress checklist.
- Capture evidence as each task runs. Add one entry per Codex task to `docs/CODEX-EVIDENCE.md`, including rejected runs. Record the lifecycle stage, task ID, Codex surface, exact model and reasoning effort shown, why they fit, the outcome, verification results, and the commit SHA when available. Mark details you could not verify as unavailable.
- Preserve the layout of `docs/CODEX-EVIDENCE.md`. Agents may fill the existing stage index cells and entry fields, and append records using the existing templates. Keep the headings, section order, table columns, templates, stage order, and evidence IDs intact. Append a dated correction for a finalized record. Only the user can authorize layout changes.
- Keep diffs small and reviewable. Prefer new files over sweeping edits.
- Commit with imperative messages prefixed by task ID, for example `T-021 implement new-regime rebate and marginal relief`. One commit per logical step. Do not squash or rewrite history. Do not amend commits you did not just create.
- Run `git push` only when the user explicitly authorizes it.
- Never touch `.github/workflows/` unless the task is a CI task.
- Do not add files outside the folder layout in DESIGN section 1 without asking.
- When uncertain about a statutory rule or an ambiguous requirement, stop and ask; do not pick an interpretation.

## 8. Code style
- TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- Small pure functions; no classes in `src/core/` except `AuditBuilder`.
- Name money variables with a unit suffix when ambiguous (`feePaise`, `rateBps`).
- Comments explain why and cite the rule id (`// R-103`), not what.
- UI: Tailwind utility classes, hairline borders, monospace numerals, no shadows or gradients, no decorative icons. Convert paise to display strings only in `src/ui/format/`.

## 9. Definition of done
1. Task acceptance gate in `docs/03-BUILD-PLAN.md` is met.
2. All commands in section 5 pass.
3. Every new requirement has a test mapped in `docs/TRACEABILITY.md`.
4. Final report lists: files changed, tests added, command outputs, anything uncertain, and any rule or vector you suspect is wrong.

## 10. Final report template

```
Task: T-0xx
Files changed:
Tests added:
Commands: typecheck PASS/FAIL | lint | test | test:invariants | build
Vectors passing:
Uncertainties / suspected spec issues:
Commit SHA(s):
```
