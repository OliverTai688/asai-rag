# 2026-07-03 Theater Feedback Perspective Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater review surfaces by moving low-frequency proof into icon popovers while preserving the coaching takeaway.
- Recent loops collapsed red-line selected-rule proof and compliance candidate proof. This loop picked the adjacent feedback perspective detail because it still had an always-visible evidence metric rail under the coaching text.
- Acceptance anchor: the five-perspective review should keep the perspective label, observation, advisor move, and risk visible, but move `evidenceBasis` counts behind one proof icon.

## Scope completed
- Used a subAgent audit for a narrow read-only scan of Route B feedback review surfaces.
  - Confirmed the perspective detail was the active slice.
  - Identified feedback overview boundary proof and feedback red-line detail proof as next safe follow-ups.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Collapsed the perspective evidence metric rail into a single icon-only proof popover.
  - Kept the coaching content visible: perspective label, observation, move, and risk.
  - Preserved evidence counts through `RouteBInlineMetricRail` inside the popover.
  - Added stable markers for the proof trigger, card-free popover, and popover evidence surface.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the perspective detail has exactly one proof trigger and no visible evidence rail.
  - Opens the proof popover and verifies card-free chrome, inline metric evidence, and no horizontal overflow.
  - Saves dedicated desktop/mobile proof-popover screenshots.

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
  - feedback perspective selector, perspective detail, and perspective proof popover;
  - feedback red-line review, compliance review, red-line browser, context browser, private lane, and comment annotation mode;
  - no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no horizontal overflow.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-perspective-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-perspective-proof-popover-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: existing QA created non-destructive demo/test Route B sessions and seeded demo/test turns, red-line action state, feedback review, and compliance intake records for proof.
- Provider calls: none.
- `AiUsageLog`: QA confirmed theater usage log count did not increase.
- No theater enum, scoring JSON, store transition, Route B provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only presentation slice. It keeps feedback perspective proof least-disclosure and protocol-neutral while changing only the visible arrangement.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry from the subAgent audit: collapse feedback overview boundary metadata into a review-boundary proof icon popover; after that, collapse feedback red-line detail action-context proof.
