# 2026-07-05 - Theater legacy header meta popover

## Strategic review

- Current goal: continue UI simplification for theater mode and adjacent AI workbench surfaces, especially removing repeated card regions in favor of icons, popovers, sheets, tabs, or flow structure.
- Recent loop context: adjacent assistant workbench surfaces already simplified the mode switch, icon tab rail, suggestion command list, and history list actions. This loop returned to the legacy theater session header, where low-frequency stage/persona metadata was still available through a popover but still looked like a small card surface.
- This loop is not another documentation-only pass: it changes the theater session UI, extends the browser QA harness, records desktop/mobile screenshots, and keeps the existing legacy Route B boundary intact.

## Scope

- Refactored `LegacyHeaderMetaPopover` in `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
- Updated `scripts/theater-legacy-side-rail-qa.mjs` to prove the header metadata popover, source guard, card-free markers, and desktop/mobile screenshots.
- Used read-only subAgent `019f2f41-12c2-7e63-b128-2d8cdacf7a59` for theater UI review. Accepted recommendations: add card-free source markers, make the popover shell opaque and unanimated, keep a row-list marker, and add a source guard proving no scoring or Route B coupling.
- No changes to theater store, theater service, theater API routes, scoring JSON, SPIN state machine, persona enum, Prisma schema, or DB data.

## Implementation

- Kept the header as an icon-first interaction: the visible theater header keeps the back button, title, info icon, live tension pill, and score icon.
- Simplified the metadata disclosure into one flat popover:
  - `rounded-none`
  - `shadow-none`
  - `ring-0`
  - `[animation:none]`
  - `data-theater-legacy-header-meta-popover-card-free="true"`
- Changed the popover label from `Stage` to `劇場舞台` and the persona row label from `Persona` to `角色`.
- Marked the metadata rows as a single list surface with `data-theater-legacy-header-meta-rows-surface="row-list"`.
- Added source-level guards so this legacy header proof cannot silently start depending on `/api/ai/theater/score` or the Route B stage workspace.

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
  - desktop/mobile header metadata is collapsed behind the info icon.
  - popover shell is card-free, opaque, shadow-free, and unanimated.
  - row group is a single `row-list` surface.
  - no nested card chrome or horizontal overflow.
  - pending/scored legacy side rail proofs still pass.

## Screenshots

- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-header-meta-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-header-meta-popover-mobile.png`
- Existing legacy side rail pending/scored screenshots were refreshed by the same QA harness.

## DB / Prisma

- No DB write/read.
- No Prisma schema change.
- Browser proof uses the local demo-auth header, Zustand legacy auto-create flow, and Playwright route mocks for provider responses.
- No `AiUsageLog` write expected because this loop does not make a real provider call.

## NANDA alignment

- No AI module manifest or registry state changed.
- This loop keeps the legacy theater UI as an internal-only surface and preserves least-disclosure behavior by hiding low-frequency metadata behind an icon popover.
- Registry gap unchanged: no external registration, public discovery endpoint, or cross-organization agent access.

## Residual risk / next entry

- Official pnpm commands still require dependency build approval before they can run directly; direct local binary gates passed.
- Next safe adjacent slice: continue removing legacy theater duplicated metadata from the side context rail, or localize the remaining visible `Persona` label in the side rail while keeping the same protected enum/data contract.
- Push remains skipped by prior user instruction.
