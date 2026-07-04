# 2026-07-05 Assistant Workbench Three Entry Switch

## Strategic Review Gate
- Main goal: continue UI simplification around theater mode and adjacent AI workbench surfaces, following the latest direction to avoid multiple card regions and prefer icons, popovers, sheets, tabs, and flow structure.
- Recent loops simplified Route B theater stage, composer, provider proof, and command rails. This loop moves to the neighboring global assistant workbench entry so the AI surfaces read as one coherent experience.
- This is not a docs-only loop. It updates the assistant UI, QA proof, refreshed screenshots, and local evidence without touching AI providers, API routes, stores, schema, or theater scoring contracts.

## Selected Slice
- Align the global assistant workbench switch with the sidebar IA: `問誠問 AI`, `AI 了解客戶`, and `AI 劇場演練`.
- Keep the current assistant row as a non-focusable current item, while the other two entries remain real navigation links.
- Preserve the card-free popover shell and use icon-led rows instead of another card/list panel.

## Changes
- `src/components/assistant/global-assistant.tsx`
  - Replaced the two-link switch data with a three-entry command list.
  - Added `問誠問 AI` as the current workbench row with `aria-current="true"`.
  - Kept `/interview` and `/theater` as the only navigable rows.
  - Added stable `data-global-assistant-workbench-*` proof markers, `role="list"`, and `role="listitem"` semantics.
- `scripts/assistant-workbench-entry-qa.mjs`
  - Updated browser/source guards for `data-global-assistant-workbench-switch-surface="three-entry-command-list"`.
  - Added desktop/mobile checks for three rows, two real links, current assistant row, non-focusable current row, list semantics, and preserved `/interview` + `/theater` routes.
  - Kept existing proof that the assistant entry does not call `/api/ai/chat`.
- Refreshed screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/`.

## SubAgent
- Spawned read-only subAgent Helmholtz to review scope, accessibility/layout risk, and missing QA.
- Findings handled:
  - Added list/listitem semantics to the switch popover.
  - Added QA that the current `問誠問 AI` row has no `a`, `button`, or `[tabindex]`.
- Scope confirmed: only global assistant UI and proof script changed; no AI route, provider, domain store, API contract, schema, SPIN, theater enum, theater scoring, or compliance field was touched.

## Validation
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node --check scripts/assistant-workbench-entry-qa.mjs`
- PASS `git diff --check`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry node scripts/assistant-workbench-entry-qa.mjs`
  - `QA_STATUS=0`
  - Desktop/mobile passed: `assistant workbench switch renders a three-entry command list`, `assistant workbench switch marks current assistant row without fake disabled control`, `assistant workbench switch keeps interview and theater routes`, `assistant entry proof does not call /api/ai/chat`, and `assistant workbench entry has no horizontal overflow`.
- Visual sanity checked `assistant-workbench-switch-desktop.png`.

## DB / Prisma
- No schema changes.
- No Prisma validate/generate/db push was needed.
- No DB writes, provider calls, `AiUsageLog` writes, CRM fact writes, production actions, or external service changes were performed.

## NANDA Alignment
- No AgentFacts manifest, protocol adapter, provider contract, or registry status changed.
- This is a least-disclosure UI boundary improvement: the workbench switch exposes only safe capability labels and internal navigation, not prompts, transcripts, private customer data, provider payloads, or registry metadata.
- Global assistant, interview, and theater capabilities remain `internal-only`; no external NANDA or third-party registry action was attempted.

## Next Recommended Loop
- Continue simplifying the adjacent AI workbench by unifying any remaining assistant/theater mode switches into the same icon + popover command pattern.
- Good next target: reduce repeated dashboard assistant panels into one primary flow plus icon-triggered popovers, while preserving the no-provider-call proof for passive entry states.
