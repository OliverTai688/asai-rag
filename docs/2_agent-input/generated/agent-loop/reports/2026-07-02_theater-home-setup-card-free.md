# 2026-07-02 Theater Home Setup Card-Free Panels

## Strategic review gate
- Main goal: continue the theater and adjacent AI workbench simplification loop, following the user direction to avoid multiple card regions and prefer icon, popover, tabs, rows, and experience-flow structure.
- Recent loops simplified `/theater/[sessionId]` stage controls, `/theater` build-mode tabs, and the enterable-session row list.
- This loop is not a repeat: it targets `/theater` Step 2 setup panels, removing the remaining `Card/CardContent` wrappers from the build flow while preserving the single launch dock.
- Acceptance anchor: `scripts/theater-home-mode-tabs-ui-qa.mjs` now verifies all three setup modes are card-free on desktop/mobile.

## Scope completed
- Used a read-only subAgent to inspect Step 2 setup panel card remnants and QA selectors.
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Removed `Card/CardContent` from `OutlineModePanel`, `ClientModePanel`, and `InterviewSetupPanel`.
  - Added `data-theater-setup-surface` and `data-theater-setup-card-free` markers for outline/client/interview setup panels.
  - Moved Route B status and client-build explanation into icon popovers.
  - Changed interview goals, difficulties, SPIN source rows, client rows, and persona preview toward row/segmented surfaces.
  - Changed client build review from a nested card-like block into a hairline review section with inline counts and row lists.
- Updated `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Verifies outline, client, and interview setup panels are active, card-free, without `.shadow-none` card shells, and without internal horizontal overflow.
  - Keeps the existing launch dock and enter-session row-list browser proof.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `git diff --check` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3000 node scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3000`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3000` because `pnpm dev` is blocked by the same ignored-builds guard.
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
- Next suggested entry: compress `data-theater-launch-dock` from a large rounded block into a thinner action strip while keeping a single primary CTA and avoiding mobile fixed-bottom overlap.
