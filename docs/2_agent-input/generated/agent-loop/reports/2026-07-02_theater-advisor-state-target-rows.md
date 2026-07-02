# 2026-07-02 Theater Advisor State Target Rows

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime around the relationship stage, chat composer, and comment-mode experience.
- Recent loops removed card chrome from transcript rows, private-lane entries, empty lane states, the stage workspace shell, and two advisor settings selects.
- This loop is not a repeat: it targets the final native select left inside the advisor composer settings popover, the state-patch target control.
- Acceptance anchor: `scripts/theater-route-b-session-ui-qa.mjs` now proves the state target is selected through a pressed row browser while preserving `statePatchTargetRouteBCharacterId`.

## Scope completed
- Used a read-only subAgent to review the state target selector contract and QA risk.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced the `狀態對象` select with a compact row group.
  - Added `StickyNote` icon rows, pressed visual state, `aria-pressed`, and stable `data-route-b-advisor-state-target-*` markers.
  - Kept the contract narrow: state-target rows only call `onStatePatchTargetRouteBCharacterIdChange`; they do not mutate the private addressee.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies the advisor settings popover exposes the state target row selector.
  - Verifies stage-map character click syncs the selected state target row to the decision-maker.
  - Verifies the old state target select chrome is removed.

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
  - Private addressee is selected through row buttons.
  - State target is selected through row buttons, not a native select.
  - Stage-map character click keeps private addressee and state target synced to the decision-maker.
  - Existing stage shell, transcript, private lane, comment, observe, source/review/context, and advanced sheet proofs still pass.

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
- Next suggested entry: reduce duplicated row-control markup with a tiny local helper only if a follow-up UI slice needs the same pattern again; otherwise move to adjacent AI workbench simplification.
