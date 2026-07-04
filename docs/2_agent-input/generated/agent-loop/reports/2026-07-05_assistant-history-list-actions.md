# 2026-07-05 — Assistant history list actions

## Strategic review

- Current goal: continue UI simplification for theater-adjacent AI workbench surfaces without touching AI routes, provider calls, theater/SPIN state machines, or compliance data.
- Recent loop context: workbench switch popover, icon tab rail, and suggestion command list were already simplified. The remaining adjacent surface was the conversation history popover.
- This loop is not another documentation-only pass: it changes the assistant UI structure, extends the browser QA harness, records screenshots, and creates a local commit-ready slice.

## Scope

- Refactored `AssistantHistoryPopoverContent` in `src/components/assistant/global-assistant.tsx`.
- Updated `scripts/assistant-workbench-entry-qa.mjs` to prove the history popover with a real local empty conversation.
- No changes to `src/domains/assistant/store.ts`, assistant service, AI routes, theater domain, SPIN state machine, Prisma schema, or DB data.

## Implementation

- Replaced the old history row pattern (`div role="button"` containing a delete `<button>`) with a semantic `role="list"` rail and `role="listitem"` rows.
- Each row now has sibling actions:
  - switch conversation button with `data-global-assistant-history-switch="true"` and `aria-current="true"` on the active conversation.
  - delete icon button with `data-global-assistant-history-delete="true"` and `aria-hidden` icon.
- Kept the visual surface flat: no row rounded corners, no nested card surfaces, no shadow.
- Added QA markers for `data-global-assistant-history-rail-surface="list-actions"`.
- Used subAgent `019f2f37-d5b7-73a1-b283-ba4b755a5680` for read-only a11y review. Accepted recommendations: `span` inside button content, `aria-current`, `aria-hidden`, no delete-click proof, and no protected logic edits.

## QA / proof

- PASS `node --check scripts/assistant-workbench-entry-qa.mjs`
- PASS `git diff --check`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- EXPECTED TOOL BLOCKER `pnpm exec tsc --noEmit --pretty false`: stopped before TypeScript execution on existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- EXPECTED TOOL BLOCKER `pnpm lint:changed`: stopped on the same pnpm dependency build approval guard.
- PASS browser QA:
  - `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry node scripts/assistant-workbench-entry-qa.mjs`
  - desktop/mobile history popover renders semantic list/actions.
  - switch/delete action counts match row count.
  - no `button button` nesting.
  - active switch has `aria-current="true"`.
  - history popover has opaque reading surface.
  - no `/api/ai/chat` calls.
  - no horizontal overflow.

## Screenshots

- `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-history-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-history-mobile.png`
- Existing assistant workbench proof screenshots were refreshed by the same QA harness.

## DB / Prisma

- No DB write/read.
- No Prisma schema change.
- No `AiUsageLog` write expected because this loop makes no provider call.

## NANDA alignment

- No AI module manifest or registry state changed.
- This loop strengthens the internal AI workbench shell around an existing `internal-only` assistant capability by preserving no-provider/no-route behavior and adding visible QA markers for UI affordances.
- Registry gap unchanged: no external registration or public discovery endpoint.

## Residual risk / next entry

- Official pnpm commands still require dependency build approval before they can run directly; direct local binary gates passed.
- Next safe adjacent slice: continue collapsing low-frequency assistant workbench actions into icon/popover flows, or return to theater session composer/status surfaces if no higher-priority issue appears.
