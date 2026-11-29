#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
npm run typecheck
npm run lint
npm run test
npm run test:invariants
npm run build
