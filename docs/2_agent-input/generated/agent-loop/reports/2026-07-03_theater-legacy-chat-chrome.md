# 2026-07-03 Theater Legacy Chat Chrome Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by removing multi-card UI regions in favor of icon-led controls, popovers, sheets, tabs, and focused experience structures.
- Recent loops simplified Route B settings, Quickstart theater cards, direct-field QA, and the legacy theater side rail. This loop deliberately extends the same legacy session surface instead of repeating side-rail-only work.
- Acceptance anchor: the legacy theater chat remains playable, while the chat frame, empty starter state, typing state, and completed state move away from rounded card containers into card-free rails/strips with desktop/mobile browser proof.

## Scope completed
- Used a read-only subAgent to confirm the current legacy QA contract and identify safe chat chrome checks without over-scanning natural chat bubbles.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Changed the legacy chat main surface from a rounded card to a flat `border-y` work surface.
  - Changed the empty starter state from a dashed rounded card to a dashed `border-y` strip.
  - Changed the typing indicator from a rounded response card to a lightweight `border-y` strip while preserving the accessible progress label.
  - Changed the completed-session footer from a rounded card to an icon-led completion strip.
  - Added stable `data-theater-legacy-*` markers for chat surface, empty state, typing state, and completion state.
- Updated `scripts/theater-legacy-side-rail-qa.mjs`.
  - Added checks for chat-surface card-free markers and class shape.
  - Added checks for empty-state card-free markers and starter copy.
  - Added deterministic provider delay so the typing strip is observable in browser QA.
  - Added checks that typing appears during the pending response and clears after the mocked response.
  - Added checks that the completed session renders the completion strip and hides the reply input.
- Updated desktop/mobile screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/`.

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
  - legacy chat surface declares card-free state and uses a flat rail instead of a rounded card;
  - empty chat state declares card-free state, avoids card styling, and keeps starter guidance;
  - legacy side rail remains card-free and still preserves persona context, difficulty, tension, SPIN summary fallback, and pending feedback copy;
  - proof stays out of Route B and Quickstart surfaces;
  - typing row appears during provider delay, keeps `aria-label="客戶正在回應"`, declares card-free state, avoids card styling, and clears after response;
  - completion strip declares card-free state, avoids card styling, keeps finished-state copy, and hides the reply input;
  - scored state still renders score summary, five compact score rows, missed-opportunity details, improved-phrasing details, and has no horizontal overflow.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; QA intercepts `/api/ai/theater` and `/api/ai/theater/score` with deterministic browser-local responses.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is UI-only legacy theater session simplification plus internal proof harness expansion.
- Theater remains internal-only for this work; no external registry claim or public discovery endpoint was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks remain required.
- Next UI entry: continue reducing adjacent AI workbench and theater states, especially legacy form/footer affordances, popover-able metadata, or Route B/legacy transition chrome that still reads as stacked panels.
