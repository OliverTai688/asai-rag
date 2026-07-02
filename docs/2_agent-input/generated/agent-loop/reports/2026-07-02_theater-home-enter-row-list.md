# 2026-07-02 Theater Home Enter Row List

## Strategic review gate
- Main goal: continue simplifying the theater and adjacent AI workbench entry experience, following the user direction to avoid multiple card regions and prefer icon/tabs/flow structure.
- Recent loops simplified `/theater/[sessionId]` stage internals and then the `/theater` build-mode selector.
- This loop is not a repeat of the mode-tab pass: it targets the adjacent `進入劇場` surface on `/theater`, replacing the session grid-card wall with a compact row list.
- Acceptance anchor: `/theater` entry browser proof in `scripts/theater-home-mode-tabs-ui-qa.mjs`.

## Scope completed
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Changed `EnterTheaterView` loading state from a grid of skeleton cards to a row-list skeleton.
  - Changed empty state from a `Card/CardContent` wrapper to an unframed dashed row section.
  - Changed available theater sessions from a responsive card grid to a `data-theater-enter-row-list` list with one `data-theater-enter-row` per session.
  - Replaced the visible `建立新劇場` text button with an icon button carrying `aria-label="建立新劇場"`.
  - Kept each row as the navigation target and preserved status, character count, and updated date.
- Updated `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Creates one disposable Route B session before browser proof.
  - Verifies the created session remains no-provider and does not fake `AiUsageLog`.
  - Opens the `進入` surface on desktop/mobile, verifies row-list markers, confirms the newly created row is present, and checks overflow.
  - Saves new desktop/mobile enter-row-list screenshots.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3000 node scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `git diff --check` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3000`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3000` because `pnpm dev` is blocked by the same ignored-builds guard.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-enter-row-list-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-enter-row-list-mobile.png`
- Refreshed screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-tabs-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-tabs-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-launch-dock-desktop.png`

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
- Next suggested entry: remove the remaining Step 2 setup panel `Card` wrappers (`OutlineModePanel`, `ClientModePanel`, `InterviewSetupPanel`) and keep the single launch dock as the only heavy action region.
