# 2026-07-02 Theater Advisor Scope Tabs

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime, following the user direction to avoid multiple card/control regions and prefer icon, popover, sheet, tabs, rows, or experience structure.
- Recent loops removed card chrome from transcript rows, comment annotations, observe mode, private-lane entries, empty lane states, and the top-level stage workspace shell.
- This loop is not a repeat: it targets one remaining select-box control in the advisor composer settings popover: the `GROUP` / `PRIVATE` visibility scope.
- Acceptance anchor: `scripts/theater-route-b-session-ui-qa.mjs` now proves advisor scope is controlled by two icon tabs, not a native select, while preserving private addressee selection.

## Scope completed
- Used a read-only subAgent to review the advisor scope control and QA selectors.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced the advisor `發話範圍` select with two pressed icon buttons for `群聊` and `私聊`.
  - Added `data-route-b-advisor-scope-tabs` and `data-route-b-advisor-scope-tab`.
  - Kept private addressee and state-target selects unchanged because those are real multi-option pickers.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the advisor settings popover exposes scope icon tabs.
  - Verifies stage-map character click selects the `私聊` tab, leaves `群聊` unpressed, removes the visibility scope select, and still selects the decision-maker addressee.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but failed for the same pnpm ignored-builds guard before lint could run.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `git diff --check` - pass.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- Browser QA proved desktop/mobile:
  - Advisor settings replaces scope select with two icon tabs.
  - Stage-map character click switches composer to private scope tab.
  - Group tab is not pressed and the decision-maker addressee remains selected.
  - Existing empty lane, stage shell, transcript, private lane, comment, observe, source/review/context, and advanced sheet proofs still pass.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: browser QA created one disposable Route B demo session, seeded one group transcript turn, and seeded two private comment annotation turns.
- Provider calls: none.
- `AiUsageLog`: final successful QA reported `before=6 after=6`; no fake usage log was written.
- CRM confirmed-fact writes: none.
- Observed slow local/remote DB seed calls during QA, but the final proof completed successfully.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI-control simplification for Route B advisor settings.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Next suggested entry: simplify lower-priority advanced-browser empty/error states or the remaining advisor settings target selectors if a compact row selector can be added without harming multi-option usability.
