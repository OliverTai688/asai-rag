# 2026-07-03 Theater Red-line Selected Rule Command Rail

## Strategic review gate

The current user direction remains theater-mode simplification: avoid multiple visible card regions and collapse secondary state/proof into icons, popovers, sheets, tabs, or flow structure. Recent loops already moved Route B provider, compliance, game-chat HUD, and selected-rule status proof behind popovers. This loop followed the previous report's next recommended entry: the red-line selected-rule detail still had a second visible strip below the rule selector, so it was a concrete L2 UI/proof slice rather than more documentation.

SubAgent: `Sagan` completed a read-only scan and recommended making the selected-rule surface even smaller: keep rule choice in the selector, leave only proof/action icons in the selected-rule command rail, and move the advisor reminder into the proof popover. That recommendation was incorporated.

## Implementation

- Collapsed the selected-rule detail into a single `icon-rail` command rail.
- Removed the duplicated visible `Selected Rule` eyebrow, repeated rule label, and advisor reminder from the selected-rule surface.
- Moved the advisor reminder into the selected-rule proof popover alongside trigger signals and boundary proof.
- Added a stable `data-route-b-red-line-action-trigger` marker so QA clicks the action icon directly.
- Updated static reconcile coverage and browser QA to verify the visible rail hides duplicated context/state proof while the proof popover preserves the rule context.
- Kept this slice UI-only: no theater store, API route, provider, schema, action-state persistence, or scoring JSON changes.

## Validation

- `pnpm exec tsc --noEmit --pretty false` blocked before TypeScript by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` blocked by the same pnpm ignored-builds gate.
- `./node_modules/.bin/tsc --noEmit --pretty false` passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` passed for the 3 changed source/script files.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` passed.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` passed with no `FAIL`.
- `git diff --check` passed.
- Browser QA passed via `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`.

## Browser proof

- Desktop/mobile QA confirmed the selected-rule command rail contains only the proof/action icons.
- Desktop/mobile QA confirmed duplicated rule context and action-state proof are hidden from the visible selected-rule surface.
- Desktop/mobile QA confirmed the proof popover preserves `代簽`, the advisor reminder, trigger signals, seeded action state, legal boundary, and no-CRM-write proof.
- Desktop/mobile QA confirmed the action trigger is a single icon and opens card-free scoped controls.
- Key screenshots refreshed:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-proof-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-action-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-action-popover-mobile.png`

## DB, Prisma, and provider boundary

- No schema/Prisma changes.
- Browser QA exercised authorized demo/test Route B session writes only.
- No provider call was made; browser QA reported `Route B session UI proof writes no fake AiUsageLog - before=6 after=6`.
- `AiUsageLog` behavior was not modified.

## NANDA alignment

This remains an internal-only presentation slice. It improves least-disclosure for the Route B red-line workflow by keeping compliance/action proof inspectable through scoped popovers, without exposing raw provider payloads or changing any AgentFacts-style route/manifest contract. Registry readiness remains `internal-only`.

## Next recommended entry

Continue inside `/theater/[sessionId]` by auditing the remaining red-line and compliance review popovers for long-form content density. The next useful slice is likely a small mobile polish pass on proof popover height/scroll affordance, or a pass over the adjacent AI workbench toolbar if another always-visible proof echo appears.

Push skipped by user instruction.
