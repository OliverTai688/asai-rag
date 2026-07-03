# 2026-07-03 Theater Build Mode Summary Rail

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by replacing persistent mini-cards with icon-led rails and popovers.
- Recent loops collapsed assistant and dashboard AI surfaces into card-free rails/popovers. This loop follows the previous read-only subAgent recommendation and targets `/theater` home Step 1, where the selected build-mode summary still appeared as a rounded mini-card below the mode tabs.
- Acceptance anchor: theater home should keep the build-mode choice visible, but move explanatory copy into an icon popover and preserve the existing build/enter flow.

## Scope completed
- Updated `src/app/(dashboard)/theater/page.tsx`.
  - Replaced the Step 1 build-mode summary rounded card with a flat `border-y` inline rail.
  - Kept the selected mode label and icon visible.
  - Moved selected-mode explanatory copy into an icon-only `查看建場方式說明` popover.
  - Added stable markers: `data-theater-build-mode-summary-card-free`, `data-theater-build-mode-summary-surface="inline-rail"`, `data-theater-build-mode-summary-trigger`, `data-theater-build-mode-summary-popover`, and `data-theater-build-mode-summary-popover-card-free`.
- Updated `scripts/theater-home-mode-tabs-ui-qa.mjs`.
  - Asserts each build mode summary is an inline card-free rail.
  - Opens the summary popover for outline/client/interview modes on desktop and mobile.
  - Asserts the popover is card-free, non-rounded, non-shadow, and preserves explanatory copy.
  - Saves dedicated desktop/mobile summary popover screenshots.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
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
  - Step 1 source dock and three build-mode tabs;
  - outline/client/interview summary rail and popover on desktop/mobile;
  - Step 2 setup panels and launch dock remain card-free;
  - enter row list includes the demo/test Route B session created by the proof;
  - no provider call and no fake `AiUsageLog`;
  - no horizontal overflow.
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-summary-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/theater-home-mode-summary-popover-mobile.png`
  - existing theater home mode tabs / launch dock / enter row list screenshots refreshed by the full proof.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: one non-destructive demo/test Route B session was created by the existing theater home QA to prove the enter surface row list.
- Provider calls: none.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- No theater enum, scoring JSON, store transition, `/api/ai/theater`, `/api/ai/theater-build`, or client-build BFF contract was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only theater UI presentation slice. It improves low-noise capability selection without changing protocol contracts, registry readiness, external discovery, provider behavior, or data disclosure.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: continue theater home simplification by checking whether Step 2 setup panels still contain nested card-like rows that can be converted into flat rows or popovers without touching setup routing or session creation.
