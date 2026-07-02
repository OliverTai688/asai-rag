# 2026-07-03 Assistant Inner Signal Rail Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by removing stacked card regions and replacing them with icon-led, popover-backed, and hairline signal structures.
- Recent loops completed legacy theater side rail/chat/composer/header simplification and the assistant workbench entry/dock. This loop goes one layer deeper into assistant inner content, so it is not another entry/dock pass.
- Acceptance anchor: assistant insights, chat empty state, history surface, message surfaces, StepTrail, and generated visit package artifacts all avoid old blue/orange/red card styling while preserving store/API/provider behavior.

## Scope completed
- Used a read-only subAgent to identify remaining assistant card/color clusters and QA gaps.
- Updated `src/components/assistant/assistant-insights.tsx`.
  - Replaced red/orange risk alert cards with one card-free signal rail.
  - Replaced colored heat progress bars with semantic ink progress.
  - Removed effect-driven local state for risk alerts, avoiding a React 19 `set-state-in-effect` lint risk in this touched file.
  - Added stable `data-global-assistant-insights`, signal rail, and heat row markers.
- Updated `src/components/assistant/global-assistant.tsx`.
  - Flattened history rows into a divide-y hairline list.
  - Flattened chat empty state into a border-y strip.
  - Flattened message bubbles into hairline message strips without shadow/ring/old blue fills.
  - Flattened typing state into an accessible card-free strip.
  - Added stable chat/history/message/typing markers and message role metadata.
- Updated `src/components/assistant/assistant-artifacts.tsx`.
  - Replaced `StepTrail` rounded blue card with a card-free hairline step list.
  - Replaced the generated visit package card with a document-style outline and semantic text.
  - Removed blue SPIN chips, blue timeline pills, yellow unknowns callout, and artifact shadow.
  - Added `data-global-assistant-step-trail` and `data-global-assistant-visit-package` card-free markers plus an artifact aria label.
- Updated `scripts/assistant-workbench-entry-qa.mjs`.
  - Added source guards for old assistant card/color class fragments in assistant components.
  - Added browser checks for insights signal rail, chat empty strip, history surface, forbidden class fragments, and artifact marker coverage.
  - Kept existing proof that `/api/ai/chat` is not called.
- Updated desktop/mobile screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/`.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `./node_modules/.bin/eslint src/components/assistant/global-assistant.tsx src/components/assistant/assistant-insights.tsx src/components/assistant/assistant-artifacts.tsx scripts/assistant-workbench-entry-qa.mjs` - pass.
- `node --check scripts/assistant-workbench-entry-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/assistant-workbench-entry-qa.mjs` - pass.
- Covered desktop and mobile:
  - source guards confirm assistant components do not contain old blue/red/orange card class fragments, `shadow-sm`, `rounded-xl`, or `rounded-2xl`;
  - insights declare a card-free surface and render risk signals as a flat rail;
  - risk rows and heat rows remain visible;
  - chat empty state is a flat border-y strip;
  - history view renders safely and avoids old card/color fragments;
  - artifact source keeps card-free StepTrail and visit package markers;
  - existing assistant entry, header info popover, suggestion popover, command dock, input/send disabled/enabled, no `/api/ai/chat`, and no horizontal overflow checks still pass.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; browser proof intentionally stops before submitting a chat turn.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is UI-only assistant workbench simplification plus internal proof harness expansion.
- Assistant remains internal-only for this work; no external registry claim or public discovery endpoint was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks remain required.
- Next UI entry: simplify any remaining assistant generated artifact variants or move to the theater/assistant transition controls that still expose verbose copy instead of icon/popover structure.
