# RupeeLedger

RupeeLedger is an educational, browser-only project for Indian household tax, investment sales, and loan prepayment. The calculator targets Tax Year 2026–27. The current build provides the static app scaffold. Calculation engines are scheduled in the [build plan](docs/03-BUILD-PLAN.md).

**NOT TAX ADVICE**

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
