# 2026-07-03 Theater Legacy Side Rail Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by reducing multi-card regions into icon, tabs, popover, sheet, or focused experience structures.
- Recent loops stabilized Route B settings, Quickstart theater cards, and direct-field QA. This loop moves to the legacy theater session surface instead of repeating Route B selector work.
- Acceptance anchor: legacy theater chat remains the main work surface, while persona context, pending feedback, and scored feedback collapse into one card-free side rail with desktop/mobile proof.

## Scope completed
- Used a read-only subAgent to confirm legacy sidebar components had no existing QA marker dependencies and to identify required content.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced separate `SessionContextPanel`, `PendingFeedbackPanel`, `FeedbackPanel`, and `MobileDetailsFallback` card stack with one `LegacySessionSideRail`.
  - Kept persona, difficulty, status, tension, traits, SPIN summary fallback, pending feedback copy, score average, five score rows, missed-opportunity details, and improved-phrasing details.
  - Replaced score mini-cards with compact rows and progress bars.
  - Removed duplicate mobile score rendering by making the same side rail responsive.
  - Added stable `data-theater-legacy-*` markers for future browser proof.
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Added guarded demo auto-create path `demo=legacy-side-rail&autoCreate=true` for self-runnable legacy side-rail browser proof.
  - The path creates only a local Zustand legacy theater session and does not call provider, API, Prisma, or DB.
- Added `scripts/theater-legacy-side-rail-qa.mjs` and package script `theater:legacy-side-rail-qa`.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `./node_modules/.bin/eslint scripts/theater-legacy-side-rail-qa.mjs` - pass.
- `node --check scripts/theater-legacy-side-rail-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-legacy-side-rail-qa.mjs` - pass.
- Covered desktop and mobile:
  - legacy side rail declares `card-free` surface;
  - pending state keeps persona context, difficulty, tension, SPIN summary fallback, and feedback pending copy;
  - no nested rounded card boxes inside the side rail;
  - proof stays out of Route B and Quickstart surfaces;
  - mocked score route renders score summary, five compact score rows, missed-opportunity details, and improved-phrasing details;
  - pending and scored states have no horizontal overflow.
- Screenshots saved under `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/`.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; QA intercepts `/api/ai/theater` and `/api/ai/theater/score` with deterministic browser-local responses.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is UI-only legacy theater surface simplification plus internal proof harness.
- Direct field build and Route B remain internal-only; no external registry claim or public discovery endpoint was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks remain required.
- Next UI entry: continue reducing legacy theater/chat chrome or adjacent AI workbench surfaces, especially any remaining rounded card clusters in completion, empty, or report-transition states.
