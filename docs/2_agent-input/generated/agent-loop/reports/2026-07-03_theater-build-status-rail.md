# 2026-07-03 Theater Build Status Rail

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by replacing badge/card fragments with icon-led rails, popovers, sheets, and focused workflows.
- Recent loops flattened Route B next-turn surfaces and AI workbench popovers. This loop shifts to the `/theater/build` transition workspace, which connects preparation material into theater stage creation.
- Acceptance anchor: theater build workspace header status should not be another badge/card region; it should read as a flat operational rail and remain covered by browser QA.

## Scope completed
- Used a read-only subAgent to inspect theater/assistant transition opportunities. It recommended a future assistant workbench switcher popover; this loop stayed on the already in-progress theater build status rail to avoid expanding scope mid-run.
- Updated `src/app/(dashboard)/theater/build/page.tsx`.
  - Replaced the workspace header `Badge` for `可開演` / `待補資料` with `TheaterBuildStatusRail`.
  - Added stable markers: `data-theater-build-status-rail`, `data-theater-build-status-rail-card-free`, and `data-theater-build-status`.
  - Kept the change UI-only: no handoff, API, Route B session, theater enum, scoring, provider, Prisma, or store changes.
- Updated `scripts/theater-build-workspace-qa.mjs`.
  - Asserts the status rail is card-free, border-y, non-rounded, non-shadow, and defaults to `needs-info` for the empty build workspace.
  - Saves dedicated status rail screenshots before opening the package sheet.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-build-workspace-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://localhost:3100`, launched with `./node_modules/.bin/next dev -p 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-build-workspace-qa.mjs` - pass.
- Covered desktop and mobile:
  - theater build workspace remains a card-free rail;
  - header status uses a flat icon rail instead of a badge;
  - status rail keeps `待補資料` copy and `needs-info` state;
  - composer/input/send/mic controls still work without triggering `/api/ai/theater-build`;
  - proof does not create Route B sessions;
  - package sheet still renders card-free summary/material rails;
  - no horizontal overflow.
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-mobile.png`
  - existing `theater-build-workspace-desktop.png` and `theater-build-workspace-mobile.png` refreshed by the proof.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; QA intentionally stops before submitting theater build input.
- Route B session creation: none.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only theater build UI/proof slice; no external registry, public discovery, or cross-org agent access was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- Next recommended UI entry from subAgent: add a card-free icon popover in the assistant header for switching to `AI 了解客戶` and `AI 劇場演練`, with Escape guard and assistant-workbench QA coverage.
