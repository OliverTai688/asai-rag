# 2026-07-03 — Assistant history popover rail

## Scope
- Automation heartbeat `10`; user direction remains: simplify theater and adjacent AI workbench surfaces, avoid multiple card regions, and use icons / popovers / sheets / tabs / flow structure.
- Selected slice: adjacent AI workbench entry in `src/components/assistant/global-assistant.tsx` plus fallback FAB and browser QA.
- Strategic gate: continue the theater-adjacent simplification by removing the assistant history alternate panel state and turning it into an icon-triggered popover, so the chat workbench remains one stable experience.

## SubAgent / Design Input
- Used read-only subAgent `Herschel` to inspect the assistant workbench entry and recommend a safe UI-only simplification.
- Recommendation used: collapse conversation history into the existing Clock icon popover, preserve store/API behavior and row markers, and update the assistant workbench QA to prove the chat body stays stable behind the popover.
- SubAgent made no file edits.
- Design basis: AGENTS.md modern-minimal direction, ARC-003 card-free/hairline primitives, and the established icon/popover pattern already in the assistant info and suggestion controls.

## Changes
- Converted assistant conversation history from an alternate chat-panel view into a controlled Clock icon popover:
  - `data-global-assistant-history="true"`
  - `data-global-assistant-history-popover-card-free="true"`
  - card-free `rounded-none border border-hairline bg-popover shadow-none ring-0`.
- Kept the chat body rendered while history is open, so empty/message/typing states no longer disappear behind a mode switch.
- Preserved history row behavior and markers:
  - row click / keyboard switch;
  - delete button with propagation guard;
  - `data-global-assistant-history-row-card-free="true"`.
- Flattened the assistant command dock and fallback FAB:
  - command dock now declares `data-global-assistant-command-dock-surface="rail"` and uses `bg-background`;
  - fallback `AssistantFAB` no longer uses the gold gradient / heavy shadow and now declares `data-ai-assistant-fab-card-free="true"`.
- Extended `scripts/assistant-workbench-entry-qa.mjs` to assert:
  - history opens as a card-free popover;
  - history has no nested card surface;
  - chat body remains stable behind history;
  - command dock is a flat rail;
  - fallback FAB source has no gradient or `shadow-xl`;
  - screenshots close popovers/tooltips before capture.

## Validation
- Official `pnpm exec tsc --noEmit --pretty false` attempted and blocked before tsc by `ERR_PNPM_IGNORED_BUILDS` for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- Official `pnpm lint:changed` attempted and blocked by the same pnpm ignored-builds gate.
- Fallback TypeScript passed: `./node_modules/.bin/tsc --noEmit --pretty false`.
- Fallback changed lint passed: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`.
- `node --check scripts/assistant-workbench-entry-qa.mjs` passed.
- `git diff --check` passed.
- Browser proof passed:
  - `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/assistant-workbench-entry-qa.mjs`
  - desktop/mobile assistant entry scope and sidebar boundary markers: pass.
  - desktop/mobile assistant panel/header/tab rail/insights/chat empty state: pass.
  - desktop/mobile history card-free popover + stable chat body: pass.
  - desktop/mobile suggestions popover and command dock rail: pass.
  - desktop/mobile fallback no horizontal overflow: pass.
  - proof did not call `/api/ai/chat`.

## Evidence
- Desktop screenshot: `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-entry-desktop.png`
- Mobile screenshot: `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-entry-mobile.png`
- Dev server used for proof: `http://localhost:3100`, stopped after QA.

## DB / Prisma / Provider
- No Prisma schema changes.
- No `prisma db push`, migration, or generated client edits.
- No DB writes in this proof.
- No provider call was triggered; `/api/ai/chat` request count stayed `0`.
- `AiUsageLog` unchanged by design because this was a no-provider UI/browser proof.

## NANDA Alignment
- No external registry publication.
- No AgentFacts manifest or protocol boundary changed.
- This UI slice preserves least disclosure: no raw provider payloads, no private transcript export, no cross-org access, no new AI route, and no provider call without usage logging.

## Blockers
- Official pnpm commands remain blocked by the `pnpm approve-builds` requirement.
- Push skipped by user instruction from 2026-06-20.

## Next Recommended Loop
- If continuing adjacent AI workbench polish, the next safe slice is mobile panel behavior: make the assistant workbench feel like an overlay/sheet on narrow viewports so it does not compress the dashboard content into a thin column.
- If returning to theater, keep polishing one narrow Route B chrome element at a time with the existing browser QA before touching provider/runtime logic.

## Git
- Start status: branch `codex/asai-lv3-automation`, clean and ahead of origin by 294.
- Local commit will be created after this report; push remains skipped.
