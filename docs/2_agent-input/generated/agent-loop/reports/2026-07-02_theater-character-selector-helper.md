# 2026-07-02 Theater Character Selector Helper

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime and adjacent AI workbench surfaces by keeping controls compact, consistent, and easy to verify.
- Recent loops converted advisor/comment native selects into pressed icon rows and proved the stage map, chat, and comment mode flows.
- This loop is not a repeat: it reduces duplicated row-selector markup after the UI pattern stabilized, so future Route B settings polish does not require three parallel JSX edits.
- Acceptance anchor: existing `scripts/theater-route-b-session-ui-qa.mjs` markers remain unchanged and still prove advisor addressee, advisor state target, and comment target rows.

## Scope completed
- Used a read-only subAgent to check the safe extraction boundary.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Added local `RouteBCharacterSelectorRows` helper for the shared character row selector rendering.
  - Kept data marker names, `role="group"`, `aria-label`, `type="button"`, `aria-pressed`, focus styling, and selected row visual state.
  - Kept behavior at call sites: advisor addressee still updates addressee + state target; advisor state target only updates state target; comment target preserves existing private/group sync logic.
- No API route, scoring JSON, Theater enum, SPIN state machine, persistence payload, or provider boundary changed.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but failed for the same pnpm ignored-builds guard before lint could run.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `git diff --check` - pass.
- First browser QA attempt hit a transient Prisma `P2028` transaction-start timeout while seeding the mobile private comment annotation.
- Retried `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- Browser QA proved desktop/mobile:
  - Advisor settings still exposes scope icon tabs, addressee rows, and state target rows.
  - Comment settings still exposes target rows and removes target select chrome.
  - Stage map, relationship evidence, chat lanes, comment annotations, observe mode, source/review/context, and advanced sheet proofs still pass.
  - Final successful run reported `AiUsageLog before=6 after=6`.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: successful browser QA created one disposable Route B demo session, seeded one group transcript turn, and seeded two private comment annotation turns.
- Provider calls: none.
- `AiUsageLog`: no fake usage log was written.
- CRM confirmed-fact writes: none.
- Transient DB note: one failed proof attempt showed Prisma `P2028` before retry success; no code change was made for that infrastructure timeout.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI rendering consolidation for Route B settings.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Next suggested entry: inspect adjacent AI workbench/sidebar or legacy theater cards now that Route B setting selectors share one compact row renderer.
