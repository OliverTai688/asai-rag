# 2026-07-03 Theater Next-turn Preview Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater mode and the adjacent AI workbench by removing permanent proof/state chrome from the main experience.
- Recent loops collapsed red-line proof and source boundary proof. This loop selected the next-turn preview rail because it still mixed decision metadata with proof fields in one always-visible summary rail.
- Acceptance anchor: keep the next-turn preview readable as a decision surface, while moving generation/persistence/provider proof into an icon popover with stable no-provider/no-CRM-write assertions.
- Read-only subagent review recommended this slice, targeting `RouteBNextTurnPreviewPanel` and warning that provider candidate-ready proof should wait because the current browser QA intentionally does not call `/next-turn/provider-candidate`.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Kept visible preview metadata to `Status`, `Scope`, `下一位`, and `對象`, plus the content preview text.
  - Added `data-route-b-next-turn-preview-proof-fields="popover"` to declare that proof fields are no longer permanent rail content.
  - Added a card-free preview proof icon rail and popover.
  - Moved `Text allowed`, `State proposals`, `Writes CRM fact`, `Provider call`, `AiUsageLog`, and `Private dialog` into the preview proof popover.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies preview proof fields are hidden until the icon popover opens.
  - Verifies the preview proof popover is card-free, has no badge/card chrome, has no horizontal overflow, and preserves no-provider/no-CRM-write values.
  - Saves desktop/mobile screenshots for the new preview proof popover.
- Updated `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.
  - Added source markers for the new preview proof rail/popover.
  - Added session QA marker checks for hidden-until-popover and no-provider proof assertions.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - pass.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` plus `rg "FAIL"` check - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, using `next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.
- Covered desktop/mobile Route B session stage, relationship map, group/private chat lanes, comment mode, next-turn preview/source/provider/guard browser, source browser, feedback review, compliance review, and red-line browser.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-proof-popover-mobile.png`
- Refreshed QA screenshots include next-turn preview, compliance candidate proof, red-line boundary proof, and red-line rule selector proof images from the same browser run.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: non-destructive demo/test Route B session proof records only, created by the existing QA script.
- Provider calls: none.
- `AiUsageLog`: theater usage log count stayed unchanged during browser QA.
- No theater enum, scoring JSON, store transition, provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This remains an internal-only presentation slice.
- Least-disclosure improved: next-turn preview now presents role/scope decision metadata first, while provider/write/privacy proof remains one explicit icon interaction away.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended entry: keep provider candidate-ready proof unchanged until a safe non-provider fixture path can exercise it, or continue with lower-risk permanent proof echoes in the next-turn provider/guard workbench that are already covered by browser QA.
