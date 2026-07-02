# 2026-07-02 Theater Home Mode Tabs

## Strategic review gate
- Main goal: continue simplifying the theater and adjacent AI workbench entry experience, following the user direction to avoid multiple card regions and use icon/tabs/flow structure.
- Recent loops focused on `/theater/[sessionId]` internals: source browsers, review browsers, lane switching, and composer mode dock.
- This loop is intentionally not another Route B session-stage polish pass. It moves upstream to `/theater`, improving how advisors choose a theater creation path before entering the stage.
- Acceptance anchor: `/theater` entry browser proof, client-build browser proof, and the existing Modern Minimal direction for compact operational setup flows.

## Scope completed
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Added `data-theater-entry-flow="true"` to the theater entry surface.
  - Replaced the three large Step 1 build-mode cards with one icon tab rail.
  - Preserved accessible tab labels for `用劇場訪綱建場`, `帶客戶資料建場`, and `從既有訪談轉入`.
  - Added one focused selected-mode summary panel instead of showing three full option cards.
  - Added `data-theater-source-dock`, `data-theater-source-tab`, `data-theater-source-panel`, and `data-theater-launch-dock` markers for continued UI simplification proof.
- Added `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Verifies desktop/mobile `/theater` render one entry flow.
  - Verifies the build-mode dock exposes three tabs, switches modes, has no internal overflow, and reaches Step 2 with one launch dock.
  - Saves Step 1 mode-tab and Step 2 launch-dock screenshots.
- Updated `package.json`.
  - Added `theater:home-mode-tabs-ui-qa`.
- Updated `scripts/theater-client-build-qa.mjs`.
  - Adjusted browser flow to use the new tab role and the explicit `下一步：確認素材` step before selecting a client.

## SubAgent review
- Gauss performed a read-only scan and recommended `/theater` setup/list flow as the next low-risk slice.
- It confirmed this is not repetitive with recent Route B session-stage work because this changes the theater entry flow, not the stage internals.
- It also suggested future follow-up work: remove Step 2 panel Card wrappers and convert the enter-session grid into a compact row list.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3000 node scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3000 node scripts/theater-client-build-qa.mjs` - pass.
- `git diff --cached --check` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass, including the new QA script.

## Browser proof
- Local server: `http://127.0.0.1:3000`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3000` because `pnpm dev` is blocked by the same ignored-builds guard.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-tabs-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-tabs-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-launch-dock-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-launch-dock-mobile.png`
- Existing client-build proof screenshots were refreshed:
  - `docs/06_audits-and-reports/screenshots/lv3-theater-client-build/2026-06-20-theater-client-build-desktop.png`
  - `docs/06_audits-and-reports/screenshots/lv3-theater-client-build/2026-06-20-theater-client-build-mobile.png`

## DB / Prisma / provider boundary
- Prisma/schema changes: none.
- DB writes: `theater-client-build-qa` created disposable QA clients plus family member/policy context for the deterministic theater client-build proof.
- Provider calls: none; `theater-client-build-qa` reports no provider route invoked.
- `AiUsageLog`: no provider path was exercised by this slice.
- CRM confirmed-fact writes: none from the theater home UI slice.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI/control-flow simplification for the theater entry surface.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Push remains skipped by operator instruction.
- Next suggested entry: finish the `/theater` entry simplification by removing Step 2 setup panel `Card` wrappers and converting `EnterTheaterView` from a grid-card wall into a compact row list with an icon action.
