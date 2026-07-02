# 2026-07-02 Theater Home Header Utility Tabs

## Strategic review gate
- Main goal: continue simplifying the theater and adjacent AI workbench experience, following the user direction to avoid multiple card regions and prefer icon, popover, tabs, rows, and compact flow structure.
- Recent loops simplified `/theater` build-mode tabs, enterable-session row list, Step 2 setup panels, and the launch action strip.
- This loop is not a repeat: it targets the top chrome and separates utility popovers from the `建立 / 進入` surface switch.
- Acceptance anchor: `scripts/theater-home-mode-tabs-ui-qa.mjs` now verifies header utility rail, surface tabs, popover card-free rows, and the existing theater home flow on desktop/mobile.

## Scope completed
- Used a read-only subAgent to inspect top utility icons, surface switch placement, `ReviewQueuePopover`, and `HistoryPopover`.
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Moved `建立 / 進入` out of the header action group into a standalone `role="tablist"` surface switch below the header.
  - Added `data-theater-surface-panel="BUILD|ENTER"` around the corresponding surfaces.
  - Consolidated review/history icons into a single lightweight `data-theater-utility-rail`.
  - Removed individual border/paper pill chrome from review/history icon triggers while preserving `aria-label`.
  - Converted review queue popover count blocks and candidate rows from nested rounded cards into hairline row/list surfaces.
  - Converted history popover rows/details from card-like rows into hairline row lists.
- Updated `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Verifies header actions contain one utility rail, two icon triggers, no surface tabs, and no horizontal overflow.
  - Opens review/history popovers and verifies card-free popover markers, no rounded card rows, inline counts, and no overflow.
  - Verifies surface tabs are a two-tab tablist, default to BUILD, switch to ENTER with the row-list surface, hide build-mode tabs, then return to BUILD.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `git diff --check` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3000 node scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3000`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3000` because `pnpm dev` is blocked by the same ignored-builds guard.
- Browser QA proved desktop/mobile:
  - Header utility rail has exactly two icon triggers and no individual bordered button chrome.
  - Header actions do not contain the surface tabs.
  - Review/history popovers are card-free and have no internal horizontal overflow.
  - Surface tabs switch between BUILD and ENTER without exposing build-mode tabs on ENTER.
- Refreshed screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-tabs-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-tabs-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-launch-dock-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-launch-dock-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-enter-row-list-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-enter-row-list-mobile.png`

## DB / Prisma / provider boundary
- Prisma/schema changes: none.
- DB writes: browser QA created one disposable Route B demo session through `/api/theater/route-b/sessions`.
- Provider calls: none.
- `AiUsageLog`: create response proved `usageLogWritten=false`; no provider path was exercised.
- CRM confirmed-fact writes: none from this UI slice.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI/control-flow simplification for the theater entry surface.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Push remains skipped by operator instruction.
- Next suggested entry: move to `/theater/[sessionId]` comment-mode annotation polish, focusing on lightweight annotation controls and avoiding additional panel/card chrome.
