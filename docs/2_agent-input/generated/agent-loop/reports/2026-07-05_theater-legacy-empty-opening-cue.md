# 2026-07-05 - Theater legacy empty opening cue

## Strategic review

- Current goal: continue UI simplification for theater mode and adjacent AI workbench surfaces, especially removing repeated card regions in favor of icons, popovers, sheets, tabs, or flow structure.
- Recent loop context: legacy header metadata, side rail context/feedback, and transcript turns were already flattened. The remaining nearby card-like area was the empty conversation state, which still used a centered dashed block.
- This loop is an L2 UI/proof slice: it changes only empty transcript presentation, applies read-only subAgent review, extends QA assertions, refreshes screenshots, and keeps the theater data flow untouched.

## Scope

- Refactored `EmptyConversation` in `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
- Updated `scripts/theater-legacy-side-rail-qa.mjs` to prove the empty state is a flat opening cue and cannot regress to dashed/card-like styling.
- Used read-only subAgent `019f2f61-305f-7693-944c-441b0201278c` for empty state review. Accepted recommendations: add `data-theater-legacy-empty-chat-surface="opening-cue"`, assert row shape, exclude dashed/background/centered block classes, and add source proof with route exclusions.
- No changes to send flow, theater store, theater service, theater API routes, scoring payload, Route B code, SPIN lookup/state machine, Prisma schema, or DB data.

## Implementation

- Converted the empty transcript state from a centered dashed block into a flat opening cue row:
  - left icon
  - right copy stack
  - `border-y` hairline only
  - `text-left`
  - no `border-dashed`, `bg-muted`, `rounded-lg`, `text-center`, or `py-8`
- Preserved the existing starter guidance copy:
  - `模擬開始`
  - `先用一句開場或核心問題切入，觀察緊張度如何變化。`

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
  - empty transcript starts in empty mode.
  - empty chat state declares card-free strip.
  - empty chat state uses flat opening cue.
  - starter copy remains visible.
  - rest of legacy theater side rail, transcript, score, and feedback detail proofs still pass.

## Screenshots

- Existing legacy side rail pending/scored screenshots were refreshed by the QA harness and now include the flat opening cue.
- Existing context and feedback detail popover screenshots were refreshed by the same harness.

## DB / Prisma

- No DB write/read.
- No Prisma schema change.
- Browser proof uses the local demo-auth header, Zustand legacy auto-create flow, and Playwright route mocks for provider responses and score payload.
- No `AiUsageLog` write expected because this loop does not make a real provider call.

## NANDA alignment

- No AI module manifest or registry state changed.
- This loop keeps the theater surface internal-only and reduces UI weight without changing provider contracts or exposing private/raw payloads.
- Registry gap unchanged: no external registration, public discovery endpoint, or cross-organization agent access.

## Residual risk / next entry

- Official pnpm commands still require dependency build approval before they can run directly; direct local binary gates passed.
- Next safe adjacent slice: polish the legacy composer/status strip, or inspect Route B transcript rows if protected Route B scope allows the same flat row-list treatment.
- Push remains skipped by prior user instruction.
