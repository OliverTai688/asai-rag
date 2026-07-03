# 2026-07-03 Theater Red-line Rule Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime surfaces by removing visible multi-band proof sections and keeping the stage focused on the relationship map, chat lane, and one advanced browser.
- Recent loops collapsed feedback source proof and next-turn proof into icon rails plus popovers. This loop stayed in `/theater/[sessionId]` because the red-line selected-rule detail still showed signal rows and boundary proof as always-visible UI.
- Acceptance anchor: selected red-line rule proof must preserve trigger signals and guard boundary fields, but expose them through one icon popover instead of another visible card or stacked rail.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Collapsed selected-rule trigger signals and boundary proof into a single icon-only proof popover.
  - Kept the selected-rule status as one flat rail and removed the visible signal row-list from the main browser.
  - Preserved all proof values: trigger phrases, `Status`, `Action state`, `Evidence`, `Reason code`, `Evidence ref`, `Legal advice`, and `Writes CRM fact`.
  - Added stable markers for the proof trigger, card-free popover, popover row-list surface, and boundary proof.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the selected-rule detail has exactly one proof trigger and no visible signal row-list.
  - Opens the proof popover and verifies card-free chrome, flat row-list signals, preserved boundary labels, and no horizontal overflow.
  - Saves dedicated desktop/mobile proof-popover screenshots.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, using the existing `next dev --port 3100` process.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.
- Covered:
  - desktop/mobile Route B session stage;
  - red-line rule selector, selected-rule status rail, selected-rule proof popover, and action popover;
  - next-turn preview, feedback review, compliance review, context browser, private lane, and comment annotation mode;
  - no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no horizontal overflow.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-rule-proof-popover-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: existing QA created non-destructive demo/test Route B sessions and seeded demo/test turns, red-line action state, feedback review, and compliance intake records for proof.
- Provider calls: none.
- `AiUsageLog`: QA confirmed theater usage log count did not increase.
- No theater enum, scoring JSON, store transition, Route B provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only presentation slice. It keeps red-line proof least-disclosure and protocol-neutral while changing only the visible arrangement.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: collapse the remaining compliance candidate detail evidence into a proof icon popover if it still reads as a secondary card stack during review mode.
