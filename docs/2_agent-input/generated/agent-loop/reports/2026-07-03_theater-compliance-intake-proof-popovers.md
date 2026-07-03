# 2026-07-03 Theater Compliance Intake Proof Popovers

## Strategic review gate

The current user direction is still theater-mode simplification: avoid multiple visible card/proof regions and collapse secondary proof into icons, popovers, sheets, tabs, or flow structure. Recent loops compressed Route B source, feedback, red-line, next-turn, and context provider proof surfaces. This loop continued the same acceptance path inside the adjacent compliance review workbench instead of repeating provider/context proof.

SubAgent: `Boole` performed a read-only scan of remaining `RouteBInlineMetricRail` and boundary proof surfaces. It recommended the compliance intake overview and boundary tabs as the next safe UI-only L2 slice.

## Implementation

- Collapsed compliance overview `Source`, `Provider call`, and `AiUsageLog` proof into a single card-free icon popover.
- Collapsed compliance boundary `Formal finding`, `Real notification`, and `Writes CRM fact` proof into a single card-free icon popover.
- Replaced the visible `notification=false` tab summary with non-field status copy.
- Kept the primary overview metrics visible: `候選`, `需要佐證`, `升級候選`.
- Added stable Route B compliance proof markers and updated static reconcile coverage.

## Validation

- `pnpm exec tsc --noEmit --pretty false` blocked before TypeScript by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` blocked by the same pnpm ignored-builds gate.
- `./node_modules/.bin/tsc --noEmit --pretty false` passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` passed for the 3 changed source/script files.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` passed.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` passed with no `FAIL`.
- `git diff --check` passed before browser QA.
- Browser QA passed via `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`.

## Browser proof

- Desktop/mobile QA confirmed overview proof is hidden until the popover opens and then preserves `Source`, `Provider call=false`, and `AiUsageLog=false`.
- Desktop/mobile QA confirmed boundary proof is hidden until the popover opens and then preserves `Formal finding=false`, `Real notification=false`, and `Writes CRM fact=false`.
- Mobile QA confirmed `notification=false` is no longer visible in the boundary tab summary.
- Key screenshots refreshed or added:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-overview-boundary-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-overview-boundary-proof-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-boundary-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-boundary-proof-popover-mobile.png`

## DB, Prisma, and provider boundary

- No schema/Prisma changes.
- Browser QA exercised authorized demo/test Route B session writes only.
- No provider call was made; browser QA reported `Route B session UI proof writes no fake AiUsageLog — before=6 after=6`.
- `AiUsageLog` behavior was not modified.

## NANDA alignment

This UI-only slice preserves the internal Route B agent boundary while improving least-disclosure: compliance intake proof remains discoverable through icon popovers, but raw boundary fields are no longer always visible in the main theater workbench. Registry readiness remains `internal-only`; no external registration or public discovery endpoint changed.

## Next recommended entry

Continue inside `/theater/[sessionId]` by auditing remaining always-visible proof/key-value summaries in the game-chat HUD, red-line browser, and lower-priority advanced panels. Keep primary decision metrics visible, but move provider/write/legal boundary proof behind one icon popover per surface.

Push skipped by user instruction.
