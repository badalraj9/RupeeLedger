# RupeeLedger

RupeeLedger is an educational, browser-only project for Indian household tax, investment sales, and loan prepayment. The calculator targets Tax Year 2026–27.

**NOT TAX ADVICE**

## Current status · 29 November 2026

- **T-001 complete.** The app builds to a static export, with strict TypeScript, lint, and Vitest checks.
- **T-040 complete.** The Tax shell has a rupee-note frame, responsive mural, ₹ rosette, and bottom dock. The desktop layout and mobile dock were checked in the browser. [UI evidence](docs/CODEX-EVIDENCE.md#e-005--refine-the-workspace-against-the-reference)
- **T-010–T-013 complete.** The client-side core now has shared domain types, audit and serialization helpers, bigint half-even arithmetic, civil-date utilities, and all twelve SPR parameter rows. [Engine foundation evidence](docs/CODEX-EVIDENCE.md#e-014--add-core-types-audit-builder-and-serializer)
- **T-002 complete.** The core purity and dependency-boundary scanner runs as part of `test:invariants`. [Scanner evidence](docs/CODEX-EVIDENCE.md#e-018--add-core-purity-scanning)
- **T-003 complete.** All 15 SRS vectors are stored as paise-string fixtures and loaded through schema and date validation. [Vector evidence](docs/CODEX-EVIDENCE.md#e-019--transcribe-and-validate-mandatory-vectors)
- **Pending.** Tax calculations, FIFO harvesting, debt optimization, editable inputs, presets, import/export, CI, and release are still scheduled work. [Build plan](docs/03-BUILD-PLAN.md)

## Run locally

Use Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000` to see the current workspace shell. Run `npm run build` to create a deployable static site in `out/`.

## Verify

```sh
npm run typecheck
npm run lint
npm run test
npm run test:invariants
npm run build
```

You can run the same checks with `bash scripts/verify.sh`. See the [requirements](docs/01-SRS.md), [design](docs/02-DESIGN.md), and [Codex evidence ledger](docs/CODEX-EVIDENCE.md) for the source documents and build record.
