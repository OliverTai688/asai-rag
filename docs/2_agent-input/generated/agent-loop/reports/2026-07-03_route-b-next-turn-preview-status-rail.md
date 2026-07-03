# 2026-07-03 Route B Next-Turn Preview Status Rail

## Strategic Review Gate
- Main goal: continue the Theater Route B simplification loop, keeping the stage as relationship map + chat/comment workspace while removing remaining multi-card and badge clusters from the adjacent next-turn preview surface.
- Recent loops completed provider command rails, source rails, review detail rails, and header metric rails. This loop is not repeating provider proof or source browsing; it targets the preview metadata strip that still rendered as three pill badges.
- Acceptance anchor: `/theater/[sessionId]` next-turn preview must keep no-provider draft status, scope, generated-text guard, provider boundary proof, and no fake `AiUsageLog`, while rendering as a card-free rail on desktop and mobile.

## Completed Slice
- `RouteBNextTurnPreviewPanel` preview tab now renders draft status, scope, and `generatedTextAllowed` through a flat `border-y` metadata rail instead of rounded badge pills.
- Added stable markers: `data-route-b-next-turn-preview-status-rail="true"` and `data-route-b-next-turn-preview-status-rail-card-free="true"`.
- `scripts/theater-route-b-session-ui-qa.mjs` now refreshes the no-provider next-turn draft, verifies the preview rail, rejects badge/card/shadow chrome inside it, checks no horizontal overflow, and saves desktop/mobile screenshots.
- `scripts/theater-route-b-next-turn-ui-contract-qa.mjs` now checks the flat rail contract instead of the stale `generatedTextAllowed=` pill text.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` now reconciles the new source markers and QA labels.

## SubAgent
- Read-only subAgent `019f271f-31f6-79e3-ae0d-d48f38424039` (Franklin) reviewed the current Route B next-turn surface.
- Adopted recommendation: keep this loop scoped to the preview status metadata rail and update the stale static `generatedTextAllowed=` assertion.
- Preserved constraints from the recommendation: no API/store/Theater enum/scoring JSON/provider/AiUsageLog/Prisma changes; only simplify visible structure and strengthen proof.
- SubAgent was closed after its read-only result was incorporated.

## Validation
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node --check scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
  - QA log: 35 PASS lines, 0 FAIL lines.
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - QA log: 390 PASS lines, 0 FAIL lines.
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log: 665 PASS lines, 0 FAIL lines.
  - desktop/mobile next-turn preview status metadata uses the flat card-free rail.
  - desktop/mobile preview rail rejects rounded badge clusters, `bg-paper`, `bg-card`, and shadow chrome.
  - desktop/mobile touched preview area has no internal horizontal overflow.
  - No fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-desktop.png`
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-mobile.png`

## DB / Prisma / Provider Boundary
- No schema changes, Prisma generate/validate/db push, or DB migration.
- No API route, BFF payload, theater store, Theater enum, provider append/candidate contract, scoring JSON, or statePatch behavior changed.
- Browser proof uses the existing no-provider seeded QA path and does not click provider generation actions.
- No raw provider payload, external notification, confirmed CRM fact write, or fake `AiUsageLog` introduced.

## NANDA Alignment
- No AI route, manifest, adapter boundary, registry endpoint, public discovery, or cross-org agent access changed.
- This loop improves the internal UI/proof surface for Route B only; existing AgentFacts-style readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. The existing pnpm ignored-builds approval remains the recurring local tooling blocker.

## Next Recommended Entry
- Continue Route B simplification at the next-turn Sources runtime grounding panels around `RouteBNextTurnPreviewPanel`: replace remaining runtime grounding badge clusters with a compact metric rail or divided row-list, scoped to source proof only.
