# 2026-07-03 Theater Build Workspace Rail Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by reducing card stacks into icon-led controls, popovers, sheets, tabs, and single work surfaces.
- Recent loops simplified the legacy theater session and the assistant workbench panel. This loop returns to the theater/AI-workbench boundary at `/theater/build`, so it is not another assistant-only pass.
- Acceptance anchor: the theater field-build chat workspace, message rows, composer, command dock, and handoff notice become card-free hairline rails while preserving the direct-field build flow and avoiding provider/session creation calls during proof.

## Scope completed
- Used a read-only subAgent to inspect `/theater/build` contracts, QA ownership, and remaining source-review card areas.
- Updated `src/app/(dashboard)/theater/build/page.tsx`.
  - Flattened the handoff notice into a `border-y` strip with a card-free marker.
  - Flattened the main build workspace from a rounded card into a single `border-y` work rail.
  - Flattened user/assistant message bubbles into card-free hairline message strips.
  - Flattened the composer and command dock while preserving textarea, IME handling, Enter submit behavior, mic control, and icon-only send control.
  - Added stable `data-theater-build-*` markers for workspace, thread, messages, composer, command dock, input, and send control.
- Added `scripts/theater-build-workspace-qa.mjs` and package script `theater:build-workspace-qa`.
- Saved desktop/mobile screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/`.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `./node_modules/.bin/eslint src/app/(dashboard)/theater/build/page.tsx scripts/theater-build-workspace-qa.mjs` - pass.
- `node --check scripts/theater-build-workspace-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-build-workspace-qa.mjs` - pass.
- Covered desktop and mobile:
  - source markers for workspace, message, command dock, and send control exist;
  - workspace is a card-free rail with `border-y`, `bg-background`, and no rounded/card/shadow fragments;
  - thread keeps the intro message and message role metadata;
  - message surfaces are card-free flat strips;
  - composer and command dock are card-free, input is unboxed, send remains icon-only with `aria-label="送出回答"`;
  - empty send is disabled, filled send is enabled, mic control retains its aria label;
  - proof does not call `/api/ai/theater-build` and does not create a Route B session;
  - desktop/mobile states have no horizontal overflow.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; browser proof intentionally fills but does not submit the composer.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- Route B session creation: not called in proof.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is UI-only theater build workspace simplification plus internal proof harness expansion.
- Theater build remains internal-only for this work; no external registry claim or public discovery endpoint was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks remain required.
- Next UI entry: flatten `/theater/build` source-review bands (`VisitSourceReviewPanel`, `ClientBuildSourceReviewPanel`, `SourceCountPill`, `SourcePreviewList`) while preserving sensitive-gate blocks and source markers.
