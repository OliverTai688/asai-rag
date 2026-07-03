# 2026-07-03 Theater Game Chat HUD Proof Popover

## Strategic review gate

The current user direction remains theater-mode simplification: do not leave multiple visible card regions on screen; collapse secondary proof into icons, popovers, sheets, tabs, or the interaction flow. Recent loops collapsed Route B source, feedback, red-line, next-turn, context provider, and compliance proof surfaces. This loop continued that same Route B acceptance path in the game chat HUD instead of repeating the compliance/context provider work.

SubAgent: `Planck` completed a read-only scan and recommended a future red-line selected-rule command rail slice. This loop did not pivot to that recommendation because the game chat HUD already had a smaller, active L2 implementation path. The red-line selected-rule command rail is the next recommended entry.

## Implementation

- Collapsed the game chat HUD `AI 回覆`/provider proof field out of the always-visible metric rail.
- Kept only primary HUD metrics visible: `回合`, `角色`, and `狀態提案`.
- Added a card-free icon popover for chat boundary proof with `AI reply`, `Provider call`, `AiUsageLog`, and `Writes CRM fact`.
- Added stable Route B markers for the new HUD proof popover and updated static reconcile coverage.
- Kept this slice UI-only: no theater store, API route, provider, schema, or scoring JSON changes.

## Validation

- `pnpm exec tsc --noEmit --pretty false` blocked before TypeScript by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` blocked by the same pnpm ignored-builds gate.
- `./node_modules/.bin/tsc --noEmit --pretty false` passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` passed for the changed source/script files.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` passed.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` passed with no `FAIL`.
- `git diff --check` passed before browser QA.
- Browser QA passed via `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`.

## Browser proof

- Desktop/mobile QA confirmed the game chat HUD summary remains a single compact icon rail.
- Desktop/mobile QA confirmed `AI reply`, `Provider call`, `AiUsageLog`, and `Writes CRM fact` are hidden until the proof popover opens.
- Desktop/mobile QA confirmed the proof popover is card-free, has no internal horizontal overflow, and preserves the no-provider values.
- Key screenshots refreshed or added:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-game-chat-hud-boundary-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-game-chat-hud-boundary-proof-popover-mobile.png`

## DB, Prisma, and provider boundary

- No schema/Prisma changes.
- Browser QA exercised authorized demo/test Route B session writes only.
- No provider call was made; browser QA reported `Route B session UI proof writes no fake AiUsageLog - before=6 after=6`.
- `AiUsageLog` behavior was not modified.

## NANDA alignment

This UI-only slice preserves the internal Route B agent boundary while improving least-disclosure: chat/provider/write proof remains inspectable through the icon popover, but provider and write-boundary fields are no longer always visible in the main game chat HUD. Registry readiness remains `internal-only`; no external registration, public discovery endpoint, or protocol contract changed.

## Next recommended entry

Continue inside `/theater/[sessionId]` with Planck's recommended red-line selected-rule command rail slice: collapse selected-rule details and proof into one icon/popover command rail while keeping only the decision-critical state visible.

Push skipped by user instruction.
