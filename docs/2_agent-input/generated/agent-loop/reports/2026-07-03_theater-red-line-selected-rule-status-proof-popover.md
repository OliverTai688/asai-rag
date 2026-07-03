# 2026-07-03 Theater Red-line Selected Rule Status Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater mode so the stage keeps the relationship map, chat lane, and advanced workbench as the experience structure, while boundary/state proof moves behind icons and popovers.
- Recent loops collapsed next-turn, feedback, compliance, and selected-rule signal proof into icon rails/popovers. This loop continued the same acceptance path because the selected red-line rule still exposed status/action state as visible rails in the red-line browser.
- Acceptance anchor: selected-rule context stays visible for advisor awareness, but rule status, severity, detection, action state, action label, evidence policy, legal boundary, and CRM-write proof must live in one card-free proof popover.
- Subagent review was incorporated: it flagged remaining selected-rule state echoes in the trigger and action row, plus stale QA markers. This loop addressed those echoes and reconciled the QA harness.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Removed the selected-rule state text from the rule selector trigger.
  - Removed the visible selected-rule status rail and action-state row copy.
  - Kept rule label/advisor reminder visible in the selected-rule detail.
  - Moved `Rule status`, `Severity`, `Detection`, `Action state`, `Action label`, `Evidence`, `Reason code`, `Evidence ref`, `Legal advice`, and `Writes CRM fact` into the existing selected-rule proof popover.
  - Kept the action chooser as a single icon popover trigger.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Reads seeded red-line action state before asserting selected-rule proof values.
  - Verifies the rule selector trigger and action rail no longer leak state proof text.
  - Verifies selected-rule proof popover preserves seeded values such as `WATCHLIST_ONLY`, `SEVERE`, `IMMEDIATE`, `ESCALATE`, `升級審閱`, and `requires-evidence-or-mark-not-applicable`.
  - Uses real tab clicks and waits for active view markers in feedback/compliance QA, avoiding stale synthetic-event timing.
- Updated `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.
  - Rebased stale source and session-QA markers from visible status/grounding rails to current proof-popover and summary-rail markers.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - pass.
- `git diff --check` - pass.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` plus `rg "FAIL"` check - pass, no stale fail markers.

## Browser / DB proof
- Local server: `http://localhost:3100`, using `next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.
- Covered desktop/mobile Route B session stage, relationship map, chat lanes, comment mode, feedback review, compliance review, next-turn preview/source proof, red-line rule selector, selected-rule proof popover, and red-line action popover.
- QA confirmed no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, and no horizontal overflow.
- Refreshed screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`, including:
  - `route-b-session-stage-red-line-rule-proof-popover-desktop.png`
  - `route-b-session-stage-red-line-rule-proof-popover-mobile.png`
  - `route-b-session-stage-red-line-action-popover-desktop.png`
  - `route-b-session-stage-red-line-action-popover-mobile.png`
  - `route-b-session-stage-red-line-rule-selector-popover-desktop.png`
  - `route-b-session-stage-red-line-rule-selector-popover-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: non-destructive demo/test Route B session proof records only, created by the existing QA script.
- Provider calls: none.
- `AiUsageLog`: theater usage log count stayed unchanged during browser QA.
- No theater enum, scoring JSON, store transition, provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This remains an internal-only presentation slice. It improves least-disclosure by hiding operational proof/state values until the user opens the proof icon.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended entry: continue trimming the red-line workbench chrome around action choice/history, or move to the next visible state/proof echo found by browser QA.
