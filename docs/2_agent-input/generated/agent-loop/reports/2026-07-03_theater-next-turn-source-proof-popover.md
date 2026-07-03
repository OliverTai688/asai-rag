# 2026-07-03 Theater Next-turn Source Proof Popover

## Strategic review gate
- Main goal: continue simplifying theater runtime surfaces by replacing persistent multi-band proof blocks with icon rails and popovers.
- Recent loops collapsed theater setup info, feedback source proof, assistant workbench switching, and multiple Route B runtime rails. This loop stayed on `/theater/[sessionId]` because the next-turn `來源` view still displayed three visible runtime grounding bands at once.
- Acceptance anchor: next-turn runtime source grounding should remain inspectable and least-disclosure, but the default `來源` view should show one source proof rail rather than three stacked source sections.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced visible meeting signal, relationship edge shadow, and family profile grounding bands with one `Runtime Source Proof` rail.
  - Moved the three grounding details into a card-free popover.
  - Preserved all existing source counts, runtime rows, boundary flags, provider payload flags, graph/CRM write flags, and no-provider proof.
  - Added stable markers: `data-route-b-next-turn-runtime-source-proof-rail`, `data-route-b-next-turn-runtime-source-proof-trigger`, `data-route-b-next-turn-runtime-source-proof-popover`, and `data-route-b-next-turn-runtime-source-proof-row-list`.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the next-turn `來源` view renders one source proof rail or the existing empty grounding state.
  - Verifies runtime grounding bands are hidden until the source proof popover opens.
  - Verifies the popover is card-free, rounded-none/shadow-none, contains one row-list, preserves inline metric rails and row markers, and avoids badge/card chrome.
  - Keeps the nested popover closed by dispatching the same trigger, avoiding parent popover dismissal.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, launched with `PATH="$PWD/node_modules/.bin:$PATH" next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.
- Covered:
  - desktop/mobile Route B session stage;
  - next-turn preview, source, provider, and guard views;
  - new runtime source proof rail and popover;
  - review feedback source proof, compliance review, red-line actions, context browser, and comment annotation mode;
  - no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no horizontal overflow.
- Screenshots refreshed by the full proof, including:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-sources-runtime-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-sources-runtime-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: existing QA created non-destructive demo/test Route B sessions and seeded demo/test turns, red-line action state, feedback review, and compliance intake records for proof.
- Provider calls: none.
- `AiUsageLog`: QA confirmed theater usage log count did not increase.
- No theater enum, scoring JSON, store transition, Route B provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This remains an internal-only presentation slice. It improves least-disclosure runtime source inspection while leaving protocol contracts, registry readiness, external discovery, and provider boundaries unchanged.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: inspect the remaining top-level next-turn tabs and Route B review/compliance detail areas for any duplicated visible summary rails that can be merged into a single toolbar or popover without hiding primary decisions.
