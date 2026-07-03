# 2026-07-03 Assistant Heat Popover Simplification

## Strategic review gate
- Main goal: continue the theater-adjacent AI workbench simplification by removing stacked card-like regions and moving secondary context behind icon/popover interactions.
- Recent loops already flattened Route B next-turn surfaces and the assistant command/history/inner rails. This loop does not repeat those slices; it targets the remaining always-visible second insights section inside the assistant workbench.
- Acceptance anchor: AI workbench insights should keep the primary risk rail visible while moving secondary heat context into a card-free popover, preserving mobile overlay behavior and no provider calls.

## Scope completed
- Used a read-only subAgent to inspect the assistant workbench and confirm the smallest safe UI-only slice: collapse `客戶互動熱度` behind an icon popover.
- Updated `src/components/assistant/assistant-insights.tsx`.
  - Kept `智能風險提示` as the only always-visible insights rail.
  - Moved the customer engagement heat list into an icon-triggered `Popover`.
  - Added `data-global-assistant-heat-trigger`, `data-global-assistant-heat-popover`, `data-global-assistant-heat-popover-card-free`, and `data-global-assistant-heat-rail-card-free` markers.
  - Kept the popover flat: hairline border, no rounded card, no shadow, semantic popover background.
- Updated `src/components/assistant/global-assistant.tsx`.
  - Added the heat popover to the mobile Escape guard so Escape closes the popover before closing the full assistant overlay.
- Updated `scripts/assistant-workbench-entry-qa.mjs`.
  - Clicks the heat icon on desktop and mobile.
  - Verifies card-free shell, no nested cards, no old color/card class fragments, opaque reading surface, and Escape keeps the workbench open.
  - Saves dedicated heat popover screenshots in addition to the existing entry screenshots.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/assistant-workbench-entry-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://localhost:3100`, launched with `./node_modules/.bin/next dev -p 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/assistant-workbench-entry-qa.mjs` - pass.
- Covered desktop and mobile:
  - assistant entry keeps member-owned scope and sidebar boundary markers;
  - insights risk rail stays flat and visible;
  - customer heat is collapsed behind an icon;
  - heat popover is card-free, opaque, and has no nested card surfaces;
  - Escape closes the heat popover without closing the assistant workbench;
  - no `/api/ai/chat` request is made;
  - no horizontal overflow.
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-heat-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-heat-mobile.png`
  - existing `assistant-workbench-entry-desktop.png` refreshed by the proof.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; QA intentionally stops before submitting assistant chat input.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only assistant workbench UI/proof slice; no external registry, public discovery, or cross-org agent access was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- Next recommended UI entry: continue from this simplified AI workbench toward the theater/assistant transition controls, especially places where secondary context can move into icon popovers or sheets without hiding the main action.
