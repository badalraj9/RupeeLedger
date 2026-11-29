# RupeeLedger Codex Evidence Ledger

This ledger records how RupeeLedger moved through the eight lifecycle stages and how each Codex run contributed. The stage index gives judges a short path to the strongest evidence. The run log preserves the underlying record.

## Stage index

| Stage | What it covers | Progress summary | Evidence |
| --- | --- | --- | --- |
| 1. Understand | Problem, users, requirements, and statutory assumptions | The SRS records the household decisions in scope and the assumptions still requiring verification. | [SRS](01-SRS.md) |
| 2. Plan | Task breakdown, acceptance gates, scope cuts, and model choices | Separated scaffold verification, fixture validation, and solver verification in the build plan. | [Build plan](03-BUILD-PLAN.md), [E-001](#e-001--check-scaffold-prerequisites) |
| 3. Design | Architecture, calculation contracts, and the rupee-note visual direction | Documented the implemented artwork and workspace alongside the planned long-term gains demo. | [Design DNA](codex-evidence/prompts/design-dna.md), [E-004](#e-004--integrate-the-frame-and-mural), [E-005](#e-005--refine-the-workspace-against-the-reference) |
| 4. Build | Implementation of the calculation engines and interface | Refined the static rupee-note workspace against the visual reference, including the salary panel, frame, mural, and dock. | [E-002](#e-002--build-and-verify-the-static-scaffold), [E-003](#e-003--build-the-rupee-note-workspace-shell), [E-005](#e-005--refine-the-workspace-against-the-reference) |
| 5. Test | Exact vectors, property tests, and invariants | Seven scaffold and UI checks passed, and the purity and financial vector checks are pending. | [E-003](#e-003--build-the-rupee-note-workspace-shell), [E-005](#e-005--refine-the-workspace-against-the-reference) |
| 6. Review | Findings, statutory verification, and fixes | The browser review informed UI refinements, and formal code review and primary-source statutory verification are pending. | [E-005](#e-005--refine-the-workspace-against-the-reference), [SRS open items](01-SRS.md#10-open-items) |
| 7. Ship | Release, demo path, and verification of the shipped app | The static UI shell builds locally, and the judged demo and release are pending. | [Local run instructions](../README.md#run-locally), [Release plan](03-BUILD-PLAN.md#p8-review-and-ship-stages-6-7) |
| 8. Automate | CI, traceability, and repeatable checks | The five local checks run through one script, and CI and traceability automation are pending. | [Verification script](../scripts/verify.sh), [Automation plan](03-BUILD-PLAN.md#p9-automate-and-buffer-stage-8) |

## Recording rules

1. Append one run entry per Codex run for one build-plan task, including blocked and rejected runs. Use the next unused `E-NNN` ID. Record checks within that run's entry. If a task is retried in a separate run, give the retry a new entry and link the earlier one.
2. Record the exact model and reasoning effort when visible. Use `Unavailable` when the session does not expose a detail, `Pending` for work still in progress, and `N/A` when a field does not apply. Verification records actual commands and outcomes, including failures and checks that did not run.
3. Update only the stage index's **Progress summary** and **Evidence** cells as the work progresses. Keep each summary to one sentence and link the strongest entries or artifacts. An entry may be linked from multiple stages when it provides evidence for each one.
4. Append entries under **Run log** using the templates below. Fill in-progress fields as evidence arrives. After finalizing an entry, a pending commit reference may still be filled once the SHA is known. Append a dated correction for any other change. Keep the headings, stage order, table columns, templates, and existing IDs intact.

## Entry templates

Use `IN PROGRESS`, `ACCEPTED`, `REJECTED`, or `BLOCKED` for the verdict. Keep prompts, logs, screenshots, and review materials in linked artifacts when available.

```markdown
### E-NNN — Short task title

| Field | Record |
| --- | --- |
| Date (IST) | YYYY-MM-DD |
| Stage(s) | Stage number and name |
| Task | Build-plan ID and task title |
| Codex surface | Surface used |
| Model | Exact model name shown |
| Reasoning effort | Exact effort shown |
| Model and effort fit | Why the choice suited this work |
| Verdict | IN PROGRESS |
| Commit(s) | Pending |

**Outcome** — What changed, what was learned, or what blocked the run.

**Verification**

- Command or acceptance check — actual result.

**Evidence**

- Link to a prompt, log, screenshot, review, prior run, or other supporting artifact.
```

```markdown
### Correction to E-NNN (YYYY-MM-DD IST)

- Field or finding — corrected information, reason, and supporting evidence.
```

## Run log

### E-001 — Check scaffold prerequisites

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 4. Build |
| Task | T-001 — Next.js scaffold and guardrails |
| Codex surface | Codex desktop |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan calls for FAST and LOW for scaffold work. The session selections could not be verified. |
| Verdict | BLOCKED |
| Commit(s) | N/A |

**Outcome** — The scaffold is awaiting a decision on the App Router location and the initial invariant gate. The design places routes under `src/ui/app`, while Next.js expects `src/app` or `app`. The T-001 gate requires checks whose purity scanner and vector fixtures are scheduled for T-002 and T-003.

**Verification**

- `git status --short --branch` — confirmed the repository is on `main` with no commits.
- `node --version` and `npm --version` — reported v20.19.2 and 11.5.2.
- Build, lint, typecheck, tests, and invariant checks — did not run because the scaffold has not been created.

**Evidence**

- [Design §1](02-DESIGN.md#1-architecture), [Build plan §2](03-BUILD-PLAN.md#2-phases-tasks-effort-gates), and [required commands](../AGENTS.md#5-required-commands-run-all-before-declaring-done).
- [Next.js App Router folder conventions](https://nextjs.org/docs/app/api-reference/file-conventions/src-folder).

### E-002 — Build and verify the static scaffold

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 4. Build, 5. Test |
| Task | T-001 — Next.js scaffold and guardrails |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW for standard scaffold work. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `e5dc4d3973f5230628512ba77a0f1ec503a390d3` |

**Outcome** — The user approved the route and gate corrections identified in [E-001](#e-001--check-scaffold-prerequisites). Used Create Next App to generate the baseline, then configured RupeeLedger for static export, strict TypeScript, Tailwind, and Vitest. A Turbopack CSS-worker failure persisted outside the Windows sandbox, so the scaffold uses Next.js with Webpack and Tailwind's PostCSS plugin. Committed locally on `main`. The interface artwork and calculation engines remain scheduled for later tasks.

**Verification**

- `npm run typecheck` — passed. Next.js generated route types and TypeScript reported no errors.
- `npm run lint` — passed with zero warnings.
- `npm run test` — passed. One test file, two tests.
- `npm run test:invariants` — passed. Both scaffold invariants passed. The purity scanner and 15 vector fixtures are scheduled for T-002 and T-003.
- `npm run build` — passed with Webpack. Next.js generated static content for `/` and `/_not-found`.
- Static smoke check — `out/index.html` contained RupeeLedger, the tax disclaimer, and a compiled stylesheet reference.
- The first sandboxed verification failed because Vitest could not rename temporary files. Vitest passed outside the sandbox. The Next.js build passed after switching to Webpack.

**Evidence**

- [Verification script](../scripts/verify.sh) and [scaffold tests](../tests/invariants/scaffold.test.ts).
- [Next.js Webpack flags](https://nextjs.org/docs/app/api-reference/cli/next) and [Tailwind's Next.js integration](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

### E-003 — Build the rupee-note workspace shell

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and in-app browser |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to layout work. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `e5ca69d2f3df473048db2a390f070e10258c5b03` |

**Outcome** — Applied the user-supplied rupee-note design to the static workspace shell. Added the two-column desktop layout, mobile stacking, bottom dock, local rosette, and accessible Panel, Stat, Table, and TraceTree primitives. The calculator engine and unbuilt dock destinations remain unavailable at this stage.

**Verification**

- `npm run typecheck`, `npm run lint`, and `npm run build` — passed. The static export included the local favicon.
- `npm run test` and `npm run test:invariants` — passed. Two files, seven tests, including five new workspace tests.
- Local browser — checked the desktop layout at 1280 px and the mobile layout at 390 px and 320 px. The dock fit without horizontal overflow, and the rosette loaded.

**Evidence**

- [UI specification](02-DESIGN.md#4-ui-specification-rupee-note-workspace), [design DNA](codex-evidence/prompts/design-dna.md), and [workspace tests](../tests/invariants/workspace.test.tsx).

### E-004 — Integrate the frame and mural

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and in-app browser |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to layout work. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `c2d5aa2a2085f19762a20f213f9275847efa0594` |

**Outcome** — Integrated the replacement frame and street mural supplied by the user. The desktop frame uses sliced corners and edges. The result panel uses separate desktop and mobile WebP sizes generated from the same mural. Adjusted the paper blend after finding a visible seam in the first browser check.

**Verification**

- `npm run typecheck`, `npm run lint`, and `npm run build` — passed.
- `npm run test` and `npm run test:invariants` — passed. Two files, seven tests in each run.
- Static export — contained the frame and both mural sizes.
- Local browser — verified the desktop frame and mural at a 1280 px viewport and the mobile mural at a 390 px viewport. The dock fit and neither view had horizontal overflow.

**Evidence**

- [Artwork exports](../public/art), [artwork styles](../src/app/globals.css), and [workspace shell run](#e-003--build-the-rupee-note-workspace-shell).

### E-005 — Refine the workspace against the reference

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and in-app browser |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW to layout work. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `4b6040f30037f79576e966ecfddf8ef3302b7cba` |

**Outcome** — Increased the frame contrast and corner size, extended the mural down and right behind the result, separated the salary display from the expandable household sections, and increased the desktop dock size. The workspace communicates that tax calculations are unavailable. Presets, import/export, and engine-backed inputs and results remain scheduled for later tasks.

**Verification**

- `npm run typecheck`, `npm run lint`, and `npm run build` — passed.
- `npm run test` and `npm run test:invariants` — passed. Two files and seven tests in each run.
- Local browser — the desktop workspace fit within a 1280 × 820 viewport without scrolling. The dock remained visible with no horizontal overflow at 390 px and 320 px. Enter opened and closed the Capital gains disclosure.

**Evidence**

- [Workspace page](../src/app/page.tsx), [layout styles](../src/app/globals.css), and [artwork integration](#e-004--integrate-the-frame-and-mural).

### E-006 — Reconcile documentation with current progress

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 3. Design |
| Task | T-040 — Documentation closeout for the workspace shell |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | Low effort suits a documentation reconciliation against existing commits and check output. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `3d8655bed049da63b1b17a09f12460f7acb2381c` |

**Outcome** — Updated the project status, documented the artwork in use, and replaced fixed evidence ranges in the build plan with task-based references. Filled the eight-stage index with verified progress and pending work. The calculator engines, financial vectors, formal review, CI, and public release remain pending.

**Verification**

- Checked 46 local documentation links and heading references before appending this record.
- `npm run typecheck`, `npm run lint`, and `npm run build` — passed.
- `npm run test` and `npm run test:invariants` — passed. Two files and seven tests in each run.

**Evidence**

- [Current project status](../README.md), [evidence mapping](03-BUILD-PLAN.md#4-evidence-mapping-to-the-rubric), and [artwork in use](codex-evidence/prompts/design-dna.md#artwork-in-the-current-build).
