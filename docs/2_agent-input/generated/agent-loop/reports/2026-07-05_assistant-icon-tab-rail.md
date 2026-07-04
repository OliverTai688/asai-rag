# 2026-07-05 Assistant Icon Tab Rail

## Strategic Review Gate
- Main goal: continue simplifying theater-adjacent AI workbench surfaces by removing text-heavy rails and avoiding new card regions.
- Recent loops collapsed Route B theater into a single shell, compressed theater command rails, and aligned the global assistant workbench switch to the three AI entries.
- This loop is an L2 UI/proof slice, not documentation-only work: it converts the global assistant internal mode rail from text tabs to icon tabs and adds role/keyboard browser proof.

## Selected Slice
- Simplify the `AI 洞察 / 智能對話` assistant tab rail into icon-first tabs.
- Keep the tabs accessible through `aria-label`, `sr-only` labels, tooltips, and Base UI tab roles.
- Preserve insights, chat, suggestions, history, workbench switch, no-provider passive entry, and no `/api/ai/chat` call on assistant open.

## Changes
- `src/components/assistant/global-assistant.tsx`
  - Converted the two text tab triggers into icon tabs with tooltips.
  - Added `data-global-assistant-tab-rail-surface="icon-tabs"` and per-tab `data-global-assistant-tab-trigger` markers.
  - Switched active styling to Base UI's `data-active:*` state so the active affordance applies correctly.
- `scripts/assistant-workbench-entry-qa.mjs`
  - Added source/browser checks for the icon-tab surface markers.
  - Added role-based tab lookup for `AI 洞察` and `智能對話`.
  - Added keyboard proof: focus insights, ArrowRight to chat, activate if needed, verify chat panel; ArrowLeft back to insights and verify return.
- Refreshed assistant workbench screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/`.

## SubAgent
- Spawned read-only subAgent Ohm to review the focused diff.
- Findings handled:
  - Replaced `data-[state=active]` with `data-active:bg-ink data-active:text-paper`.
  - Added role/keyboard QA to catch Tooltip + Base UI Tabs composition regressions.
- Scope confirmed: only `GlobalAssistant` UI and assistant QA changed; no AI provider, API route, assistant store, theater/SPIN logic, schema, Prisma, or compliance fields were touched.

## Validation
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node --check scripts/assistant-workbench-entry-qa.mjs`
- PASS `git diff --check`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry node scripts/assistant-workbench-entry-qa.mjs`
  - `QA_STATUS=0`
  - Desktop/mobile passed: `assistant tab rail is card-free icon tabs`, `assistant tab rail uses labeled icon-only triggers`, `assistant icon tabs expose named tab roles and active state`, `assistant icon tabs move to chat by keyboard`, `assistant icon tabs return to insights by keyboard`, `assistant entry proof does not call /api/ai/chat`, and `assistant workbench entry has no horizontal overflow`.
- Visual sanity checked `assistant-workbench-entry-desktop.png`.

## DB / Prisma
- No schema changes.
- No Prisma validate/generate/db push was needed.
- No DB writes, provider calls, `AiUsageLog` writes, CRM fact writes, production actions, or external service changes were performed.

## NANDA Alignment
- No AgentFacts manifest, protocol adapter, provider contract, or registry status changed.
- This is a least-disclosure interface simplification: internal assistant modes are exposed through safe labels/icons only, without prompts, transcripts, provider payloads, private customer data, or registry metadata.
- Global assistant capability remains `internal-only`; no external NANDA or third-party registry action was attempted.

## Next Recommended Loop
- Continue the same assistant simplification path by reviewing the lower composer and suggestion/history popovers for any remaining text-heavy or repeated controls.
- Keep the new proof pattern: icon-only controls need accessible labels, role/keyboard assertions, no horizontal overflow checks, and passive-entry no-provider proof.
