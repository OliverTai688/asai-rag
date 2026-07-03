# 2026-07-03 Theater Next-turn Guard Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater mode and the adjacent AI workbench by removing permanent proof/state chrome from the main experience.
- Recent loops collapsed next-turn preview proof, source boundary proof, and red-line proof. This loop selected the next-turn guard view because `Auto append=blocked` still lived in the visible summary rail even though it is boundary proof, not decision content.
- Acceptance anchor: keep `Guard` and `Rationale` counts plus the guard/rationale row list visible, while moving auto-append/provider/write/privacy proof into a card-free icon popover.
- Read-only subagent review confirmed this is a safe L2 slice covered by existing browser QA and does not require calling `/next-turn/provider-candidate`.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Added a `data-route-b-next-turn-guard-summary-rail` wrapper with `data-route-b-next-turn-guard-proof-fields="popover"`.
  - Kept only `Guard` and `Rationale` counts in the visible guard summary.
  - Added a card-free guard proof icon rail and popover.
  - Moved `Auto append`, `Provider call`, `AiUsageLog`, `Writes CRM fact`, and `Private dialog` into the guard proof popover.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies guard proof fields are hidden until the popover opens.
  - Verifies guard proof popover is card-free, has no badge/card chrome, has no horizontal overflow, and preserves no-provider/no-CRM-write fields.
  - Saves desktop/mobile guard proof popover screenshots.
- Updated `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.
  - Added required markers for the guard proof rail/popover and QA marker checks.
- Updated `scripts/theater-route-b-next-turn-ui-contract-qa.mjs`.
  - Replaced stale flat preview status rail expectations with preview proof popover expectations.
  - Added a guard proof popover contract and narrowed old chrome detection so `shadow-none` popovers are not treated as legacy shadows.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`; this run also emitted the known transient Prisma bin-link warning.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - pass.
- `node --check scripts/theater-route-b-next-turn-ui-contract-qa.mjs` - pass.
- `node scripts/theater-route-b-next-turn-ui-contract-qa.mjs` - pass.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` plus `rg "FAIL"` check - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, using `next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.
- Covered desktop/mobile Route B session stage, relationship map, group/private chat lanes, comment mode, next-turn preview/source/provider/guard browser, source browser, feedback review, compliance review, and red-line browser.
- Browser QA confirmed `/next-turn/provider-candidate` request count stayed zero.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-guard-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-guard-proof-popover-mobile.png`
- Refreshed QA screenshots include guard, red-line, source, compliance, and stage proof images from the same browser run.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: non-destructive demo/test Route B session proof records only, created by the existing QA script.
- Provider calls: none.
- `AiUsageLog`: theater usage log count stayed unchanged during browser QA.
- No theater enum, scoring JSON, store transition, provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This remains an internal-only presentation slice.
- Least-disclosure improved: guard/rationale evidence stays readable while provider/write/privacy proof is hidden until the advisor opens the guard proof icon.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended entry: avoid provider candidate-ready compaction until a non-provider fixture can exercise that state, or continue with lower-risk proof echoes already covered by browser QA in feedback/compliance adjacent workbench surfaces.
