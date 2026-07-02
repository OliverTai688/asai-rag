# 2026-07-02 Theater Comment Target Rows

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime and adjacent AI workbench surfaces by removing remaining native controls and card-like regions.
- Recent loops removed card chrome from stage/transcript/private/comment rows and converted advisor settings selects into icon/row selectors.
- This loop is not a repeat: it targets the last native select found in the Route B session page, the comment-mode target selector.
- Acceptance anchor: `scripts/theater-route-b-session-ui-qa.mjs` now proves comment target selection is handled by pressed rows while preserving comment persistence semantics.

## Scope completed
- Used a read-only subAgent to review the comment target selector contract and QA risk.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced the Route B comment target select with a compact row group.
  - Added `UserRound` icon rows, pressed visual state, `aria-pressed`, and stable `data-route-b-comment-target-*` markers.
  - Kept the existing `handleTargetChange` semantics: always update state patch target; only private scope also updates addressee.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies comment settings exposes the target row selector in the same popover.
  - Verifies the selected target is the decision-maker row in the current private-flow proof.
  - Verifies the old target select chrome is removed.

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
  - Comment mode remains a card-free annotation strip.
  - Comment settings keeps scope and target controls in one popover.
  - Comment target uses pressed rows, not a native select.
  - Saved comment annotations preserve no-provider/no-confirmed-CRM-write markers.
  - Existing stage shell, relationship map, transcript, private lane, advisor settings, observe, source/review/context, and advanced sheet proofs still pass.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: browser QA created one disposable Route B demo session, seeded one group transcript turn, and seeded two private comment annotation turns.
- Provider calls: none.
- `AiUsageLog`: final successful QA reported `before=6 after=6`; no fake usage log was written.
- CRM confirmed-fact writes: none.
- Observed slower DB turn seed calls during this run, but the proof completed successfully.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI-control simplification for Route B comment settings.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Next suggested entry: with Route B session selects removed, inspect adjacent AI workbench shell/sidebar or old legacy theater cards for the next compact interaction polish.
