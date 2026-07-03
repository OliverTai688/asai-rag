# 2026-07-03 Theater Compliance Candidate Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime surfaces by removing visible evidence stacks from review mode while preserving compliance proof.
- Recent loops collapsed next-turn proof, feedback source proof, and red-line selected-rule proof into icon rails plus popovers. This loop picked the next concrete review-mode surface: compliance candidate detail.
- Acceptance anchor: compliance candidate detail should keep the candidate summary and review status visible, but move rule metadata and evidence references behind one proof icon popover.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Collapsed compliance candidate rule metadata and evidence references into one icon-only proof popover.
  - Kept the candidate detail card-free: title, status rail, proof icon, and safe summary remain visible.
  - Preserved all proof values: `Rule`, `Action state`, `Reason`, `Updated`, `Formal finding`, `Notification`, evidence labels, source surfaces, and safe summaries.
  - Added stable markers for the proof trigger, card-free popover, boundary proof, and popover evidence row-list surface.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the main candidate detail has exactly one proof trigger and no visible evidence row-list.
  - Opens the proof popover and verifies card-free chrome, preserved boundary fields, flat evidence row-list, and no horizontal overflow.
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
  - compliance candidate selector, candidate status rail, candidate proof popover, compliance boundary view;
  - feedback review, red-line browser, context browser, private lane, and comment annotation mode;
  - no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no horizontal overflow.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-candidate-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-candidate-proof-popover-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: existing QA created non-destructive demo/test Route B sessions and seeded demo/test turns, red-line action state, feedback review, and compliance intake records for proof.
- Provider calls: none.
- `AiUsageLog`: QA confirmed theater usage log count did not increase.
- No theater enum, scoring JSON, store transition, Route B provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only presentation slice. It keeps compliance candidate proof least-disclosure and protocol-neutral while changing only the visible arrangement.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: review the feedback perspective detail for any remaining always-visible evidence rails that can become a proof icon popover without hiding the coaching takeaway.
