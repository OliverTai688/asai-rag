# 2026-07-03 Route B Red-Line Rule Popover

## Strategic Review Gate
- Main goal: continue Theater Route B simplification toward a single stage experience with relationship map, chat/comment mode, and low-noise review tools.
- Recent loops flattened review tabs, review toolbars, selector row-lists, and review detail badges. This loop targets the next distinct UI bottleneck: the severe red-line browser's long horizontal numbered rule tab rail.
- Acceptance anchor: the severe red-line browser must still select one rule, preserve existing action-state controls and persistence boundaries, render desktop/mobile without overflow, and keep provider/no fake `AiUsageLog`/no confirmed CRM write proof unchanged.

## Completed Slice
- Replaced the always-visible horizontal numbered red-line rule tab rail with one selected-rule `PopoverTrigger`.
- The full rule selector now opens in a controlled popover as a flat `divide-y` row-list with `role="tablist"` / `role="tab"` semantics preserved.
- Selecting a rule closes the selector popover and keeps the existing selected detail plus action-state popover flow intact.
- Selected rule status now renders as a flat `border-y` metadata rail instead of a badge.
- Trigger signals now render as a divided row-list instead of rounded signal badges.
- Added stable markers for the new selector trigger, popover, row-list, active row, selected-rule status rail, and signal row-list.
- Browser QA now clicks the rule selector trigger, asserts the popover row-list, captures selector popover screenshots, then continues through the existing red-line action popover proof.

## SubAgent
- Read-only subAgent `019f26f9-4fb6-7251-be03-9f971474176a` (Hooke) inspected the severe red-line panel and QA scripts.
- Adopted recommendation: use one popover trigger for the selected rule, put all rules inside a flat row-list popover, preserve `activeRuleId`, `setActiveRuleId`, action states, and provider/store/scoring contracts.
- Preserved constraints: no API/store/Theater enum/scoring JSON/provider/AiUsageLog/Prisma changes.

## Validation
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `git diff --check`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - QA log: 373 PASS lines, 0 FAIL lines.
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log: 649 PASS lines, 0 FAIL lines.
  - desktop/mobile red-line rule selector collapses into one popover trigger.
  - desktop/mobile rule selector popover is card-free, opens a flat row-list, has one active row, and has no horizontal overflow.
  - desktop/mobile selected rule status uses a flat rail; trigger signals use a flat row-list; selected detail avoids badge clusters.
  - No fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- New selector popover evidence:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-selector-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-selector-popover-mobile.png`
- Refreshed adjacent action popover evidence:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-action-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-action-popover-mobile.png`

## DB / Prisma / Provider Boundary
- No schema changes, Prisma generate/validate/db push, or DB migration.
- No API route, BFF payload, theater store, Theater enum, provider append/candidate contract, scoring JSON, or statePatch behavior changed.
- Browser proof uses existing no-provider seeded QA paths and reads/saves through established guarded development test routes.
- No raw provider payload, external notification, confirmed CRM fact write, or fake `AiUsageLog` introduced.

## NANDA Alignment
- No AI route, manifest, adapter boundary, registry endpoint, public discovery, or cross-org agent access changed.
- This is UI/proof hardening only; AgentFacts-style readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. The existing pnpm ignored-builds approval remains the recurring local tooling blocker.

## Next Recommended Entry
- Continue adjacent Route B simplification by reviewing remaining sidebar/sheet advanced controls for duplicated metadata rails, or move to AI workbench entry polishing if the theater red-line surface is now acceptable.
