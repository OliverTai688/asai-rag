# 2026-07-03 Assistant Workbench Switch Popover

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by removing extra card regions and moving secondary actions behind icon-led popovers or sheets.
- Recent loops flattened Route B theater rails and collapsed assistant heat insight into a popover. The previous read-only subAgent recommended adding a card-free assistant workbench switcher so the global assistant can hand off to `AI 了解客戶` and `AI 劇場演練` without another visible panel.
- Acceptance anchor: the assistant header should provide a compact AI workbench transition control that keeps the assistant open, exposes only the two adjacent AI routes, and remains covered by desktop/mobile browser QA.

## Scope completed
- Updated `src/components/assistant/global-assistant.tsx`.
  - Added an icon-only `切換 AI 工作台` trigger in the global assistant header.
  - Added a card-free `AI Workbench` popover with two flat rows:
    - `AI 了解客戶` -> `/interview`
    - `AI 劇場演練` -> `/theater`
  - Added mobile Escape guard coverage for the new popover so closing it does not collapse the whole assistant panel.
  - Kept the change UI-only: no assistant store, provider route, theater enum, scoring, CRM data, Prisma, or `AiUsageLog` contract changes.
- Updated `scripts/assistant-workbench-entry-qa.mjs`.
  - Asserts the new switch trigger is icon-labeled.
  - Asserts the switch popover is card-free, non-rounded, non-shadow, opaque, and contains exactly two route links.
  - Saves dedicated desktop/mobile screenshots for the switch popover.
- Read the local Next.js 16 docs for `next/link` and App Router navigation before final validation.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/assistant-workbench-entry-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://localhost:3100`, launched with `PATH="$PWD/node_modules/.bin:$PATH" next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/assistant-workbench-entry-qa.mjs` - pass.
- Covered desktop and mobile:
  - global assistant remains a card-free rail/sheet;
  - workbench switch trigger is icon-only with `aria-label`;
  - workbench switch popover is a flat, card-free two-row route list;
  - `/interview` and `/theater` links are preserved;
  - Escape closes only the popover and keeps the assistant open;
  - no `/api/ai/chat` provider call is made;
  - no horizontal overflow.
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-switch-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-switch-mobile.png`
  - existing assistant entry and heat popover screenshots refreshed by the full proof.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only navigation/experience slice that improves protocol-neutral handoff between AI workbench surfaces. No external registry, public discovery endpoint, credential signing, or cross-org agent access was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry: continue flattening the visible dashboard/assistant overlap by replacing remaining dashboard card clusters around AI summary or task surfaces with compact rails/popovers where the workflow still feels crowded.
