# RupeeLedger requirement traceability

| Requirement | Verification |
| --- | --- |
| R-504: Keyboard navigation, visible focus, and explicit status | [Workspace invariants](../tests/invariants/workspace.test.tsx) cover labelled regions, native disclosures, the current dock link, and text for unavailable results and views. The [T-040 browser checks](CODEX-EVIDENCE.md#e-007--polish-the-rupee-note-workspace) cover keyboard focus, disclosure motion, responsive fit, and dock reachability. |
| T-040 dock motion | [Spring tests](../tests/invariants/workspace.test.tsx) cover frame subdivision, velocity continuity, and settling. [Browser checks](CODEX-EVIDENCE.md#e-008--engrave-the-household-card-and-refine-the-dock) cover the stationary rail and labels, pointer and touch feedback, and reduced motion. |
| T-040 household card finish | [Workspace invariants](../tests/invariants/workspace.test.tsx) check that the engraved treatment is opt-in. [Browser checks](CODEX-EVIDENCE.md#e-009--give-the-household-card-a-paper-finish) compare the canvas outside the card. |
