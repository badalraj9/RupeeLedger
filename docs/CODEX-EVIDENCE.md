# RupeeLedger Codex Evidence Ledger

This ledger records how RupeeLedger moved through the eight lifecycle stages and how each Codex run contributed. The stage index gives judges a short path to the strongest evidence. The run log preserves the underlying record.

## Stage index

| Stage | What it covers | Progress summary | Evidence |
| --- | --- | --- | --- |
| 1. Understand | Problem, users, requirements, and statutory assumptions | The SRS records the household decisions in scope and the assumptions still requiring verification. | [SRS](01-SRS.md) |
| 2. Plan | Task breakdown, acceptance gates, scope cuts, and model choices | Added root `BUILD.md` as the engine progress tracker and recorded the primary-verified cess parameter after user authorization. | [E-023](#e-023--implement-new-regime-tax-engine), [E-020](#e-020--add-engine-build-tracker), [BUILD.md](../BUILD.md) |
| 3. Design | Architecture, calculation contracts, and the rupee-note visual direction | Styled the household disclosures as bound-paper ledger tabs with clearance above the engraved border. | [Design DNA](codex-evidence/prompts/design-dna.md), [E-012](#e-012--quiet-the-estimate-and-disclaimer), [E-013](#e-013--style-household-disclosures-as-ledger-tabs) |
| 4. Build | Implementation of the calculation engines and interface | Implemented tax, FIFO harvest and T-060 through T-063 debt engines, T-041's Indian-grouped paise formatter, and T-070's five bundled sample presets and validating loader; T-024 remains Cloud-blocked. | [E-049](#e-049--add-the-indian-grouped-paise-display-formatter), [E-042](#e-042--add-five-validated-sample-presets), [E-041](#e-041--implement-multi-loan-avalanche-and-snowball), [E-040](#e-040--compare-common-horizon-debt-scenarios) |
| 5. Test | Exact vectors, property tests, and invariants | All five presets load and compute through their engines, and the complete suite passes 307 tests across 29 files, including exact formatter cases and 46 preset validation and integration cases, with purity scans covering 21 core files. | [E-049](#e-049--add-the-indian-grouped-paise-display-formatter), [E-042](#e-042--add-five-validated-sample-presets), [E-041](#e-041--implement-multi-loan-avalanche-and-snowball), [E-040](#e-040--compare-common-horizon-debt-scenarios) |
| 6. Review | Findings, statutory verification, and fixes | T-080's full-core review and triage is complete with six open implementation findings; golden approval, Claude HIGH-diff reviews, statutory verification and coverage measurement remain outstanding. | [E-044](#e-044--review-the-complete-core-diff-and-triage-findings), [E-043](#e-043--prepare-preset-golden-candidates-for-required-review), [SRS open items](01-SRS.md#10-open-items) |
| 7. Ship | Release, demo path, and verification of the shipped app | The static UI shell builds locally, and the judged demo and release are pending. | [Local run instructions](../README.md#run-locally), [Release plan](03-BUILD-PLAN.md#p8-review-and-ship-stages-6-7) |
| 8. Automate | CI, traceability, and repeatable checks | T-090 has a verified green-main run, T-091's strict checker now reports four real mapping gaps after R-406's formatter tests closed one, and T-092's weekly freshness reminder workflow is locally validated and committed. | [E-048](#e-048--validate-the-parameter-freshness-reminder-workflow), [E-047](#e-047--enforce-requirement-traceability-and-vector-count), [E-046](#e-046--verify-green-ci-on-main) |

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
| Commit(s) | `502949e` — blocker evidence record; no acceptance commit |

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

### E-007 — Polish the rupee-note workspace

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell, in-app browser, and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to visual layout and UI states. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `e6ebef5a888126736a6c6fe55c64251fd78f6700` |

**Outcome** — Compared the live checkpoint at `036c121` with the supplied reference before editing. Strengthened the wordmark and estimate, adjusted the rupee glyph and tabular figures, and rebalanced the bordered household panel against the framed mural. Added visible interaction states and native disclosure transitions, and carried the engraved frame and centered dock into the mobile layout. The shell still labels the salary and estimate as unavailable.

**Verification**

- `npm run typecheck` — passed. Next.js generated route types and TypeScript reported no errors.
- `npm run lint` — passed with zero warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and eight tests per command, including the new shell test for the disclaimer, single dock, and unavailable states. Financial vectors are scheduled separately.
- `npm run build` — passed. Next.js 16.4.6 with Webpack generated the static `/` and `/_not-found` routes.
- Initial sandboxed Vitest and build commands hit Windows `EPERM` errors on temporary renames and output-directory creation. Reruns passed outside the sandbox.
- Chromium — inspected the final static export at 1280 × 820, 390 × 844, and 320 × 640. Desktop fit without scrolling. Neither mobile viewport had horizontal overflow. The estimate status stayed above the dock at all three sizes, and the final disclosure and its open content stayed reachable.
- Keyboard and motion — verified focus outlines, Tab order, Enter and Space toggles, and the active Tax link. Checked pointer hover and press in the desktop viewport. The disclosure animated closed with motion enabled and toggled immediately with reduced motion enabled.

**Evidence**

- [Workspace styles](../src/app/globals.css), [workspace invariants](../tests/invariants/workspace.test.tsx), [UI traceability](TRACEABILITY.md), and [prior reference pass](#e-005--refine-the-workspace-against-the-reference).

### E-008 — Engrave the household card and refine the dock

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to UI refinement. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `4fb7ea8aa20c82739094362d5f2b1c68fc062708` |

**Outcome** — Reused the engraved perimeter art inside the household card, added a double-ruled salary block, and bundled Laila Semibold with its license. The dock's active Tax droplet follows the pointer within the link and compresses on press using a damped spring. The rail and labels stay fixed. Tax is the only live destination, so the current build demonstrates motion on that link.

**Verification**

- `npm run typecheck` — passed. Route types generated and TypeScript reported no errors.
- `npm run lint` — passed with zero warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and ten tests per command. Added checks for spring frame subdivision, velocity continuity, and settling, and verified a single hidden droplet in the markup. Financial vectors are scheduled separately.
- `npm run build` — passed. Next.js 16.4.6 with Webpack generated the static `/` and `/_not-found` routes.
- Chromium — inspected the production export at 1280 × 820, 390 × 844, and 320 × 640. The local font loaded, there was no horizontal overflow, and keyboard focus remained visible. Desktop rendered without scrolling.
- Dock interaction — verified pointer movement on desktop, press compression on desktop and touch, exact return to rest, fixed rail and link geometry, and reduced motion at all three viewports. The initial settling check caught a residual stretch, which was corrected before the final run.

**Evidence**

- [Household styles](../src/app/globals.css), [dock component](../src/ui/components/WorkspaceDock.tsx), [spring tests](../tests/invariants/workspace.test.tsx), and [Laila upstream](https://github.com/google/fonts/tree/main/ofl/laila).

### E-009 — Give the household card a paper finish

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to UI refinement. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `c94f012c6dc80ec2970c12be7165bb6f745fc8f6` |

**Outcome** — Styled the household card as layered ivory stationery with an exposed paper edge and recessed salary inset. The treatment uses solid surfaces and directional border colors within the existing card bounds.

**Verification**

- `npm run typecheck` — passed. Next.js generated route types and TypeScript reported no errors.
- `npm run lint` — passed with zero warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and eleven tests in each run. Added a check that only the household card opts into the engraved treatment.
- `npm run build` — passed. Next.js 16.4.6 with Webpack generated the static `/` and `/_not-found` routes.
- Chromium — compared screenshots against the previous checkpoint at 1280 × 820, 390 × 844, and 320 × 640. Pixels outside the card matched at all three sizes. Verified no horizontal overflow and confirmed that Tab focuses a disclosure and Enter opens it.

**Evidence**

- [Card styles](../src/app/globals.css), [workspace invariant](../tests/invariants/workspace.test.tsx), and [UI traceability](TRACEABILITY.md).

### E-010 — Make the glass droplet travel between views

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to UI layout and presentation. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `9941554584065eb9b812e8e507d79d52e0e925d9` |

**Outcome** — Made the droplet untinted and translucent and kept one droplet mounted as the spring moves its position and width between tabs. Harvest, Debt, and Audit now have statically exported pages that say “Yet to be made.” Native history changes switch the workspace in place, preserving the dock and avoiding route fetches after load.

**Verification**

- `npm run typecheck` and `npm run lint` — passed with no errors or warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and twelve tests per command, including assertions for four links, one active state, one droplet, and the three static route parameters.
- `npm run build` — passed. Next.js 16.4.6 with Webpack exported `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- Chromium — at 1280 × 820, 390 × 844, and 320 × 640, verified direct entry to Audit, labeled status pages, keyboard activation, Back and Forward, an intermediate spring position between links, exact reuse of the droplet node, and fixed rail bounds.
- Reduced motion snapped the droplet to the selected link. Navigation from a direct Audit entry across all four views made zero requests after initial load in all three viewports.

**Evidence**

- [Dock styles](../src/app/globals.css), [workspace navigation](../src/ui/components/WorkspaceDock.tsx), [droplet motion](../src/ui/components/useDockDroplet.ts), [workspace invariants](../tests/invariants/workspace.test.tsx), and [UI traceability](TRACEABILITY.md).

### E-011 — Raise the dock and refract the glass droplet

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to UI layout and presentation. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `a59f3e2185171c702997f06709d00a5ccdfb6821` |

**Outcome** — Removed active and hover underlines from the dock, raised its layered rail above the engraved perimeter on desktop, and used a local displacement map to refract rail detail through the moving droplet. Addressed the annotated workspace areas with a centered tax-year plate, ruled salary and disclosure rows, and a stamped notice for the unavailable estimate.

**Verification**

- `npm run typecheck` and `npm run lint` — passed with no errors or warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and thirteen tests per command, including a check that the dock mounts one refraction filter with a local map.
- `npm run build` — passed. Next.js 16.4.6 with Webpack exported `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- Chromium — at 1280 × 820, the annotated 986 × 678, 390 × 844, and 320 × 640, verified no dock underlines, visible keyboard focus, spring travel, reduced motion, no horizontal overflow, and zero post-load requests while switching views.
- Compared the rendered lens with a blur-only control at each width and observed displaced rail pixels. The rail bottom had 44 px clearance on desktop and 20 px or 16 px on mobile, and the estimate notice stayed clear of the rail. Verified the centered desktop header plate and visible salary status.

**Evidence**

- [Workspace styles](../src/app/globals.css), [dock filter](../src/ui/components/WorkspaceDock.tsx), [workspace invariants](../tests/invariants/workspace.test.tsx), [UI traceability](TRACEABILITY.md), and [Filter Effects displacement map](https://www.w3.org/TR/filter-effects-1/#feDisplacementMapElement).

### E-012 — Quiet the estimate and disclaimer

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to focused visual adjustments. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `dc63d566c8bd60bd6871aa7455a74d7f255126ee` |

**Outcome** — Replaced the estimate plate with a single visible “Estimate unavailable” caption. Removed the disclaimer badge styling and kept the required wording in the header on all views. Raised the dock by 4 px at each breakpoint.

**Verification**

- `npm run typecheck` and `npm run lint` — passed. Route types generated, and TypeScript and ESLint reported no errors or warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and thirteen tests per command, including the updated assertion for one visible estimate caption.
- `npm run build` — passed with Next.js 16.4.6 and Webpack. Exported `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- Chromium — at 1280 × 820, the annotated 986 × 678, 390 × 844, and 320 × 640, verified plain captions, the disclaimer on all four views, no horizontal overflow, keyboard navigation, and no requests while switching views. The dock bottom clearance was 48 px at both desktop sizes, 24 px at 390 px, and 20 px at 320 px.

**Evidence**

- [Tax view](../src/app/page.tsx), [shared header](../src/app/layout.tsx), [dock styles](../src/app/globals.css), [workspace invariants](../tests/invariants/workspace.test.tsx), and [UI traceability](TRACEABILITY.md).

### E-013 — Style household disclosures as ledger tabs

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 3. Design, 4. Build, 5. Test |
| Task | T-040 — Tailwind tokens and terminal primitives |
| Codex surface | Codex desktop with shell and Chromium viewport checks |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The build plan assigns FAST and LOW to focused visual adjustments. The actual picker values could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `371d6b9b6168d70cb238fa9418a934e22f96a810` |

**Outcome** — Styled Capital gains and Deductions and other income as separate paper tabs with double rules and circular plus/minus state marks. Moved the pair upward by reducing the gap above it and increasing the inset below it so the lower tab clears the engraved frame.

**Verification**

- `npm run typecheck` and `npm run lint` — passed. Route types generated, with no errors or warnings.
- `npm run test` and `npm run test:invariants` — passed. Two files and fourteen tests per command, including the new check for both native summaries and their visually rendered state marks.
- `npm run build` — passed with Next.js 16.4.6 and Webpack. Exported `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- Chromium — at the annotated 986 × 678, 1280 × 820, 390 × 844, and 320 × 640, verified clearance from the lower engraving and dock, readable labels, named native disclosures, visible focus, keyboard and pointer activation, plus/minus states, and reduced motion. The disclosure interactions made zero requests after load.

**Evidence**

- [Disclosure markup](../src/ui/components/terminal.tsx), [tab styles](../src/app/globals.css), [Tax view](../src/app/page.tsx), [workspace invariants](../tests/invariants/workspace.test.tsx), and [UI traceability](TRACEABILITY.md).

### E-014 — Add core types, audit builder, and serializer

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-010 — `types.ts`, `AuditBuilder`, `serialize` |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and MEDIUM to typed plumbing and deterministic serialization. The actual picker selections could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `aa36a29bd8dbdc961e7c76bbb6bce5c9d1f1e7e6` |

**Outcome** — Added the shared client-side domain and result types, an audit builder that preserves append order and copies step data at its boundaries, and canonical JSON serialization that sorts object keys recursively and represents `bigint` values as decimal strings. Mapped R-005 and R-006 to tests. Tax, harvest, and debt solvers remain separate planned tasks.

**Verification**

- `npm run typecheck` — the PowerShell script-policy entry failed before execution; `npm.cmd run typecheck` passed and generated route types with no TypeScript errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 3 files and 17 tests.
- `npm.cmd run test:invariants` — passed, 2 files and 14 tests.
- `npm.cmd run build` — passed; Next.js 16.4.6 generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- T-010 acceptance gate — types compile and serializer determinism tests pass.
- TV-01..TV-15 fixture validation — not run; vector files and the T-002 purity scanner are not present yet.

**Evidence**

- [Core types](../src/core/types.ts), [audit builder and serializer](../src/core/audit/), [tests](../tests/core/audit.test.ts), and [traceability](TRACEABILITY.md).

### E-015 — Implement half-even and rate arithmetic

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-011 — `divRoundHalfEven`, `applyBps`, `applyPpm` |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to rounding because errors propagate into every calculation. The actual picker selections could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `4ec8c0c0d8e2a7397b42818a4caa4f49e1c47db8` |

**Outcome** — Implemented symmetric half-even division for signed numerators and denominators, a named `DivisionByZero` error, and basis-point and parts-per-million application through the shared rounding helper. Added fixed-seed properties with 10,000 cases each and installed `fast-check` as a development dependency.

**Verification**

- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 4 files and 31 tests, including the two 10,000-case properties.
- `npm.cmd run test:invariants` — passed, 2 files and 14 tests.
- `npm.cmd run build` — passed; Next.js 16.4.6 generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- `npm.cmd install --save-dev fast-check` — the sandboxed registry request failed with EACCES; the approved elevated retry installed the dependency successfully, with zero reported vulnerabilities.
- T-011 acceptance gate — tie cases, negative operands, zero denominator, and fixed-seed 10,000-case properties pass.

**Evidence**

- [Rounding helper](../src/core/math/round.ts), [rate helpers](../src/core/math/rate.ts), [math tests](../tests/core/math.test.ts), and [traceability](TRACEABILITY.md).

### E-016 — Implement civil-date arithmetic

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-012 — `civil.ts` day counts, month addition, and leap-year handling |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to calendar boundary logic. The actual picker selections could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `f8b5017377729d8bbe9c0b4e27d577fbf82e1976` |

**Outcome** — Added pure ISO civil-date validation, day indices, signed day differences, strict date ordering, and month addition with target-month clamping. All integer division goes through `divRoundHalfEven` with a floor correction for calendar eras and month indices.

**Verification**

- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 5 files and 43 tests.
- `npm.cmd run test:invariants` — passed, 2 files and 14 tests.
- `npm.cmd run build` — passed; Next.js 16.4.6 generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- T-012 acceptance gate — known leap and non-leap day counts pass; 2024-02-29 plus 12 months clamps to 2025-02-28.

**Evidence**

- [Civil date module](../src/core/date/civil.ts), [civil date tests](../tests/core/civil.test.ts), and [traceability](TRACEABILITY.md).

### E-017 — Add statutory parameter data

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-013 — Statutory parameters as data with SPR ids and statuses |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and MEDIUM to transcription from the SRS register. The actual picker selections could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `0fc810cf4614b5415f23b7fd07ef2cd7cc688bd5`, `d70597def39cc7fec4e2e7a702a814bead1d8c20` |

**Outcome** — Added all twelve SPR rows as typed client-side data with IDs, source statuses, and `verified` flags. Statutory amounts use paise and rates use basis points. No sub-section citations are stored for SPR-03; SPR-11 has no invented friction rates because the SRS requires a user-supplied table.

**Verification**

- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 6 files and 46 tests.
- `npm.cmd run test:invariants` — passed, 2 files and 14 tests.
- `npm.cmd run build` — passed; Next.js 16.4.6 generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- T-013 acceptance gate — all twelve SPR IDs and statuses match the SRS register; exact value tests pass.

**Evidence**

- [Parameter register data](../src/core/params/index.ts), [parameter tests](../tests/core/params.test.ts), and [traceability](TRACEABILITY.md).

### E-018 — Add core purity scanning

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 5. Test |
| Task | T-002 — `check-core-purity.mjs` banned-token scan and tests |
| Codex surface | Codex desktop with shell |
| Model | Unavailable |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and MEDIUM to a focused guardrail task. The actual picker selections could not be verified. |
| Verdict | ACCEPTED |
| Commit(s) | `429bc460e9565aede5338cb1765f69a23f62aa2f` |

**Outcome** — Added a deterministic scanner for banned core tokens, runtime APIs, and restricted imports, plus invariant tests for clean input and injected numeric, clock, dynamic type-escape, framework, platform, and app-layer imports. Wired the scan into `test:invariants`. Initial scans caught a section-reference false positive and numeric text in a parameter status; the comment and matcher were refined. A first typecheck caught missing test annotations, which were added. No frontend files were changed.

**Verification**

- Initial `node scripts/check-core-purity.mjs` — failed on a false positive for a section reference in a comment; corrected before acceptance.
- Intermediate broad numeric-token scan — flagged `number` in SPR status strings; narrowed matching to TypeScript type syntax and verified the parameter data passes.
- Initial `npm.cmd run typecheck` — failed on implicit test parameter types; added explicit string types.
- `node scripts/check-core-purity.mjs` — passed, 7 core source files scanned.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 7 files and 50 tests.
- `npm.cmd run test:invariants` — passed, scanner clean and 3 files with 18 tests.
- `npm.cmd run build` — passed; Next.js 16.4.6 generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- T-002 acceptance gate — injected numeric type, clock API, dynamic type escape, framework import, platform import, and app-layer import each cause the scanner to fail.

**Evidence**

- [Purity scanner](../scripts/check-core-purity.mjs), [scanner invariant tests](../tests/invariants/core-purity.test.ts), [invariant command](../package.json), and [traceability](TRACEABILITY.md).

### Correction to E-017 (2026-11-29 IST)

- Project status — Updated [README.md](../README.md) to reflect completion of T-010–T-013 and accurately list the remaining scanner, fixture, and solver work. The parameter implementation and verification results are unchanged; the README update is commit `d70597def39cc7fec4e2e7a702a814bead1d8c20`.

### E-019 — Transcribe and validate mandatory vectors

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 5. Test |
| Task | T-003 — TV-01..TV-15 paise-string fixtures and loader |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW to mechanical transcription; GPT-6 was available for exact fixture and schema work, while the effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `79a7aee` |

**Outcome** — Added all 15 SRS vector fixtures and a test-support loader with exact file, schema, integer-string, family, and ISO-date validation. Added invariant checks for the vector count, every tax input/intermediate/total, FIFO inputs and lot results, and ACT/365 inputs and interest. Updated traceability and the README. No frontend files were changed.

**Verification**

- `npm.cmd run typecheck` — passed.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test -- tests/invariants/vector-fixtures.test.ts` — passed, 1 file and 4 tests.
- `npm.cmd run test` — passed, 8 files and 54 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 7 source files, and 4 files with 22 invariant tests passed.
- `npm.cmd run build` — passed; Next.js generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- T-003 acceptance gate — exactly 15 fixtures exist; IDs and family schemas validate, with SRS totals and FIFO/ACT/365 expected values covered by tests.

**Evidence**

- [SRS mandatory vectors](01-SRS.md#8-mandatory-test-vectors), [vector loader](../src/tests-support/vector-loader.ts), [vector fixtures](../tests/vectors), [fixture invariants](../tests/invariants/vector-fixtures.test.ts), and [traceability](TRACEABILITY.md).

### Correction to E-019 (2026-11-29 IST)

- Continuation boundary — The user stopped work after T-003 and requested a handoff note. The approved batch is closed, and no subsequent task batch is authorized. Preserve the explicit engine-only scope: do not modify frontend files during future work; wait for user approval before starting another batch.

### E-020 — Add engine build tracker

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan |
| Task | DOC-001 — User-directed root build tracker and agent checkbox rule (support documentation; no build-plan task changed) |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | Documentation work benefits from careful transcription of the approved task IDs, estimates, gates, and scope; the session did not expose an effort selection. |
| Verdict | ACCEPTED |
| Commit(s) | `9590a7c` |

**Outcome** — Created root `BUILD.md` with completed checkboxes, the 23-task engine/non-frontend estimate, dependency notes, and explicit frontend exclusions. Added an `AGENTS.md` rule that agents update only their current task checkbox after its gate, required checks, and commit pass. Left `docs/03-BUILD-PLAN.md` unchanged.

**Verification**

- `git diff --check` — passed.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 8 files and 54 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 7 source files, and 4 files with 22 invariant tests passed.
- `npm.cmd run build` — passed; Next.js generated static `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit` routes.
- No application tests were added; this run changed documentation only.

**Evidence**

- [Root build tracker](../BUILD.md), [agent workflow rules](../AGENTS.md), [authoritative build plan](03-BUILD-PLAN.md), and [SRS](01-SRS.md).

### E-021 — Implement new-regime slab tax

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-020 — `slabTaxNew` and cumulative slab-top tests |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to slab arithmetic because boundary errors propagate; the effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `8e90f5e` |

**Outcome** — Added pure `slabTaxNew` logic that reads its bands from SPR-01 and applies rates through `applyBps`. Added exact tests for all six cumulative slab tops, five interior values, and income above the final threshold. Updated R-101 traceability. No frontend files were changed.

**Verification**

- Official statutory check — the Income-tax Act 2025 section 202 table and Finance Act 2026 memorandum match the SRS slab bands.
- `npm.cmd run test -- tests/core/tax-slabs.test.ts` — passed, 1 file and 12 tests.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 9 files and 66 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 8 source files, and 4 files with 22 invariant tests passed.
- Initial sandboxed `npm.cmd run build` — failed with `EPERM` creating a Next.js `.next` route directory; elevated retry passed and generated `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- T-020 acceptance gate — exact cumulative tax values at 4L, 8L, 12L, 16L, 20L, and 24L pass; the final 30% band is also tested above 24L.

**Evidence**

- [SRS §3.2](01-SRS.md#32-slab-function), [SPR-01 data](../src/core/params/index.ts), [slab implementation](../src/core/tax/slabs.ts), [slab tests](../tests/core/tax-slabs.test.ts), [Income-tax Act 2025 section 202](https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-202-78), and [Finance Act 2026 memorandum](https://www.indiabudget.gov.in/doc/memo.pdf).

### E-022 — Log T-021 cess parameter blocker

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 4. Build |
| Task | T-021 — NEW `computeTax` |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to statutory tax logic; the effort selection was not exposed. |
| Verdict | BLOCKED |
| Commit(s) | `cea3a7d` |

**Outcome** — No implementation files were changed. SRS §3.5 requires 4% cess (`400` basis points), but SRS §0 has no cess register row and `src/core/params/index.ts` exposes no cess parameter. AGENTS.md INV-06 prohibits hardcoding statutory rates. T-021 and its BUILD.md checkbox remain blocked until the architect authorizes a register entry and status.

**Verification**

- Inspected SRS §§0 and 3.5, `src/core/params/index.ts`, and AGENTS.md INV-06; the missing cess parameter is confirmed.
- Required code checks were not run because implementation did not begin.
- No frontend files were changed.

**Evidence**

- [SRS statutory register](01-SRS.md#0-statutory-parameters-register), [SRS tax calculation §3.5](01-SRS.md#35-cess-and-total), [statutory parameter data](../src/core/params/index.ts), and [agent invariants](../AGENTS.md#3-non-negotiable-invariants).

### Correction to E-022 (2026-11-29 IST)

- The user authorized appending the missing cess parameter to the statutory register. The official Finance Act, 2026, section 3 confirms a 4% cess on income-tax plus applicable surcharge. T-021 was retried and accepted as E-023; its implementation commit is `cb72811`.

### E-023 — Implement new-regime tax engine

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-29 |
| Stage(s) | 2. Plan, 4. Build, 5. Test, 6. Review |
| Task | T-021 — NEW `computeTax` |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to statutory tax logic; the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `cb72811` |

**Outcome** — Added pure NEW-regime `computeTax` with standard deduction, the SPR-07 employer NPS cap, equity special-rate tax, total-income rebate, slab-only marginal relief, cess, effective rate, stable summary audit data, and explicit unsupported results for surcharge, statutory rounding, and unimplemented regimes. Appended primary-verified SPR-13 (400 bps) to the SRS and parameter data. Added exact tests for TV-01..TV-06, TV-08, and TV-10..TV-13, plus unsupported-mode checks. No frontend files were changed.

**Verification**

- Official primary source — the [Finance Act, 2026, section 3](https://egazette.gov.in/WriteReadData/2026/271439.pdf) confirms the 4% cess on income-tax plus applicable surcharge for TY 2026-27.
- `npm.cmd run test -- tests/core/tax-compute.test.ts tests/core/params.test.ts` — passed, 2 files and 18 tests.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 10 files and 81 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 9 source files, and 4 files with 22 invariant tests passed.
- Initial sandboxed `npm.cmd run build` — failed with `EPERM` creating a `.next` route directory; elevated retry passed and generated `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` and `git diff --cached --check` — passed.
- T-021 acceptance gate — all 11 required vectors pass at exact paise totals and expected intermediates; T-021 is checked in `BUILD.md` after implementation commit `cb72811`.

**Evidence**

- [SRS statutory register](01-SRS.md#0-statutory-parameters-register), [parameter data](../src/core/params/index.ts), [tax engine](../src/core/tax/compute.ts), [tax vector tests](../tests/core/tax-compute.test.ts), and [traceability](TRACEABILITY.md).

### E-024 — Add detailed new-regime tax audit steps

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test, 6. Review |
| Task | T-022 — Audit steps for every tax sub-calculation with rule IDs |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and MEDIUM to tax audit traceability; the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `0b3c12a` |

**Outcome** — Replaced the single NEW-regime summary step with an ordered 18-step trace covering deductions, taxable income, gains, slabs, rebate, marginal relief, surcharge state, cess, total tax, and effective rate. Each step carries an SRS rule or SPR ID. Unverified parameter use is marked false and section references are omitted for unverified steps. Added a snapshot for representative rebate, relief, NPS, and special-rate cases; all 11 T-021 vectors still assert exact totals and intermediates. No frontend files were changed.

**Verification**

- `npm.cmd run test -- tests/core/tax-compute.test.ts -u` — passed, 1 file and 17 tests; one snapshot updated.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 10 files and 83 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 9 source files, and 4 files with 22 invariant tests passed.
- Initial sandboxed `npm.cmd run build` — failed with `EPERM` creating a `.next` route directory; elevated retry passed and generated `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` and `git diff --cached --check` — passed.
- T-022 acceptance gate — each successful tax result has the same 18 ordered, rule-linked steps; the snapshot covers five representative rebate, relief, NPS, STCG, and LTCG cases. No frontend files changed.

**Evidence**

- [Tax engine](../src/core/tax/compute.ts), [tax tests](../tests/core/tax-compute.test.ts), [audit snapshots](../tests/core/__snapshots__/tax-compute.test.ts.snap), and [traceability](TRACEABILITY.md).

### E-025 — Add tax engine properties

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-023 — Slab monotonicity, relief continuity, and cess identity properties |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to properties that expose boundary defects; the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `e836522` |

**Outcome** — Added three fixed-seed fast-check properties with 5,000 cases each: slab tax monotonicity, local total-tax continuity around the marginal-relief endpoint, and cess plus total-tax identity across generated normal income and equity gains. Added the R-101/R-103 traceability mapping. No frontend files were changed.

**Verification**

- `npm.cmd run test -- tests/core/tax-properties.test.ts` — passed, 1 file and 3 properties, each with 5,000 cases (seed `23023`).
- Initial `npm.cmd run typecheck` — failed with TS2322 because the relief search bounds inferred a literal paise type; annotated both as `Paise` and reran successfully.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 11 files and 86 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 9 source files, and 4 files with 22 invariant tests passed.
- Initial sandboxed `npm.cmd run build` — failed with `EPERM` creating the `.next` output for the `[view]` route; elevated retry passed and generated `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` and `git diff --cached --check` — passed.
- T-023 acceptance gate — all three named properties pass 5,000 fixed-seed cases each; T-023 is checked in `BUILD.md` after implementation commit `e836522`.

**Evidence**

- [Tax property tests](../tests/core/tax-properties.test.ts), [tax engine](../src/core/tax/compute.ts), [slab engine](../src/core/tax/slabs.ts), and [traceability](TRACEABILITY.md).

### E-026 — Record T-024 Cloud validation blocker

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test, 6. Review |
| Task | T-024 — Independent re-derivation of tax vectors |
| Codex surface | Codex desktop local session; required Cloud surface unavailable |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to independent tax-vector re-derivation; GPT-6 is the model shown, but the effort and Cloud runtime could not be verified. |
| Verdict | BLOCKED |
| Commit(s) | `5f6077f` — blocker evidence record; no acceptance commit |

**Outcome** — No scratch re-derivation was run: T-024 explicitly requires a Cloud task, and this session exposes local Codex tools but no Cloud execution surface. The independent comparison and zero-diff gate remain outstanding. No implementation or frontend files were changed, and T-024 remains unchecked in `BUILD.md`.

**Verification**

- T-024 surface availability check — blocked; the enabled tools expose local shell and Codex thread management but no Cloud task execution.
- Required code checks — did not run because the required Cloud execution surface is unavailable and no code was changed.
- `git status --short --branch` — `main`; only the pre-existing untracked `asset/` directory was present before this evidence update.

**Evidence**

- [Build plan T-024](03-BUILD-PLAN.md#p2-new-regime-tax-engine), [T-024 tracker item](../BUILD.md), and [existing tax vectors](../tests/vectors/).

### E-027 — Implement old-regime tax calculation

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test, 6. Review |
| Task | T-030 — Old-regime slabs, HRA, deduction caps, age bands, and rebate |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to interacting statutory tax rules; GPT-6 is the model shown, but the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `b31eee1` |

**Outcome** — Added age-band old-regime slabs and an OLD branch in `computeTax`, including the old standard deduction, HRA formula and floor, s.123 and home-loan caps, the user-capped s.126 input, the SPR-07 employer NPS cap, rebate on slab tax only, equity special tax, cess, and an ordered audit trace. Added exact TV-07, slab, HRA, deduction-cap, rebate, verification-status, and snapshot tests, plus the R-106 traceability row. The existing `TaxInput` contains only `sec126`, so the engine treats it as the user-entered capped amount. No frontend files changed. Claude review of this HIGH diff and SRS O-1 statutory verification remain pending.

**Verification**

- `npm.cmd run test -- tests/core/tax-old.test.ts tests/core/tax-slabs.test.ts tests/core/tax-compute.test.ts` — passed, 3 files and 51 tests; generated the old-regime audit snapshot.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 12 files and 108 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 10 source files, and 4 files with 22 invariant tests passed.
- `npm.cmd run build` — passed; Next.js generated static routes for `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-030 acceptance gate — TV-07 matches exactly at 10,660,000 paise (taxable income 95,000,000; slab tax 10,250,000; cess 410,000), and all five HRA cap/floor cases pass. T-030 is checked in `BUILD.md` after implementation commit `b31eee1`.

**Evidence**

- [Old-regime engine](../src/core/tax/compute-old.ts), [tax dispatcher](../src/core/tax/compute.ts), [old-regime tests and snapshot](../tests/core/tax-old.test.ts), [slab tests](../tests/core/tax-slabs.test.ts), [TV-07](../tests/vectors/TV-07.json), and [traceability](TRACEABILITY.md).

### Correction to E-027 (2026-11-30 IST)

- Verification — The initial `npm.cmd run typecheck` failed with TS18048 because TypeScript treated the TV-07 fixture lookup as possibly undefined. The lookup now uses a non-null assertion after the fixture loader verifies all required vector IDs; the rerun and final typecheck passed.

### E-028 — Implement flagged surcharge and marginal relief

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test, 6. Review |
| Task | T-031 — Flagged surcharge and marginal relief |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to recursive tax relief logic; GPT-6 is the model shown, but the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `2711126` |

**Outcome** — Added recursive NEW-regime surcharge and threshold marginal relief from SPR-09, with an ordered audit trail for unrelieved surcharge, threshold cap, relief, applied surcharge, and total relief. Special-rate gains return `UNSUPPORTED_SURCHARGE_WITH_SPECIAL_INCOME`. Per the user's clarification and the SRS register's missing OLD-regime cap, OLD surcharge remains `UNSUPPORTED`. SPR-09 remains unverified, so related audit steps are `verified: false` with no statute citation. Added TV-09 exact checks, 50L/1Cr/2Cr boundary and one-paise continuity tests, unsupported STCG/LTCG cases, the audit snapshot update, and the R-105 traceability row. No frontend files changed.

**Verification**

- Initial `npm.cmd run test -- tests/core/tax-surcharge.test.ts tests/core/tax-compute.test.ts` — failed with `ReferenceError: marginalReliefVerified is not defined`; renamed the rebate relief variable and reran.
- Initial `npm.cmd run typecheck` — failed with TS2552 for the same renamed variable; corrected it and reran successfully.
- `npm.cmd run test -- tests/core/tax-surcharge.test.ts tests/core/tax-compute.test.ts` — after the variable fix, calculation tests passed but the existing audit snapshot mismatched; `npm.cmd run test -- tests/core/tax-compute.test.ts -u` then passed, 20 tests, and updated the snapshot.
- Initial `npm.cmd run lint` — failed on an unsafe optional-chain non-null assertion; replaced it with an explicit result check.
- Initial `npm.cmd run test` and `npm.cmd run test:invariants` — failed because the purity scanner rejected the `[number]` indexed type in `tax/surcharge.ts`; replaced it with an explicit structural type.
- `npm.cmd run test -- tests/core/tax-old.test.ts tests/core/tax-surcharge.test.ts` — passed, 2 files and 21 tests.
- `npm.cmd run typecheck` — passed; Next.js generated route types and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 13 files and 119 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 11 source files, and 4 files with 22 invariant tests passed.
- `npm.cmd run build` — passed; Next.js generated static routes for `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-031 acceptance gate — TV-09 matches exactly: unrelieved surcharge 11,100,000 paise, total-tax cap 118,000,000, applied surcharge 7,000,000, marginal relief 4,100,000, cess 4,720,000, and total tax 122,720,000. Tests cover exact and one-paise-above values at 50L, 1Cr, and 2Cr. T-031 is checked in `BUILD.md` after implementation commit `2711126`.

**Evidence**

- [Surcharge calculation](../src/core/tax/surcharge.ts), [tax engine](../src/core/tax/compute.ts), [surcharge tests](../tests/core/tax-surcharge.test.ts), [tax-vector tests](../tests/core/tax-compute.test.ts), [TV-09](../tests/vectors/TV-09.json), and [traceability](TRACEABILITY.md).

### E-029 — Record T-032 break-even specification blocker

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test, 6. Review |
| Task | T-032 — Regime comparison and break-even search |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and MEDIUM to comparison orchestration; the exact effort selection was not exposed. |
| Verdict | BLOCKED |
| Commit(s) | Pending |

**Outcome** — No implementation was made. SRS §3.8 specifies a search in Rs 1,000 steps up to Rs 5,00,000 for the deduction level where OLD first wins, but does not define which deduction field or aggregate amount is varied. DESIGN §2 adds no definition. A clarification was requested; T-032 remains unchecked in `BUILD.md`. No frontend files changed.

**Verification**

- Read `AGENTS.md`, SRS §§3.8–3.9, DESIGN §2, and BUILD-PLAN P3/T-032; confirmed the break-even deduction axis is unspecified.
- Typecheck, lint, tests, invariants, and build — not run because implementation is blocked on the required specification choice.
- `git diff --check` — passed before blocker evidence commit `502949e`.

**Evidence**

- [SRS §3.8](01-SRS.md#38-regime-comparison), [BUILD-PLAN T-032](03-BUILD-PLAN.md#p3-old-regime-comparison-sweep-surcharge), [`TaxComparison` contract](../src/core/types.ts), and [T-032 tracker row](../BUILD.md).

### Correction to E-029 (2026-11-30 IST)

- The user clarified that the break-even search should vary an aggregate OLD deduction independently of the current claims. The initial blocker was resolved and T-032 implementation continued; E-029 remains the record of the blocked interval before that clarification.

### E-030 — Implement regime comparison and break-even search

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test, 6. Review |
| Task | T-032 — Regime comparison and deterministic break-even search |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and MEDIUM to comparison orchestration; the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `a74f8d2` — implementation; `502949e` — initial blocker record |

**Outcome** — Added `compareRegimes` to run NEW and OLD calculations, recommend the lower-tax regime with NEW winning ties, return OLD-minus-NEW differences for every breakdown component, and combine both regime audit traces with comparison steps. Per the user's clarification, the deterministic break-even search holds current OLD claims fixed and tests an additional hypothetical aggregate OLD deduction from 0 through Rs 5,00,000 in Rs 1,000 steps; it returns the first amount where OLD tax is strictly lower or `null` if none is found. Hypothetical deductions are explicit in the OLD audit and marked unverified. No frontend files changed.

**Verification**

- `npm.cmd run test -- tests/core/tax-compare.test.ts tests/core/tax-old.test.ts` — passed, 2 files and 20 tests.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 14 files and 125 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 12 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build completed and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-032 acceptance — ties recommend NEW; output includes per-component differences and audit traces for both regimes; fixed input with existing Rs 4,00,000 OLD claims finds Rs 4,01,000 as the first strict-win aggregate deduction; no-break-even cases search all 501 candidates and return `null`. T-032 is checked in `BUILD.md` after implementation commit `a74f8d2`.

**Evidence**

- [Comparison engine](../src/core/tax/compare.ts), [OLD tax engine](../src/core/tax/compute-old.ts), [comparison tests](../tests/core/tax-compare.test.ts), [tax comparison types](../src/core/types.ts), and [traceability](TRACEABILITY.md).

### E-031 — Implement bounded salary sweep

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-033 — Bounded salary sweep |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and MEDIUM to a bounded loop over the verified tax engine; the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `5dfaa11` |

**Outcome** — Added `salarySweep(input, fromSalary, toSalary, step)` for NEW and OLD inputs. Per the user's clarification, it enforces a fixed Rs 1,000 increment, includes the start and evaluates each point through the end bound when it lands on that increment, and returns an `ABSTAIN` before computing any tax if the range exceeds 2,000 points. Each returned point contains gross salary and total tax, with an ordered audit point. No frontend files changed.

**Verification**

- `npm.cmd run test -- tests/core/tax-sweep.test.ts tests/core/tax-compute.test.ts` — passed, 2 files and 28 tests.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 15 files and 133 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 13 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build completed and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-033 acceptance — one-point sweeps reproduce TV-02, TV-03, TV-04, and TV-05 exactly; the sweep returns 2,000 points at the limit and abstains at 2,001. T-033 is checked in `BUILD.md` after implementation commit `5dfaa11`.

**Evidence**

- [Salary sweep engine](../src/core/tax/sweep.ts), [salary sweep tests](../tests/core/tax-sweep.test.ts), [sweep result type](../src/core/types.ts), and [traceability](TRACEABILITY.md).

### E-032 — Implement FIFO lot realization and term test

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-050 — FIFO lot consumption and calendar-month long-term test |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to FIFO date and quantity edge cases; the exact effort selection was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `4ccd874` |

**Outcome** — Added `consumeFifo` with explicit per-instrument ordering by buy date then lot id, partial-lot consumption, remaining lot quantities, signed per-lot gain, and STCG/LTCG/STCL/LTCL classification. Long-term status uses `sellDate > addMonths(buyDate, 12)` with the existing civil-date clamp. TV-14's FIFO fields match: lots A/B are consumed fully as LT, 20 units of C are consumed as ST, LT gains total 1,100,000 paise, ST loss totals 40,000 paise, and 30 units remain. Net LTCG after loss set-off and total tax remain T-051 scope. No frontend files changed.

**Verification**

- Initial `npm.cmd run typecheck` — failed with TS18048 because the vector lookup was possibly undefined inside helper functions; moved the lookup into a narrowing helper and reran successfully.
- `npm.cmd run test -- tests/core/harvest-fifo.test.ts tests/core/civil.test.ts` — passed, 2 files and 21 tests.
- `npm.cmd run test -- tests/core/harvest-fifo.test.ts` — passed after the final test addition, 1 file and 10 tests.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 16 files and 143 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 14 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build completed and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-050 acceptance — TV-14 FIFO realizations and remaining lots match, with day-before/exact/day-after 12-month cases and leap-day clamp tests passing. T-050 is checked in `BUILD.md` after implementation commit `4ccd874`.

**Evidence**

- [FIFO engine](../src/core/harvest/fifo.ts), [FIFO tests](../tests/core/harvest-fifo.test.ts), [lot/result types](../src/core/types.ts), [TV-14](../tests/vectors/TV-14.json), and [traceability](TRACEABILITY.md).

### E-033 — Implement STCL/LTCL set-off and carry-forward

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-051 — STCL/LTCL set-off and carry-forward reporting |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to statutory set-off ordering; this work needed exact loss allocation, carry-forward accounting, and audit coverage. The session did not expose the selected effort. |
| Verdict | ACCEPTED |
| Commit(s) | `b46fd16` |

**Outcome** — Added `applyLossSetoff` with STCL applied to STCG first and then LTCG, LTCL applied only to remaining LTCG, and explicit carry-forward amounts and allocation totals. Negative realized amounts return `UNSUPPORTED`. The helper emits ordered R-202 audit steps. TV-14 net LTCG is 1,060,000 paise after its 40,000-paise STCL; the LTCG exemption and tax remain in the tax engine. No frontend files changed.

**Verification**

- `npm.cmd run test -- tests/core/harvest-setoff.test.ts` — passed, 1 file and 9 tests.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 17 files and 152 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 15 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build completed and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-051 acceptance — TV-14 net LTCG matches 1,060,000 paise; tests cover STCL priority and both loss carry-forward paths. T-051 is checked in `BUILD.md` after implementation commit `b46fd16`.
- Initial staging was blocked by sandbox write permission to `.git`; after approval, staging and both task commits completed.

**Evidence**

- [Set-off engine](../src/core/harvest/setoff.ts), [set-off tests](../tests/core/harvest-setoff.test.ts), [set-off result type](../src/core/types.ts), [TV-14](../tests/vectors/TV-14.json), and [traceability](TRACEABILITY.md).

### Correction to E-033 (2026-11-30 IST)

- Coverage measurement — `npm.cmd ls @vitest/coverage-v8` reported `(empty)` and `package.json` has no coverage script. No dependency was added under INV-10. The new set-off cases pass, but the repository-wide 95% `src/core` line-coverage requirement remains unmeasured, as noted in `BUILD.md`.

### E-034 — Implement round-trip friction

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-052 — Friction model and round-trip cost |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and MEDIUM to Ppm arithmetic; this task required per-entry half-even fee calculation and hand-checked sell/rebuy aggregation. The session did not expose the selected effort. |
| Verdict | ACCEPTED |
| Commit(s) | `18bdeb8` |

**Outcome** — Added `calculateRoundTripFriction` for sell and rebuy values, applying STT by side, `exchangeBoth` on each entry, GST only to exchange charges, stamp duty on the rebuy, and `flatPerOrder` to each actual order. Each rate charge uses the existing half-even helpers. Zero units produce no order fees. The ordered SPR-11 audit step records model provenance and `verified: false`. No frontend files changed.

**Verification**

- Initial `npm.cmd run typecheck` — failed with TS18048 because test helper results remained optional; the helper now returns the narrowed result, and rerun passed.
- `npm.cmd run test -- tests/core/harvest-friction.test.ts` — passed, 1 file and 13 tests.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 18 files and 165 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 16 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build completed and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --check` — passed.
- T-052 acceptance — hand-computed sell charges total 2,615 paise, rebuy charges total 1,765 paise, and round-trip friction totals 4,380 paise; SPR-11 remains unverified in the audit. T-052 is checked in `BUILD.md` after implementation commit `18bdeb8`.

**Evidence**

- [Friction engine](../src/core/harvest/friction.ts), [friction tests](../tests/core/harvest-friction.test.ts), [friction result types](../src/core/types.ts), [SRS §4.3](01-SRS.md#43-friction-model), and [traceability](TRACEABILITY.md).

### E-035 — Clarify harvest solver rules

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-053 — Bounded harvest candidate search, tax objective, warnings, and abstention |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH to combinatorial search with tax cliffs; the exact model effort was not exposed. |
| Verdict | BLOCKED |
| Commit(s) | Pending evidence-record commit; no implementation commit |

**Outcome** — No solver implementation was made. SRS §4.1 requires subtracting allocated sell-side friction per realized lot but does not define the allocation. SRS §4.4 requires a candidate quantity that exhausts the remaining LTCG exemption but does not define its derivation across FIFO lots or existing YTD losses. Clarifications were requested for both choices. T-053 remains unchecked in `BUILD.md`; no frontend files changed.

**Verification**

- Read `AGENTS.md`, SRS §§4.1–4.5, DESIGN §2, and BUILD-PLAN P5/T-053; confirmed the allocation and exemption-candidate rules are not specified in those materials.
- Typecheck, lint, tests, invariants, and build — not run because implementation is waiting on the required solver-rule clarifications.
- Existing T-050, T-051, and T-052 acceptance evidence remains in E-032, E-033, and E-034.

**Evidence**

- [SRS §4.1–4.4](01-SRS.md#41-domain), [BUILD-PLAN T-053](03-BUILD-PLAN.md#p5-harvester), [harvest input and result contracts](../src/core/types.ts), and [T-053 tracker row](../BUILD.md).

### Correction to E-035 (2026-11-30 IST)

- The user clarified that sell-side friction is allocated by consumed FIFO lot sale value, half-even rounded, with any residual assigned to the last FIFO lot.
- The user clarified that the exemption candidate is derived per instrument by simulating its FIFO sale against current YTD set-off and friction, then flooring the quantity at the exemption boundary.
- The E-035 blocked-run record was committed as `b117383`; that SHA was not available when the record was first written. T-053 resumed after these answers. The BLOCKED verdict above accurately records the earlier run; implementation and verification are recorded in E-036.

### E-036 — Implement bounded FIFO harvest solver

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-053 — Bounded harvest candidate search, tax objective, warnings, and abstention |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH for combinatorial search with tax cliffs. The exact session effort was not exposed. |
| Verdict | ACCEPTED — T-053 task gate passed; P5 Claude diff review remains pending |
| Commit(s) | `8bfb41d` |

**Outcome** — Added `planHarvest` with per-instrument zero, cumulative FIFO-boundary, and simulated exemption candidates; exhaustive deterministic search with 8-instrument and 200,000-combination caps; FIFO realization, sale-friction allocation, loss set-off, and full tax evaluation; `tax + roundTripFriction` selection with deterministic tie-breaking; carry-forward reporting; the R-204 rebate-threshold warning; and informational rebuy-basis audit steps. User clarifications are captured above. No frontend files changed.

**Verification**

- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 19 files and 176 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 17 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build compiled and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --cached --check` — passed before commit.
- T-053 acceptance — the tiny brute-force oracle and full-result lot-permutation property pass; TV-14 FIFO lots are exercised through the solver's specified candidate set. The harvest test suite also covers friction allocation/residual, exemption candidate flooring, rebate warning, limits, unsupported pricing, COMPARE ties, and the zero-sale objective bound.
- Coverage measurement — unavailable in the configured Vitest commands; the repository has no coverage script/provider installed, as recorded in the correction to E-033.
- T-053 is checked in `BUILD.md` after implementation commit `8bfb41d`. The P5 Claude diff review remains outstanding.

**Evidence**

- [Harvest solver](../src/core/harvest/solver.ts), [solver tests](../tests/core/harvest-solver.test.ts), [traceability](TRACEABILITY.md), [SRS §4.4](01-SRS.md#44-solver), [BUILD-PLAN T-053](03-BUILD-PLAN.md#p5-harvester), and [build tracker](../BUILD.md).

### E-037 — Implement ACT/365 debt interest

| Field | Record |
| --- | --- |
| Date (IST) | 2026-11-30 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-060 — ACT/365 interest with rate-change segments |
| Codex surface | Codex desktop with shell |
| Model | GPT-6 |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH for day-count arithmetic and rate segmentation. The exact session effort was not exposed. |
| Verdict | ACCEPTED — T-060 task gate passed; P6 Claude review remains pending |
| Commit(s) | `f35efba` |

**Outcome** — Added `calculateLoanInterest` and its input/result segment types. It uses civil-date day counts with the fixed ACT/365 denominator, applies rate changes effective on their dates, uses the latest prior rate at period start, splits at changes inside the half-open interval, rounds each segment with `divRoundHalfEven`, and returns an R-301 audit trace. Invalid dates, negative balances/rates, reversed periods, and duplicate rate-change dates return `UNSUPPORTED`. No frontend files changed.

**Verification**

- Initial focused run found incorrect hand-entered segment expectations; corrected the test expectations using the paise formula. The first core purity scan also caught array indexed-access types containing the banned `number` token; replaced those with named types.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 20 files and 184 tests.
- `npm.cmd run test:invariants` — passed; core purity scan covered 18 source files, and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build compiled and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- T-060 acceptance — the authoritative TV-15 fixture reproduces 764,384 paise, and the leap-year case counts 366 civil days while retaining the 365-day denominator. Hand-computed rate segments and input-order invariance also pass.
- Coverage measurement — unavailable in the configured Vitest commands; the repository has no coverage script/provider installed, as recorded in the correction to E-033.
- T-060 is checked in `BUILD.md` after implementation commit `f35efba`. The P6 Claude review remains outstanding.

**Evidence**

- [Debt interest engine](../src/core/debt/interest.ts), [debt interest tests](../tests/core/debt-interest.test.ts), [TV-15](../tests/vectors/TV-15.json), [traceability](TRACEABILITY.md), [SRS §5.1](01-SRS.md#51-interest), [BUILD-PLAN T-060](03-BUILD-PLAN.md#p6-debt-engine), and [build tracker](../BUILD.md).

### E-038 — Present RupeeLedger in the README

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 1. Understand, 7. Ship |
| Task | DOC-README — User-requested product description; outside the engine task checklist |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | A documentation edit describing the implemented engines and local setup; exact session effort was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `2dd9225` |

**Outcome** — Rewrote the README as a product overview covering tax comparison, FIFO harvesting, ACT/365 loan interest, calculation precision, auditability, client-side privacy, the visual workspace, and local setup. Removed status lists, task IDs, roadmap and evidence links, and verification workflow from the README at the user's request. Kept descriptions within implemented engine capabilities and retained the educational disclaimer. No engine, frontend, or authoritative specification files changed.

**Verification**

- Reviewed the README against the SRS, design, build plan, existing calculation engines, and package scripts.
- `npm.cmd run test` — passed, 20 files and 184 tests.
- `npm.cmd run test:invariants` — passed; purity scan covered 18 core files and 4 invariant files with 22 tests passed.
- Initial typecheck encountered missing generated Next.js type files because the build began before typecheck had exited; sequential rerun follows the build.
- `npm.cmd run typecheck` — sequential rerun passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run build` — passed; production build compiled and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- No tests added for this prose-only change.
- `git diff --check` — passed; unrelated staged assets were preserved.

**Evidence**

- [README](../README.md).

### E-039 — Implement EMI and repayment schedules

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-061 — EMI calculation and schedule, final-payment clearing |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH for repayment arithmetic and rounding drift; the exact session effort was not exposed. |
| Verdict | ACCEPTED — task acceptance checks passed; P6 Claude review remains outstanding |
| Commit(s) | `7962852` |

**Outcome** — Added pure `calculateEmi` and `buildSchedule` with exact rational monthly-rate arithmetic, half-even paise rounding, monthly dates independently clamped from the EMI day, ACT/365 rate-segment interest, supplied or calculated EMI, early payoff, capped prepayments and exact final-payment clearing. Added the prepayment type and clarified that row principal includes prepayment. Domain errors and negative-amortization schedules return `UNSUPPORTED`. No frontend files changed, dependencies added, or unrelated staged assets committed.

The user resolved the gaps in SRS §5.2 and DESIGN §2 during this run:

- The first EMI is in the next calendar month on the requested day, clamped to month end.
- Any outstanding balance at the stated tenure is cleared by adjusting the final payment, rather than extending tenure.
- Prepayments are supported only on EMI dates, after the regular EMI, and capped at remaining principal.
- Row `principal` includes all principal reduction; row `prepay` is a subset, so `sum(principal)` equals the original principal even with prepayments.

**Verification**

- Focused `npm.cmd run test -- tests/core/debt-schedule.test.ts` — passed, 1 file and 22 tests.
- `npm.cmd run typecheck` — passed; Next.js route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 21 files and 206 tests, including existing vector checks and TV-15.
- `npm.cmd run test:invariants` — passed; purity scan covered 19 core source files and 4 invariant files with 22 tests passed.
- `npm.cmd run build` — passed; production build compiled and prerendered `/`, `/_not-found`, `/harvest`, `/debt`, and `/audit`.
- `git diff --cached --check` — passed before implementation commit.
- Acceptance — hand-derived schedules and 200 seeded cases finish at exactly zero closing balance and repay exactly the original principal; leap and non-leap month ends, floating-rate segments, half-even ties, supplied EMI, zero principal and permutation determinism are covered.
- Coverage measurement remains unavailable without a configured provider, as recorded in the correction to E-033; this run does not establish the project-wide 95% line-coverage gate.
- Checked only T-061 in `BUILD.md` after implementation commit `7962852`; P6 scenario and multi-loan work remains separate.

**Evidence**

- [Schedule engine](../src/core/debt/schedule.ts), [schedule tests](../tests/core/debt-schedule.test.ts), [types](../src/core/types.ts), [traceability](TRACEABILITY.md), [SRS §5.2](01-SRS.md#52-schedule), [BUILD-PLAN T-061](03-BUILD-PLAN.md#p6-debt-engine), and [build tracker](../BUILD.md).

### E-040 — Compare common-horizon debt scenarios

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-062 — Scenarios A, B, C and common-horizon comparison |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and HIGH for financial cash flows and tax interplay; exact session effort was not exposed. |
| Verdict | ACCEPTED — task gate passed; P6 Claude review remains outstanding |
| Commit(s) | `7e7bae0` |

**Outcome** — Implemented `compareScenarios` and a pure portfolio simulation shared by the debt engines. Tenure reduction, EMI reduction and index deployment use equal budgets, monthly compounding and a common horizon; terminal gains are passed through the full tax engine to capture incremental LTCG tax and rebate effects. The result includes lifetime interest/payoff information alongside horizon net positions. Supports multiple loans on a common calendar, explicit lump sums, rate changes, per-loan processing fees and affordable prepayment penalties, plus the NPS option feeding take-home change into monthly surplus. No frontend files or dependencies changed.

The user clarified the following rules during this run:

- Each strategy uses original EMIs plus surplus as a fixed monthly budget, investing unused cash and freed EMIs through the horizon; ties prefer TENURE, EMI, then INDEX.
- Monthly investment return is annual return divided by 12 with half-even rounding; deposits are at month end and lump sums at inception.
- Terminal gains use the SRS's explicit all-LTCG model, including recent contributions; exit tax is incremental versus the supplied tax baseline.
- Shared prepayment cash follows avalanche order; processing fees are upfront and charged against inception cash, and prepayment fees are paid from available prepayment cash.
- Required EMI/final clearing payments exceeding the monthly budget return `UNSUPPORTED`; `newEmi` reports the latest recalculated total.
- The fixed-CTC NPS formula is monthly delta = half-even((tax before - tax after - extra annual employer NPS) / 12); locked NPS funds are not part of the liquid portfolio.
- Common loan start dates and EMI days are supported; mixed calendars explicitly return `UNSUPPORTED`. Negative investment returns are explicitly unsupported because this model does not define terminal capital-loss treatment.

**Verification**

- `npm.cmd run typecheck` — passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 22 files and 219 tests, including 13 new scenario tests and 100 seeded cash/principal-conservation cases.
- `npm.cmd run test:invariants` — passed; purity scan covered 20 core files and 4 invariant files with 22 tests passed.
- Initial `npm.cmd run build` — failed with EPERM creating a generated Next.js prerender directory; rerun with escalation passed, compiling and prerendering all five routes.
- `git diff --cached --check` — passed before implementation commit.
- Acceptance — the hand-derived two-period case yields 420 paise interest and 21,580 paise net wealth for TENURE/EMI, versus 448 paise interest and 21,552 paise net wealth for INDEX; stable ties choose TENURE. A terminal-LTCG case also reproduces the 6,240,000 paise rebate-loss tax effect.
- T-062 is checked in `BUILD.md` after commit `7e7bae0`; P6 review and the existing unmeasured 95% coverage gate remain open.

**Evidence**

- [Scenario engine](../src/core/debt/scenarios.ts), [scenario tests](../tests/core/debt-scenarios.test.ts), [traceability](TRACEABILITY.md), [SRS §5.3](01-SRS.md#53-scenarios-for-a-monthly-surplus-s-and-optional-one-off-lump-sum), and [build tracker](../BUILD.md).

### E-041 — Implement multi-loan avalanche and snowball

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-063 — Multi-loan avalanche versus snowball |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns STRONG and MEDIUM for ordering and tie-breaks; exact session effort was not exposed. |
| Verdict | ACCEPTED — task gate passed; P6 Claude review remains outstanding |
| Commit(s) | `b3b33e8` |

**Outcome** — Added `compareMultiLoan` using the shared portfolio simulation. Avalanche prioritizes the current effective annual rate; snowball prioritizes the balance after all regular EMIs; equal priorities use loan ID. The API returns schedules, ordered allocations, lifetime interest, payoff date and unused cash through the original longest tenure, with explicit R-304 audit steps. No frontend files or dependencies changed.

The user authorized both remaining debt tasks in this run and clarified the allocation model before implementation: pay every regular EMI first, allocate surplus in strategy order, spill overflow into the next eligible loan, roll freed EMIs into surplus starting the next month, and return `UNSUPPORTED` for mixed start dates or EMI days. T-062 and T-063 retain separate tests, verification gates, evidence IDs and commits.

**Verification**

- Focused `npm.cmd run test -- tests/core/debt-multi-loan.test.ts` — passed, 1 file and 11 tests.
- `npm.cmd run typecheck` — passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 23 files and 230 tests, including existing vector tests and TV-15.
- `npm.cmd run test:invariants` — passed; purity scan covered 21 core files and 4 invariant files with 22 tests passed.
- Initial `npm.cmd run build` — failed with EPERM creating a generated Next.js prerender directory; rerun with escalation passed, compiling and prerendering all five routes.
- `git diff --cached --check` — passed before implementation commit.
- Acceptance — a hand-derived two-loan case yields 121 paise interest under avalanche and 124 under snowball; both tie-break cases prioritize loan ID A. Tests cover rate-change ranking, post-EMI balances, overflow, next-month freed-EMI rollover and byte-identical output under input permutations. One hundred seeded cases exercise both strategies for principal and cash conservation.
- T-063 is checked in `BUILD.md` after commit `b3b33e8`; T-060 through T-063 engine tasks are complete. The P6 Claude review and existing unmeasured 95% coverage gate remain open; T-064 frontend work is outside the authorized scope.

**Evidence**

- [Multi-loan engine](../src/core/debt/multiLoan.ts), [multi-loan tests](../tests/core/debt-multi-loan.test.ts), [shared simulation](../src/core/debt/scenarios.ts), [traceability](TRACEABILITY.md), [BUILD-PLAN T-063](03-BUILD-PLAN.md#p6-debt-engine), and [build tracker](../BUILD.md).

### E-042 — Add five validated sample presets

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-070 — Five preset JSON files from DESIGN §6 plus loader and validator |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW for preset data entry; this run transcribed the specified anchors and implemented strict defensive parsing, with exact session effort unavailable. |
| Verdict | ACCEPTED — all five presets load and compute |
| Commit(s) | `58eac62` |

**Outcome** — Added five statically imported JSON datasets, typed preset contracts, a hand-written schema validator and fresh-object loaders without filesystem or network calls. Monetary values, quantities and rates are explicit decimal strings converted to bigint; schemas reject extra/missing keys, malformed units, invalid civil dates, inconsistent IDs, duplicate loans/lots/rate-change dates and unsupported payment calendars. Each preset carries a sample-data label and assumptions, and harvest fees carry ILLUSTRATIVE provenance. No frontend files, core logic or runtime dependencies changed.

DESIGN §6 omits complete lot/price/fee tables, loan start dates, multi-loan tenures and return assumptions. The user authorized clearly labelled fictional sample details while preserving every specified value: loan start 2026-04-01, multi-loan tenures 240/60/36 months, EMI day 5 and an illustrative 10% index return. Preset 4 also documents its added YTD STCG and fictional seven-lot table. Preset 2 uses a labelled Rs 58,000 supplied sample EMI so ACT/365 final clearing fits its fixed budget; its principal, rate, tenure, EMI day and surplus remain exactly as prescribed.

**Verification**

- Initial focused run — 44 passed and 2 failed: the formula-derived preset 2 EMI left an unfundable final clearing payment, and the core serializer correctly rejected numeric schema-version metadata. Added the explicit sample EMI and used JSON bigint-string encoding for preset metadata isolation checks; rerun passed all 46 cases. No core behavior or authoritative expected vector was changed.
- `npm.cmd run typecheck` — passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 24 files and 276 tests.
- `npm.cmd run test:invariants` — passed; purity scan covered 21 core files and 4 invariant files with 22 tests passed.
- Initial `npm.cmd run build` — failed with EPERM creating a generated Next.js directory; rerun with escalation passed, compiling and prerendering all five routes.
- `git diff --cached --check` — passed before implementation commit.
- Acceptance — all five presets parse and compute through their applicable engines, including preset 1's separate TV-03 what-if, preset 2's full scenario comparison, preset 3's NEW/OLD NPS inputs, preset 4's FIFO plan, and preset 5's avalanche/snowball and 60-month comparison. Tests preserve every DESIGN anchor and reject 39 malformed payload cases with paths and no partial results.
- Checked only T-070 in `BUILD.md` after commit `58eac62`. T-073 golden-output generation/review and frontend wiring remain separate tasks; no golden outputs were frozen here. The existing core-coverage measurement gate remains unmeasured; this task changed no core code.

**Evidence**

- [Preset datasets and loader](../src/presets/loader.ts), [schema and contracts](../src/presets/schema.ts), [preset tests](../tests/core/presets.test.ts), [traceability](TRACEABILITY.md), [DESIGN §6](02-DESIGN.md#6-presets-illustrative-figures-all-labelled-sample-data), and [build tracker](../BUILD.md).

### E-043 — Prepare preset golden candidates for required review

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 5. Test, 6. Review |
| Task | T-073 — Engine-generated preset golden files, reviewed before commit |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW for deterministic snapshot generation; exact session effort was not exposed. |
| Verdict | BLOCKED — candidates generated and checked; Claude and Raj approval is not available |
| Commit(s) | `9820f4d` — evidence only; candidate goldens are deliberately uncommitted |

**Outcome** — Prepared five engine-generated candidate JSON files in the existing `tests/core/__snapshots__/` folder, a reusable generator in `src/tests-support/`, a byte-comparison test and a readable review packet. Each candidate contains full solver results, the canonical preset input hash, the complete audit-trace fingerprint and unverified-rule IDs. Ordinary tests do not regenerate files. The user explicitly authorized T-073, T-080 and T-090 as a batch, retaining separate gates and records.

BUILD-PLAN T-073 requires Claude and Raj review before golden files are committed. No such approval was provided, and the T-080 review identified open correctness findings. The generated candidates, helper, test and review packet remain uncommitted for review; the T-073 checkbox stays unchecked. No statutory rules, authoritative vectors or frontend files changed.

**Verification**

- Explicit generation using `UPDATE_PRESET_GOLDENS=1` with the focused Vitest file — passed; all five candidates generated from the actual engines.
- Ordinary focused candidate and CI tests — passed, 2 files and 3 tests; regeneration is off by default.
- `npm.cmd run typecheck` — passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 26 files and 279 tests, including all existing vectors and the candidate comparisons.
- `npm.cmd run test:invariants` — passed; core purity scan covered 21 files and 5 invariant files with 24 tests passed.
- Initial `npm.cmd run build` failed with the recurring generated-directory EPERM; permitted rerun passed and prerendered all five routes.
- The candidate generator computes twice and compares canonical results byte-for-byte. This proves repeatability, not correctness or reviewer approval. Core coverage remains unmeasured.

**Evidence**

- Local uncommitted [review packet](codex-evidence/prompts/T-073-golden-review.md), [generator](../src/tests-support/preset-goldens.ts), [candidate tests](../tests/core/preset-goldens.test.ts), and [candidate 1](../tests/core/__snapshots__/PRESET-01.golden.json) through [candidate 5](../tests/core/__snapshots__/PRESET-05.golden.json). These local links are preparation artifacts and are not present in the committed tree until the prescribed review is complete.

### E-044 — Review the complete core diff and triage findings

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 6. Review, 5. Test |
| Task | T-080 — Full core diff review in Codex review mode |
| Codex surface | Codex desktop plus user-authorized dedicated Codex CLI review |
| Model | gpt-6.1-sol (builder and dedicated reviewer) |
| Reasoning effort | Builder unavailable; dedicated reviewer high, shown in CLI header |
| Model and effort fit | The plan assigns STRONG and HIGH to the final correctness review; dedicated reviewer settings and CLI 0.169.0 were recorded explicitly. |
| Verdict | ACCEPTED — review and triage completed; six findings remain open |
| Commit(s) | `0d39f7e` |

**Outcome** — The user authorized a separate read-only reviewer. Its first attempt failed before inspecting files because the tool launcher could not start. A retry received the entire 21-file, 3,962-line core diff from `81ea3dfc6991de087b1bb391ea53744197388d8a` through `b18effb`, along with AGENTS, SRS, DESIGN, build plan and evidence clarifications, directly through stdin. The reviewer inspected that packet without tools or mutations and returned five findings. The builder reproduced concrete harvest/tax cases, statically confirmed the cap and parameter-source issues, and added one independently reproduced debt-validation finding. All six are prioritized with a builder follow-up and regression requirement in the triage report. No core logic was edited or claimed fixed.

**Verification**

- Dedicated review metadata — CLI 0.169.0, model gpt-6.1-sol, effort high, read-only sandbox, approval never. The first failure reviewed no files; the packet retry covered every core file and claimed no statutory verification or independent test execution.
- Confirmed missing harvest candidate: candidates `[0,200]` preserve 650,000 paise tax, although selling 99 units reaches the fee-adjusted exemption and costs 200 paise round-trip with zero tax.
- Confirmed prototype-named instrument loss: `__proto__` sells nothing, while an otherwise identical `SAFE` instrument sells one loss unit and saves 208 paise.
- Confirmed negative employer-NPS acceptance and full-inception-payoff rejection; exact examples and source references are in the report. Oversized-grid work and the hardcoded holding threshold were statically verified without a destructive stress run.
- `npm.cmd run typecheck` — passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 26 files and 279 tests, including uncommitted T-073 candidate checks and T-090 configuration tests.
- `npm.cmd run test:invariants` — passed; purity scan covered 21 core files and 5 invariant files with 24 tests passed.
- Production build — passed after the recurring generated-directory EPERM required an escalated retry.
- T-080's gate is findings triaged and logged, not findings fixed. P6/other Claude reviews, statutory verification and measurement of 95% core coverage remain separate open gates.

**Evidence**

- [Full-core review and triage](codex-evidence/prompts/T-080-core-review.md), [dedicated reviewer output](codex-evidence/prompts/T-080-cli-packet-review.log), [build tracker](../BUILD.md), and [BUILD-PLAN T-080](03-BUILD-PLAN.md#p8-review-and-ship-stages-6-7).

### E-045 — Configure required GitHub Actions checks

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 8. Automate, 5. Test |
| Task | T-090 — GitHub Actions verification on push and pull request |
| Codex surface | Codex desktop with shell and read-only GitHub CLI authentication check |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW for standard CI configuration; exact session effort was not exposed. |
| Verdict | BLOCKED — local implementation verified; green hosted-main run still required |
| Commit(s) | `89b3b4f` — workflow, tests and traceability |

**Outcome** — Added `.github/workflows/ci.yml` for pushes, pull requests and manual dispatch. It checks out with read-only repository permissions and no persisted credentials, selects Node 22, caches the npm lockfile, installs with `npm ci`, then runs typecheck, lint, tests, invariants and production build as separate required steps. Added two workflow tests using the already installed ESLint toolchain's YAML parser; no runtime or development dependency was added. Frontend and core files were untouched.

BUILD-PLAN T-090's acceptance gate is a green run on main, not a local YAML check. No push was made: AGENTS requires explicit push authorization, and the prescribed reviews of the existing HIGH engine diffs remain open. The workflow is committed locally, but T-090 remains unchecked until its hosted acceptance can actually be observed.

**Verification**

- Workflow YAML parses and tests verify event triggers, read-only permissions, Node/lockfile setup, the exact five checks, and absence of ignored failures or conditional check skipping.
- `npm.cmd run typecheck` — passed; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — passed with zero warnings.
- `npm.cmd run test` — passed, 26 files and 279 tests in the current working tree, including uncommitted T-073 golden candidate checks.
- `npm.cmd run test:invariants` — passed; core purity scan covered 21 files and 5 invariant files with 24 tests passed.
- Initial `npm.cmd run build` failed on a generated-directory EPERM; permitted rerun passed and prerendered all five routes.
- GitHub CLI initially appeared unauthenticated inside the sandbox; the read-only escalated `gh auth status` succeeded. Credentials are available, but that is neither push authorization nor a green hosted run.
- `git diff --cached --check` — passed before implementation commit. No authoritative vectors or expected results were weakened.
- Action references and workflow syntax were checked against the official [checkout documentation](https://github.com/actions/checkout), [setup-node documentation](https://github.com/actions/setup-node), and [GitHub workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax). Hosted execution remains unverified.

**Evidence**

- [CI workflow](../.github/workflows/ci.yml), [workflow tests](../tests/invariants/ci-workflow.test.ts), [traceability](TRACEABILITY.md), [BUILD-PLAN T-090](03-BUILD-PLAN.md#p9-automate-and-buffer-stage-8), and [build tracker](../BUILD.md).

### Correction to E-045 (2026-12-05 IST)

- The user reported green CI, and read-only GitHub CLI verification confirmed successful push-triggered run `47504045525` on main at `5d0c0163c04deaa136abbee0cbadc3901a921f5e`. The hosted gate that was open in E-045 is now met. E-046 records acceptance; no new push was performed by this verification run.

### E-046 — Verify green CI on main

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 8. Automate, 5. Test |
| Task | T-090 — Verify hosted-main acceptance and update progress |
| Codex surface | Codex desktop with read-only GitHub CLI checks |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | Read-only acceptance verification and a documentation update; exact session effort was not exposed. |
| Verdict | ACCEPTED |
| Commit(s) | `89b3b4f` — CI implementation; `5d0c016` — verified published head |

**Outcome** — Confirmed that the user's reported green CI corresponds to the implemented workflow on main, not a stale or unrelated revision. All required steps succeeded, meeting BUILD-PLAN T-090's green-main gate. Checked only T-090 in `BUILD.md`. This run changes documentation only; golden approval, the six open T-080 findings, external reviews and coverage measurement remain separate.

**Verification**

- `gh run list --repo badalraj9/RupeeLedger --workflow ci.yml --branch main` — completed successful run `47504045525` for exact local implementation head `5d0c0163c04deaa136abbee0cbadc3901a921f5e`.
- `gh run view 47504045525 --json headSha,event,jobs,url,conclusion` — event `push`, conclusion `success`; install, typecheck, lint, unit/property tests, invariants and production static build all completed successfully, with no required step skipped.
- Hosted command summary: `npm ci` PASS; `npm run typecheck` PASS; `npm run lint` PASS; `npm run test` PASS (25 files); `npm run test:invariants` PASS (21 core source files scanned, 5 invariant test files); `npm run build` PASS.
- Hosted logs confirm route-type generation and successful production compilation. The hosted suite excludes the deliberately uncommitted T-073 candidate test, so its file count differs from the earlier 26-file working-tree run.
- No new tests added or local test suite repeated for this documentation-only acceptance update. The required checks were executed by the verified hosted run. No core, frontend, workflow or expected-vector files changed.

**Evidence**

- [Successful CI run](https://github.com/badalraj9/RupeeLedger/actions/runs/47504045525), [successful verification job](https://github.com/badalraj9/RupeeLedger/actions/runs/47504045525/job/145624217387), [CI workflow](../.github/workflows/ci.yml), and [build tracker](../BUILD.md).

### E-047 — Enforce requirement traceability and vector count

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 8. Automate, 5. Test |
| Task | T-091 — CI requirement-traceability and vector-count check |
| Codex surface | Codex desktop with shell |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW to this script and its failure-path tests; exact session effort was not exposed. |
| Verdict | BLOCKED — checker implemented; five real SRS test mappings remain absent |
| Commit(s) | `a3267a5` |

**Outcome** — Added a strict checker deriving requirement and vector IDs from the binding SRS, expanding requirement ranges, validating existing local test links and checking exact vector filenames/IDs. Added `test:traceability` and a mandatory CI step. Tests prove complete fixtures pass and missing mappings/files, unknown IDs, unsafe paths and malformed vector sets fail. Added only genuine missing references to existing tests for R-007, R-008 and R-102; no exclusions or placeholder mappings were introduced.

The actual repository reports 33/38 requirements mapped and all 15 vectors present. R-402, R-404 and R-406 require unfinished frontend/browser work; R-502 lacks measured coverage and R-503 lacks timing verification. These cannot be honestly resolved by adding links to unrelated tests. T-091 remains unchecked. **Pushing this strict check will make CI fail until these five gaps are resolved**, even though the existing unit and invariant suites pass. No push was performed.

**Verification**

- Focused checker/workflow tests — passed, 2 files and 8 tests.
- `npm.cmd run typecheck` — PASS; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — PASS with zero warnings.
- `npm.cmd run test` — PASS, 27 files and 285 tests, including uncommitted T-073 candidate checks.
- `npm.cmd run test:invariants` — PASS; purity scan covered 21 core files and 6 invariant files with 30 tests passed.
- `npm.cmd run build` — PASS with the permission needed for this workspace's recurring generated-directory sandbox errors; all five routes prerendered.
- `npm.cmd run test:traceability` — FAIL as intended on the actual missing R-402/R-404/R-406/R-502/R-503 mappings; 33/38 requirements and 15 vector files reported.
- `git diff --cached --check` — PASS before implementation commit. Existing vector values, core logic and frontend files were not changed.

**Evidence**

- [Checker](../scripts/check-traceability.mjs), [checker tests](../tests/invariants/traceability-check.test.ts), [gap report](codex-evidence/prompts/T-091-traceability-gaps.md), [traceability](TRACEABILITY.md), and [CI workflow](../.github/workflows/ci.yml).

### E-048 — Validate the parameter freshness reminder workflow

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 8. Automate, 5. Test |
| Task | T-092 — Scheduled reminders for unverified statutory parameters |
| Codex surface | Codex desktop with shell; all issue API tests mocked |
| Model | gpt-6.1-sol |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and LOW to this automation task; exact session effort was not exposed. |
| Verdict | ACCEPTED — workflow validated locally; not yet pushed or activated |
| Commit(s) | `5cdbd01` |

**Outcome** — Added a Monday 04:00 UTC (09:30 IST) schedule and manual dispatch workflow. A dependency-free Node script reads the binding SRS register, identifies UNVERIFIED statuses, lists IDs without quoting unverified sub-section citations, and opens one reminder issue. Existing open reminders are found across all issue pages and reused, while pull requests and unrelated titles are ignored. All-verified registers cause no GitHub call. Only the reminder job receives issues-write permission; serialized runs prevent overlap. No issue was created during this task, no push was performed, and no core/frontend/parameter values were changed.

**Verification**

- Focused reminder tests — PASS, 1 file and 8 tests: status parsing, verified no-op, mocked creation, pagination/deduplication, PR exclusion, API/credential errors, actual-register dry run and workflow YAML validation.
- `node scripts/remind-param-freshness.mjs --dry-run` — PASS; reports SPR-03, SPR-07, SPR-09, SPR-10 and SPR-11 without a token or network call.
- `npm.cmd run typecheck` — PASS; route types generated and TypeScript reported no errors.
- `npm.cmd run lint` — PASS with zero warnings.
- `npm.cmd run test` — PASS, 28 files and 293 tests, including the uncommitted T-073 candidate checks.
- `npm.cmd run test:invariants` — PASS; purity scan covered 21 core files and 7 invariant files with 38 tests passed.
- `npm.cmd run build` — PASS with permission for the workspace's known generated-directory sandbox errors; all five routes prerendered.
- `git diff --cached --check` — PASS before implementation commit.
- The workflow was checked against the official [GitHub scheduled-event documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) and [issues REST API documentation](https://docs.github.com/en/rest/issues/issues?apiVersion=2022-11-28). Hosted scheduling and actual issue creation were not exercised.
- Checked only T-092 in `BUILD.md` after commit `5cdbd01`. T-091 stays open: its separate strict traceability command fails on the five genuine gaps described in E-047 and will fail CI if pushed before they are resolved. Core coverage measurement and the six T-080 engine findings remain open.

**Evidence**

- [Reminder workflow](../.github/workflows/param-freshness.yml), [reminder script](../scripts/remind-param-freshness.mjs), [mocked tests](../tests/invariants/param-freshness.test.ts), [traceability](TRACEABILITY.md), and [build tracker](../BUILD.md).

### E-049 — Add the Indian-grouped paise display formatter

| Field | Record |
| --- | --- |
| Date (IST) | 2026-12-05 |
| Stage(s) | 4. Build, 5. Test |
| Task | T-041 — Paise display formatter (Indian grouping) plus tests |
| Codex surface | OpenCode CLI with shell |
| Model | DeepSeek V4.1 Flash Free |
| Reasoning effort | Unavailable |
| Model and effort fit | The plan assigns FAST and MEDIUM to this display-edge formatter and its exact tests; the session did not expose a reasoning-effort setting. |
| Verdict | ACCEPTED — R-406 mapped; four traceability gaps remain |
| Commit(s) | `ad248a0` |

**Outcome** — Added `src/ui/format/money.ts`, a pure bigint formatter that converts paise to Indian-grouped rupee strings only at the display edge. It avoids locale APIs and Number conversion so values beyond the safe-integer range stay exact; signs stay outside the grouped amount and paise always render as two digits. Added exact unit cases for the SRS `12,34,567.89` example, zero, sub-rupee, negative, and large values, plus the R-406 traceability mapping. No core, engine, preset, or existing UI component changed.

**Verification**

- `npx vitest run tests/ui/money-format.test.ts` — PASS, 1 file and 14 tests.
- `npm run typecheck` — PASS; route types generated and TypeScript reported no errors.
- `npm run lint` — PASS with zero warnings.
- `npm run test` — PASS, 29 files and 307 tests.
- `npm run test:invariants` — PASS; purity scan covered 21 core source files and 7 invariant files with 38 tests passed.
- `npm run build` — PASS; all static routes generated.
- `npm run test:traceability` — FAIL by design on the four remaining genuine gaps (R-402, R-404, R-502, R-503); 34/38 requirements and 15 vector files reported. R-406 is now mapped.

**Evidence**

- [Money formatter](../src/ui/format/money.ts), [exact formatter tests](../tests/ui/money-format.test.ts), [traceability](TRACEABILITY.md), and [gap report](codex-evidence/prompts/T-091-traceability-gaps.md).
