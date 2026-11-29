# RupeeLedger requirement traceability

| Requirement | Verification |
| --- | --- |
| R-504: Keyboard navigation, visible focus, and explicit status | [Workspace invariants](../tests/invariants/workspace.test.tsx) cover labelled regions, native disclosures, the current dock link, and text for unavailable results and views. The [T-040 browser checks](CODEX-EVIDENCE.md#e-007--polish-the-rupee-note-workspace) cover keyboard focus, disclosure motion, responsive fit, and dock reachability. |
| T-040 dock motion | [Spring tests](../tests/invariants/workspace.test.tsx) cover frame subdivision, velocity continuity, and settling. [Browser checks](CODEX-EVIDENCE.md#e-008--engrave-the-household-card-and-refine-the-dock) cover the stationary rail and labels, pointer and touch feedback, and reduced motion. |
| T-040 household card finish | [Workspace invariants](../tests/invariants/workspace.test.tsx) check that the engraved treatment is opt-in. [Browser checks](CODEX-EVIDENCE.md#e-009--give-the-household-card-a-paper-finish) compare the canvas outside the card. |
| R-504 and R-505: Workspace navigation | [Workspace invariants](../tests/invariants/workspace.test.tsx) cover four links, one current state, one droplet, and static route parameters. [Browser checks](CODEX-EVIDENCE.md#e-010--make-the-glass-droplet-travel-between-views) cover keyboard and history navigation, reduced motion, and navigation without network requests. |
| T-040 dock and printed workspace refinement | [Workspace invariants](../tests/invariants/workspace.test.tsx) cover the single refraction filter and local map. [Browser checks](CODEX-EVIDENCE.md#e-011--raise-the-dock-and-refract-the-glass-droplet) cover rendered refraction, dock clearance, underlines, and the responsive stationery treatment. |
