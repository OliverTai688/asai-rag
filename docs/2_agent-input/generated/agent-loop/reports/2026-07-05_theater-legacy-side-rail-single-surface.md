# 2026-07-05 - Theater legacy side rail single surface

## Strategic review

- Current goal: continue UI simplification for theater mode and adjacent AI workbench surfaces, especially removing repeated card regions in favor of icons, popovers, sheets, tabs, or flow structure.
- Recent loop context: the legacy theater header metadata popover was simplified in the previous loop. The remaining nearby issue was the legacy side rail, which still split context, traits, SPIN summary, pending feedback, score rows, and feedback details into multiple stacked regions.
- This loop is an L2 UI/proof slice, not a documentation pass: it changes the side rail layout, applies read-only subAgent review, extends the Playwright QA harness, captures new desktop/mobile screenshots, and creates a commit-ready code slice.

## Scope

- Refactored `LegacySessionSideRail` in `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
- Updated `scripts/theater-legacy-side-rail-qa.mjs` to prove the new single-surface side rail, context popover, feedback detail popovers, source guard, no nested card chrome, and no Route B/scoring coupling.
- Used read-only subAgent `019f2f4b-37f3-7260-94ca-b6c53fa8e973` for side rail UI review. Accepted recommendations: one side rail surface, one context icon popover, two feedback detail icon popovers, explicit markers, and source-level guards.
- No changes to theater store, theater service, theater API routes, scoring payload, Route B code, SPIN state machine, Prisma schema, or DB data.

## Implementation

- Converted the legacy side rail from context + feedback stacked regions into one feedback rail:
  - `data-theater-legacy-side-rail-layout="single-surface"`
  - `data-theater-legacy-side-rail-command-strip="true"`
- Moved duplicated side rail metadata behind `查看演練脈絡` icon popover:
  - role/persona label
  - difficulty
  - status
  - tension
  - SPIN summary state
  - persona traits
- Kept the score rows visible as the primary feedback reading surface and marked them as a row list.
- Converted `錯失契機` and `建議說法` from stacked `<details>` regions into two icon popovers.
- Kept all popovers flat: `rounded-none`, `shadow-none`, `ring-0`, `[animation:none]`, opaque background, no nested card chrome.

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
  - desktop/mobile side rail declares `single-surface`.
  - visible side rail hides context metadata and keeps one command strip.
  - context popover keeps stage metadata, traits, SPIN fallback, row-list marker, opaque card-free shell.
  - score rows remain visible and row-list marked.
  - feedback details render as two icon popovers, not stacked details regions.
  - pending/scored legacy side rail proofs still have no horizontal overflow.

## Screenshots

- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-side-context-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-side-context-popover-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-feedback-detail-missed-opportunities-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-feedback-detail-missed-opportunities-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-feedback-detail-improved-phrasing-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-feedback-detail-improved-phrasing-mobile.png`
- Existing legacy side rail pending/scored and header metadata screenshots were refreshed by the same QA harness.

## DB / Prisma

- No DB write/read.
- No Prisma schema change.
- Browser proof uses the local demo-auth header, Zustand legacy auto-create flow, and Playwright route mocks for provider responses and score payload.
- No `AiUsageLog` write expected because this loop does not make a real provider call.

## NANDA alignment

- No AI module manifest or registry state changed.
- This loop keeps the theater surface internal-only and strengthens least-disclosure UI by hiding low-frequency context and scoring detail behind explicit icon popovers.
- Registry gap unchanged: no external registration, public discovery endpoint, or cross-organization agent access.

## Residual risk / next entry

- Official pnpm commands still require dependency build approval before they can run directly; direct local binary gates passed.
- Next safe adjacent slice: inspect whether the legacy chat bubbles can be made less card-like without reducing readability, or continue theater composer/status polish if no higher-priority issue appears.
- Push remains skipped by prior user instruction.
