# 2026-07-02 Theater Advisor Addressee Rows

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime around the stage map, chat composer, and comment-mode experience.
- Recent loops removed card chrome from transcript rows, private-lane entries, empty lane states, the top-level stage workspace shell, and the advisor scope select.
- This loop is not a repeat: it targets the next remaining select-box control in the advisor composer settings popover, the private addressee selector.
- Acceptance anchor: `scripts/theater-route-b-session-ui-qa.mjs` now proves the private addressee selector is a pressed row browser with icons, not a native select, while preserving the state-target select contract.

## Scope completed
- Used a read-only subAgent to review the advisor addressee selector boundary and QA markers.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced the private `私聊對象` select with a compact row group.
  - Added `UserRound` icon rows, pressed visual state, `aria-pressed`, and stable `data-route-b-advisor-addressee-*` markers.
  - Kept the separate `狀態對象` select because it is still a state-patch target control and is part of the current Route B UI contract.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the advisor settings popover exposes the addressee row list.
  - Verifies the selected row is the decision-maker, removes the private addressee select chrome, and keeps the state target synced.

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
  - Advisor settings keeps scope as icon tabs.
  - Stage-map character click switches composer to private scope.
  - Private addressee is selected through a compact row selector, not a native select.
  - State target remains synced to the decision-maker.
  - Existing empty lane, stage shell, transcript, private lane, comment, observe, source/review/context, and advanced sheet proofs still pass.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: browser QA created one disposable Route B demo session, seeded one group transcript turn, and seeded two private comment annotation turns.
- Provider calls: none.
- `AiUsageLog`: final successful QA reported `before=6 after=6`; no fake usage log was written.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI-control simplification for Route B advisor settings.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Next suggested entry: evaluate the remaining state-target select only if it can become a row/sheet selector without creating duplicate private-target controls or weakening the state-patch contract.
