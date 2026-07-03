# 2026-07-03 Theater Next-turn Preview Summary Rail

## Strategic review gate
- Main goal: continue simplifying theater runtime surfaces by merging duplicated visible proof bands into one focused control rail.
- Recent loops collapsed feedback source proof and next-turn runtime source proof into icon rails plus popovers. This loop stayed in `/theater/[sessionId]` because the next-turn `預覽` view still displayed two adjacent metadata bands.
- Acceptance anchor: next-turn preview should preserve status, scope, generated-text, speaker, addressee, state proposal, and CRM-write proof, but show them in a single summary rail before the preview body.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Merged the preview status rail and secondary speaker/state metadata band into one `Preview Summary` rail.
  - Preserved all existing proof values: `Status`, `Scope`, `Text allowed`, `下一位`, `對象`, `State proposals`, and `Writes CRM fact`.
  - Added stable markers: `data-route-b-next-turn-preview-summary-rail`, `data-route-b-next-turn-preview-summary-rail-card-free`, and `data-route-b-next-turn-preview-summary-rail-surface="single-rail"`.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the next-turn preview renders exactly one summary rail.
  - Verifies all seven proof labels are present in that single rail.
  - Verifies the previous separate `data-route-b-next-turn-preview-status-rail` marker is gone.
  - Keeps no-card/no-badge/no-overflow assertions.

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
  - next-turn preview summary rail, source proof popover, provider proof, and guard view;
  - review feedback source proof, compliance review, red-line actions, context browser, and comment annotation mode;
  - no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no horizontal overflow.
- Screenshots refreshed by the full proof, including:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: existing QA created non-destructive demo/test Route B sessions and seeded demo/test turns, red-line action state, feedback review, and compliance intake records for proof.
- Provider calls: none.
- `AiUsageLog`: QA confirmed theater usage log count did not increase.
- No theater enum, scoring JSON, store transition, Route B provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only presentation slice. It keeps next-turn proof least-disclosure and protocol-neutral while changing only the visible arrangement.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: review Route B compliance candidate detail and red-line selected-rule detail for remaining visible multi-band proof sections that could be collapsed into one action rail plus popover.
