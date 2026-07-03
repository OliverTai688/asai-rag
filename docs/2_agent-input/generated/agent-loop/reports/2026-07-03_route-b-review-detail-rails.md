# 2026-07-03 Route B Review Detail Rails

## Strategic Review Gate
- Main goal: continue the Theater Route B interface simplification loop, keeping the stage as a relationship map + chat/comment workspace while removing remaining multi-card and pill badge clusters from adjacent review surfaces.
- Recent loops completed stage header rails, settings rails, review tab rails, toolbar rails, and selector row-lists. This loop is not repeating outer navigation polish; it targets the next visible detail-layer chrome: perspective evidence badges, red-line status badges, and compliance candidate evidence badges.
- Acceptance anchor: `/theater/[sessionId]` feedback and compliance review detail panes must keep the same selected items, evidence counts, candidate proof, provider guard, and no confirmed CRM write boundary, while rendering as flat rails or row-lists on desktop and mobile.

## Completed Slice
- `RouteBFeedbackReviewPanel` perspective detail now renders evidence through `RouteBInlineMetricRail` instead of a flex cluster of outline badges.
- `RouteBFeedbackReviewPanel` red-line detail status now uses a flat border-y metadata rail instead of a rounded status badge.
- `RouteBComplianceReviewIntakePanel` candidate detail status now uses a flat status rail, preserving destructive text state without badge chrome.
- Compliance candidate evidence references now render as a flat divided row-list with source surface and safe summary, replacing rounded evidence badges.
- Added stable card-free markers for review detail assertions, including `data-route-b-feedback-perspective-detail-card-free`, `data-route-b-feedback-red-line-detail-status-rail`, `data-route-b-compliance-candidate-evidence-row-list`, and per-row evidence markers.
- `scripts/theater-route-b-session-ui-qa.mjs` now verifies the new detail rails/row-lists, absence of badge/card clusters, and no internal horizontal overflow for feedback and compliance detail panes.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` now reconciles the new source markers and session QA coverage strings.

## SubAgent
- Read-only subAgent `019f26ed-0a1f-7103-99c3-0e94467ccca3` (Lorentz) reviewed the current Route B review/compliance surface.
- Adopted recommendation: prioritize `RouteBFeedbackReviewPanel` perspective evidence badge cluster, then red-line status, then `RouteBComplianceReviewIntakePanel` candidate status/evidence badges.
- Preserved constraints from the recommendation: no API/store/Theater enum/scoring JSON/provider/AiUsageLog/Prisma changes; only simplify visible structure and strengthen proof.

## Validation
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `git diff --check`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - QA log: 346 PASS lines, 0 FAIL lines.
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log: 637 PASS lines, 0 FAIL lines.
  - desktop/mobile feedback perspective detail evidence uses one inline metric rail and avoids badge clusters.
  - desktop/mobile feedback red-line detail status uses a flat rail and avoids badge clusters.
  - desktop/mobile compliance candidate detail status uses a flat rail, evidence uses a flat row-list, and avoids badge clusters.
  - No internal horizontal overflow in the touched detail panes.
  - No fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Refreshed by full browser proof under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.
- Updated views in git diff:
  - `route-b-session-stage-feedback-browser-desktop.png`
  - `route-b-session-stage-compliance-browser-desktop.png`
  - `route-b-session-stage-compliance-browser-mobile.png`

## DB / Prisma / Provider Boundary
- No schema changes, Prisma generate/validate/db push, or DB migration.
- No API route, BFF payload, theater store, Theater enum, provider append/candidate contract, scoring JSON, or statePatch behavior changed.
- Browser proof uses existing no-provider seeded QA paths and reads the review/compliance states; it does not click provider generation actions.
- No raw provider payload, external notification, confirmed CRM fact write, or fake `AiUsageLog` introduced.

## NANDA Alignment
- No AI route, manifest, adapter boundary, registry endpoint, public discovery, or cross-org agent access changed.
- This loop improves the internal UI/proof surface for Route B only; existing AgentFacts-style readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. The existing pnpm ignored-builds approval remains the recurring local tooling blocker.

## Next Recommended Entry
- Continue Route B simplification by collapsing the long severe-red-line rule tab rail into a compact icon rail or sheet-backed rule browser, while preserving relationship map, chat/comment mode, no-provider guard, and no-confirmed-CRM-write proof.
