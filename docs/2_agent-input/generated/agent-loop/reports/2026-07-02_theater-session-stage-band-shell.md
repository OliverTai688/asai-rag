# 2026-07-02 Theater Session Stage Band Shell

## Strategic review gate
- Main goal: continue simplifying Route B theater runtime, following the user direction to avoid multiple card regions and prefer icon, popover, sheet, tabs, rows, or experience structure.
- Recent loops converted transcript turns, comment annotations, observe mode, private-lane entries, and empty lane states into card-free rows/strips.
- This loop is not a repeat: it targets the top-level Route B stage workspace shell, which still used `rounded-xl border` and read as one large outer card.
- Acceptance anchor: `scripts/theater-route-b-session-ui-qa.mjs` now proves the stage workspace shell itself is a card-free `stage-band` surface in empty and populated states, desktop and mobile.

## Scope completed
- Used a read-only subAgent to review the stage workspace shell and QA selectors.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Changed the Route B stage workspace shell from `rounded-xl border border-hairline` to a `border-y` stage band.
  - Added semantic markers: `data-route-b-stage-workspace-card-free="true"` and `data-route-b-stage-workspace-surface="stage-band"`.
  - Kept internal map/lane dividers unchanged so the experience still has structure without an outer card frame.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Added `assertStageWorkspaceSurface`.
  - Verifies exactly one workspace shell, two direct experience regions, no `data-slot="card"` surfaces inside the shell, no `rounded-xl` or shadow on the shell, and no internal horizontal overflow.
  - Runs these assertions in pre-seed empty proof and populated desktop/mobile proof.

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
  - Empty and populated Route B stage workspace renders one card-free shell.
  - The shell is a `stage-band`, keeps two direct regions, avoids `data-slot="card"`, avoids `rounded-xl`/shadow, and has no internal horizontal overflow.
  - Existing empty lane, transcript row, private lane, comment, observe, source/review/context, and advanced sheet proofs still pass.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: browser QA created one disposable Route B demo session, seeded one group transcript turn, and seeded two private comment annotation turns.
- Provider calls: none.
- `AiUsageLog`: final successful QA reported `before=6 after=6`; no fake usage log was written.
- CRM confirmed-fact writes: none.
- Observed slow local/remote DB calls during QA, but the final proof completed successfully.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is internal UI shell simplification for the Route B stage workspace.
- No raw prompt, provider payload, private transcript, policy number, source reference id, or external registry claim is exposed.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Next suggested entry: simplify remaining advisor/comment settings form controls from select-box chrome into icon tabs/row selectors, or continue reducing lower-priority advanced-browser empty/error states.
