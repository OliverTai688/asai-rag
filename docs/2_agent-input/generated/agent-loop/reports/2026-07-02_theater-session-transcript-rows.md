# 2026-07-02 Theater Session Transcript Rows

## Strategic review gate
- Main goal: continue simplifying theater session runtime, following the user direction to avoid multiple card regions and prefer row, icon, popover, sheet, tabs, or experience-structure.
- Recent loops finished `/theater` entry simplification and Route B `Comment` annotation mode.
- This loop is not a repeat: it targets non-comment Route B turn rendering, converting standard conversation turns from bubble/card shells into transcript rows.
- Acceptance anchor: `scripts/theater-route-b-session-ui-qa.mjs` now seeds a deterministic group turn, verifies transcript row-list rendering, role/scope/no-usage markers, desktop/mobile overflow, and full Route B session proof.

## Scope completed
- Used a read-only subAgent to review non-comment `RouteBTurnBubble` and QA risk.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Wrapped group/private turns in `data-route-b-turn-row-list` containers using `divide-y divide-hairline`.
  - Converted non-comment turns from `rounded-lg border` bubble cards into `data-route-b-turn-row` transcript rows.
  - Removed visible duplicate metadata such as `顧問 / 群聊 / 顧問`; visible metadata is now speaker + scope, with role carried by icon and data markers.
  - Added `data-route-b-turn-role`, `data-route-b-turn-scope`, `data-route-b-turn-speaker-kind`, `data-route-b-turn-card-free`, and `data-ai-usage-log-written=false` markers.
  - Kept comment annotation rows compatible with the same transcript row-list structure.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Seeds a deterministic group transcript turn through the Route B turns API before browser proof.
  - Verifies group lane row-list, metadata rail, no rounded card shell, role/scope markers, and no fake usage marker.
  - Keeps existing comment annotation proof, advanced sheet proof, source/review/context browser proof, and desktop/mobile screenshots.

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
  - Group lane renders transcript row-list.
  - Transcript rows keep one metadata rail and avoid rounded card shells.
  - Seeded transcript row preserves `speaker-kind=advisor`, `scope=group`, `card-free=true`, and `data-ai-usage-log-written=false`.
  - Comment annotation row proof still passes.
  - No horizontal overflow and no private sentinel text.
- Refreshed screenshots: Route B session stage screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## DB / Prisma / provider boundary
- Prisma/schema changes: none.
- DB writes: browser QA created disposable Route B demo sessions and seeded group/comment turns through `/api/theater/route-b/sessions/:id/turns`.
- Provider calls: none in the final successful proof.
- `AiUsageLog`: final successful QA reported `before=6 after=6`; no fake usage log was written by the seeded transcript proof.
- One intermediate QA attempt wrote through the UI composer and triggered next-turn draft behavior, changing usage count from `before=5` to `after=6`. The final QA was corrected to seed the transcript row through the turns API so this UI-row proof does not exercise next-turn generation.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI/control-flow simplification for Route B transcript rendering.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Next suggested entry: simplify observe-mode composer copy/actions or private-lane character headers so the session runtime continues moving from panel/card surfaces into stage-native rows and popovers.
