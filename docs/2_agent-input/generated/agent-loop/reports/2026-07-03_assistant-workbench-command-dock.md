# 2026-07-03 Assistant Workbench Command Dock Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by reducing visible card/chip clusters into icon-led controls, popovers, tabs, and focused command surfaces.
- Recent loops simplified legacy theater side rail, chat chrome, composer dock, and header controls. This loop deliberately moves to the adjacent AI workbench entry instead of repeating another legacy theater internal pass.
- Acceptance anchor: the `問誠問 AI` sidebar entry keeps its assistant scope and boundary markers, opens a card-free assistant rail, and collapses header context plus prompt suggestions into icon/popover interactions with desktop/mobile proof.

## Scope completed
- Used a read-only subAgent to inspect the sidebar and assistant-entry contract before editing.
- Updated `src/components/assistant/global-assistant.tsx`.
  - Replaced the blue/shadowed assistant panel chrome with semantic `bg-background`, `border-hairline`, and a card-free rail marker.
  - Simplified the header to the visible `誠問 AI` brand plus an icon-only info popover for copilot/context details.
  - Flattened the tab switcher into a hairline segmented strip.
  - Replaced the visible suggestion-chip cluster with one icon-only suggestions popover.
  - Reworked the composer into a flat command dock with an unboxed textarea and icon-only send action.
  - Preserved existing assistant store, route navigation, history/new/close controls, and send handler behavior.
- Added `scripts/assistant-workbench-entry-qa.mjs` and package script `assistant:workbench-entry-qa`.
- Saved desktop/mobile screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/`.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `./node_modules/.bin/eslint src/components/assistant/global-assistant.tsx scripts/assistant-workbench-entry-qa.mjs` - pass.
- `node --check scripts/assistant-workbench-entry-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/assistant-workbench-entry-qa.mjs` - pass.
- Covered desktop and mobile:
  - `問誠問 AI` sidebar entry keeps `data-assistant-scope="member-own-assigned"` and `data-sidebar-boundary`;
  - assistant panel opens as a card-free rail without `shadow-xl`;
  - header uses semantic flat styling and keeps the `誠問 AI` brand label;
  - copilot/context details are behind an icon-only info popover;
  - composer declares a card-free surface and command dock;
  - suggestions are collapsed behind an icon-only popover;
  - input is unboxed inside the dock, send remains icon-only with an aria label, and disabled/enabled states are preserved;
  - proof does not call `/api/ai/chat`;
  - desktop/mobile states have no horizontal overflow.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; browser proof intentionally stops before submitting a chat turn.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is UI-only assistant workbench simplification plus an internal proof harness.
- Assistant remains internal-only for this work; no external registry claim or public discovery endpoint was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks remain required.
- Next UI entry: simplify the remaining assistant insight/message content into a compact signal rail or popover-led message controls, while preserving the `ask-asai` scope and assistant store behavior.
