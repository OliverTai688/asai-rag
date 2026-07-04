# 2026-07-05 - Theater legacy transcript row list

## Strategic review

- Current goal: continue UI simplification for theater mode and adjacent AI workbench surfaces, especially removing repeated card regions in favor of icons, popovers, sheets, tabs, or flow structure.
- Recent loop context: legacy theater header metadata and side rail context/feedback were already collapsed into icon popovers and a single feedback rail. The remaining nearby card debt was the legacy conversation transcript, where each turn still rendered as a rounded bordered chat bubble.
- This loop is an L2 UI/proof slice: it changes transcript markup, applies read-only subAgent review, extends browser QA assertions, refreshes screenshots, and leaves a local commit-ready slice.

## Scope

- Refactored legacy transcript rendering in `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
- Updated `scripts/theater-legacy-side-rail-qa.mjs` to prove transcript row-list shape, card-free turn content, role ordering, source guards, and no horizontal overflow.
- Used read-only subAgent `019f2f55-8e1c-7302-bba3-3daf0bf111a8` for transcript UI review. Accepted recommendations: convert only the legacy transcript surface, keep `turn.role/content/tensionDelta/id` inputs, add transcript markers, and add source guard exclusions for bubble/card regressions.
- No changes to send flow, theater store, theater service, theater API routes, scoring payload, Route B code, SPIN lookup/state machine, Prisma schema, or DB data.

## Implementation

- Converted the legacy transcript from directional chat bubbles into a flat row-list:
  - empty state remains a separate empty surface.
  - active transcript uses `ol` with `divide-y` and `border-y`.
  - each turn uses `li` with `data-theater-legacy-transcript-turn="true"`.
- Removed remaining bubble chrome from `ConversationTurn`:
  - no `justify-end/start` message direction layout.
  - no `max-w-[88%]`.
  - no `rounded-lg border` message bubble.
  - no role-colored content background.
- Preserved role icon, speaker label, message text, and tension delta as compact row metadata.
- Kept existing typing markers and added `data-theater-legacy-transcript-typing-row="true"`.

## QA / proof

- PASS `node --check scripts/theater-legacy-side-rail-qa.mjs`
- PASS `git diff --check`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- EXPECTED TOOL BLOCKER `pnpm exec tsc --noEmit --pretty false`: stopped before TypeScript execution on existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- EXPECTED TOOL BLOCKER `pnpm lint:changed`: stopped on the same pnpm dependency build approval guard.
- PASS browser QA:
  - `ALLOW_DEV_AUTH_HEADER=true NEXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/next dev --port 3100`
  - `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail node scripts/theater-legacy-side-rail-qa.mjs`
  - exit code `0`
  - transcript starts in empty mode.
  - after one advisor turn and one mocked client reply, transcript switches to `row-list`.
  - transcript renders agent then client rows in order.
  - turn content is card-free.
  - transcript rows avoid chat bubble chrome and horizontal overflow.
  - source guard excludes `justify-end`, `max-w-[88%]`, `rounded-lg`, `bg-card`, provider routes, score routes, and Route B markers.

## Screenshots

- Existing legacy side rail pending/scored screenshots were refreshed by the QA harness and now include the flat row-list transcript after the mocked turn.
- Existing context and feedback detail popover screenshots were refreshed by the same harness.

## DB / Prisma

- No DB write/read.
- No Prisma schema change.
- Browser proof uses the local demo-auth header, Zustand legacy auto-create flow, and Playwright route mocks for provider responses and score payload.
- No `AiUsageLog` write expected because this loop does not make a real provider call.

## NANDA alignment

- No AI module manifest or registry state changed.
- This loop keeps the theater surface internal-only and reduces transcript visual weight without changing provider contracts or exposing private/raw payloads.
- Registry gap unchanged: no external registration, public discovery endpoint, or cross-organization agent access.

## Residual risk / next entry

- Official pnpm commands still require dependency build approval before they can run directly; direct local binary gates passed.
- Next safe adjacent slice: polish the legacy composer/status strip or inspect Route B transcript rows for the same no-bubble row-list treatment if protected Route B scope allows it.
- Push remains skipped by prior user instruction.
