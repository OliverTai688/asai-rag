# 2026-07-02 Theater Home Launch Strip

## Strategic review gate
- Main goal: continue simplifying the theater and adjacent AI workbench experience, following the user direction to avoid multiple card regions and prefer icon, popover, tabs, rows, and compact flow structure.
- Recent loops simplified `/theater` build-mode tabs, enterable-session row list, and Step 2 setup panels.
- This loop is not a repeat: it targets the remaining large Step 2 launch dock and converts it from an inverted card-like block into a compact action strip.
- Acceptance anchor: `scripts/theater-home-mode-tabs-ui-qa.mjs` now verifies the launch dock across outline/client/interview modes on desktop/mobile.

## Scope completed
- Used a read-only subAgent to inspect the launch dock, `LaunchStat`, and QA selectors.
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Changed `data-theater-launch-dock` from `rounded-2xl border border-ink bg-ink p-5 text-paper` to a hairline `bg-paper/60` action strip.
  - Kept `handlePrimary`, `primary.disabled`, the single CTA, store behavior, API behavior, and Route B contract unchanged.
  - Moved the explanatory note into the left stat group so the dock remains compact.
  - Changed `LaunchStat` to neutral `text-muted-foreground` / `text-ink` instead of inverted text.
  - Added stable selectors: `data-theater-launch-dock-style`, `data-theater-launch-dock-card-free`, `data-theater-launch-stats`, `data-theater-launch-stat`, `data-theater-launch-note`, and `data-theater-launch-primary`.
- Updated `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Verifies outline/client/interview launch docks are strip-style, card-free, not `rounded-2xl`, not `bg-ink`, not `text-paper`, not `p-5`, and have no internal horizontal overflow.
  - Verifies expected stat counts: outline/client 2, interview 4.
  - Verifies a single primary launch button and concise note.
  - Verifies compact height: desktop <= 96px, mobile <= 170px.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `git diff --check` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3000 node scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3000`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3000` because `pnpm dev` is blocked by the same ignored-builds guard.
- Browser QA proved launch dock compact heights:
  - Desktop outline/client/interview: `90.5px`.
  - Mobile outline/client/interview: `142.5px`.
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
- Next suggested entry: continue adjacent AI workbench simplification by reviewing `/theater` top utility icons and review/history popovers for redundant chrome, or move to `/theater/[sessionId]` comment-mode annotation polish.
