# 2026-07-03 Theater Compliance Candidate Status Proof Popover

## Strategic review gate
- Main goal: continue simplifying Route B theater review surfaces by removing always-visible proof/status chrome and keeping the candidate decision text readable.
- Recent loops collapsed feedback boundary, feedback perspective, feedback red-line, compliance candidate evidence, and red-line rule proof into icon popovers. This loop picked the next adjacent visible proof cluster: compliance candidate detail status.
- Acceptance anchor: the compliance candidate detail should keep candidate label and safe summary visible, but move review status, severity, action-state, provider/legal/CRM proof, and evidence refs behind the existing proof icon.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Removed the always-visible `data-route-b-compliance-candidate-status-rail` from the candidate detail.
  - Kept the candidate label and safe summary in the main detail surface.
  - Expanded the existing candidate proof popover with `Review status`, `Severity`, `Legal advice`, `Provider call`, and `Writes CRM fact` alongside rule/action/reason/updated/formal-finding/notification proof.
  - Kept the popover card-free: hairline border, no shadow, no rounded card shell, and the existing flat evidence row list.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the visible detail has no status rail and no evidence row list, but still shows safe candidate context.
  - Verifies the first seeded candidate: `SIGNATURE_SUBSTITUTION` / `代簽` / `SEVERE` / `ESCALATE` / `ESCALATION_REQUESTED` / `CANDIDATE_REVIEW_REQUIRED`.
  - Verifies the second seeded candidate: `PREMIUM_ADVANCE` / `代墊` / `SEVERE` / `EVIDENCE_NEEDED` / `EVIDENCE_PENDING` / `NEEDS_EVIDENCE`.
  - Verifies evidence refs stay inside the proof popover: `red-line-finding`, `advisor-action-context`, and `safe-evidence-basis`.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, launched with `PATH="$PWD/node_modules/.bin:$PATH" next dev --port 3100`.
- Full browser QA: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass after the two-candidate assertions were added.
- Covered:
  - desktop/mobile Route B session stage;
  - compliance candidate detail, candidate proof popover, both seeded candidates, and evidence refs;
  - feedback review, red-line browser, context browser, private lane, relationship map, and comment annotation mode;
  - no provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no horizontal overflow.
- Refreshed screenshots:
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
- This is an internal-only presentation slice. It keeps compliance candidate proof least-disclosure and protocol-neutral while changing only how proof/status metadata is revealed in the UI.

## SubAgent review
- A read-only subAgent review confirmed there is no enum/API/scoring boundary concern if the candidate label and safe summary remain visible.
- The subAgent's QA suggestions were incorporated: no status rail assertion, visible safe-context assertion, two seeded candidates, seeded status values, provider/legal/CRM false values, evidence refs, and no card/overflow checks.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: collapse the remaining red-line selected-rule status rail into the existing selected-rule proof popover, while keeping the selected rule label and advisor reminder visible.
