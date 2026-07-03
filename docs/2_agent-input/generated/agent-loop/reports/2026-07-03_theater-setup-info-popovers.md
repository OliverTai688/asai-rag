# 2026-07-03 Theater Setup Info Popovers

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by removing persistent card-like chrome and relying on icon popovers, rails, tabs, and focused flow.
- Recent loops collapsed assistant, dashboard AI insight, and theater Step 1 build-mode summary surfaces. This loop stayed on `/theater` home Step 2, where setup panels were already rail-based but their info popovers still used default rounded/shadow card styling.
- Acceptance anchor: Step 2 setup explanations should remain available behind icon controls, but the popover shells should be card-free and verified across outline/client/interview modes.

## Scope completed
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Converted the outline Route B status popover to a card-free shell.
  - Converted the client-data build explanation popover to a card-free shell.
  - Converted the interview/persona preview popover to a card-free shell.
  - Added stable markers: `data-theater-setup-info-trigger`, `data-theater-setup-info-popover`, and `data-theater-setup-info-popover-card-free`.
- Updated `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Opens setup info popovers for outline/client/interview modes on desktop and mobile.
  - Asserts each setup info popover is card-free, non-rounded, non-shadow, and preserves explanatory detail.
  - Asserts the interview persona popover avoids rounded card rows.
  - Saves dedicated desktop/mobile setup info popover screenshots.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`; this run also emitted a `shadcn` bin creation warning before stopping.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, launched with `PATH="$PWD/node_modules/.bin:$PATH" next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-home-mode-tabs-ui-qa.mjs` - pass.
- Covered:
  - theater home build/enter surface tabs;
  - Step 1 build-mode rail/popover remains card-free;
  - Step 2 outline/client/interview setup surfaces remain card-free;
  - Step 2 setup info popovers are card-free on desktop/mobile;
  - launch dock and enter row list still work;
  - enter row list includes the demo/test Route B session created by the proof;
  - no provider call and no fake `AiUsageLog`;
  - no horizontal overflow.
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-setup-info-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-setup-info-popover-mobile.png`
  - existing theater home mode tabs / mode summary / launch dock / enter row list screenshots refreshed by the full proof.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: one non-destructive demo/test Route B session was created by the existing theater home QA to prove the enter surface row list.
- Provider calls: none.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- No theater enum, scoring JSON, store transition, `/api/ai/theater`, `/api/ai/theater-build`, or client-build BFF contract was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only theater UI presentation slice. It improves least-noise setup guidance without changing protocol contracts, registry readiness, external discovery, provider behavior, or data disclosure.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: inspect `/theater/[sessionId]` stage runtime for any remaining visible card-like feedback/grounding surfaces that can be moved into icon popovers or flat rails without touching Route B runtime/provider contracts.
