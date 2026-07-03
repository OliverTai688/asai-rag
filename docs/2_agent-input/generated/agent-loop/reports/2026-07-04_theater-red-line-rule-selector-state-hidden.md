# 2026-07-04 Theater Red-line Rule Selector State Hidden

## Strategic review gate

The current user direction remains theater-mode simplification: avoid multiple visible card/proof regions and collapse secondary state/proof into icons, popovers, tabs, sheets, or flow structure. Recent loops compressed the game chat HUD, compliance proof, selected-rule detail, and selected-rule action controls. This loop continued the same Route B acceptance path because the red-line rule selector popover still displayed raw action-state strings beside every rule row, even though that state already exists in data markers and the selected-rule proof popover.

SubAgent: `Mill` completed a read-only scan and confirmed the intended boundary: rule selector rows should show only index + rule label, while `data-route-b-red-line-rule-tab-state` preserves state for QA/logic and the selected-rule proof popover remains the visible place for `Action state`/`Action label`.

## Implementation

- Removed visible action-state text from red-line rule selector rows.
- Kept `data-route-b-red-line-rule-tab-state={state.toLowerCase()}` and added `data-route-b-red-line-rule-tab-state-surface="data-attribute"`.
- Updated browser QA to verify:
  - each selector row only shows index and rule label;
  - state remains in allowed lowercase data attributes;
  - raw enum strings and Chinese action labels are absent from the selector row text;
  - proof popover still preserves seeded action state and action label.
- Updated static reconcile coverage for the new marker and QA phrases.
- Kept this slice UI-only: no theater store, API route, provider, schema, persistence, or scoring JSON changes.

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

- Desktop/mobile QA confirmed the rule selector popover is still card-free and has no horizontal overflow.
- Desktop/mobile QA confirmed rule rows only show index and rule label.
- Desktop/mobile QA confirmed `escalate` and `evidence_needed` remain available as data attributes while visible row text hides raw state and action labels.
- Desktop/mobile QA confirmed selected-rule proof popover still preserves `Action state`, `Action label`, `ESCALATE`, and `升級審閱`.
- Key screenshots refreshed:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-selector-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-selector-popover-mobile.png`

## DB, Prisma, and provider boundary

- No schema/Prisma changes.
- Browser QA exercised authorized demo/test Route B session writes only.
- No provider call was made; browser QA reported `Route B session UI proof writes no fake AiUsageLog - before=6 after=6`.
- `AiUsageLog` behavior was not modified.

## NANDA alignment

This remains an internal-only presentation slice. It improves least-disclosure by keeping action-state proof out of the rule-picking UI while preserving the internal state marker and proof-popover evidence. No AgentFacts-style manifest, public discovery, provider adapter, or registry readiness state changed.

## Next recommended entry

Continue inside `/theater/[sessionId]` only if another visible selector or toolbar leaks proof/state text. Otherwise, pivot to adjacent AI workbench surfaces and apply the same pattern: visible controls for intent, popover/sheet proof for state and boundaries.

Push skipped by user instruction.
