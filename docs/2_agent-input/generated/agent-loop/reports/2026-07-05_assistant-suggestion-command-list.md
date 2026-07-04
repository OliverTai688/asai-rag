# 2026-07-05 Assistant Suggestion Command List

## Strategic Review Gate
- Main goal: continue simplifying theater-adjacent AI workbench surfaces by moving repeated controls into icon-led popovers and avoiding new card regions.
- Recent loops aligned the global assistant workbench switch to three AI entries and converted the assistant internal mode rail into icon tabs.
- This loop is an L2 UI/proof slice: it simplifies the lower composer suggestion surface without touching assistant store behavior, AI providers, API routes, schema, or theater logic.

## Selected Slice
- Convert the composer `建議提示` popover from plain text rows into an icon command list.
- Reuse existing `AssistantSuggestion.type` (`INFO` / `ACTION` / `ALERT`) as safe row metadata.
- Keep passive assistant entry proof intact: opening the assistant and inspecting suggestions must not call `/api/ai/chat`.

## Changes
- `src/components/assistant/global-assistant.tsx`
  - Typed `AssistantSuggestionPopover` as `AssistantSuggestion[]` so existing suggestion type metadata is available.
  - Added neutral icons for suggestion types: `INFO` -> info, `ACTION` -> arrow, `ALERT` -> shield alert.
  - Reworked suggestion rows into `role="list"` + non-interactive `role="listitem"` wrappers with real buttons inside.
  - Added stable proof markers for `data-global-assistant-suggestions-surface="icon-command-list"`, row type, action button, and icon type.
- `scripts/assistant-workbench-entry-qa.mjs`
  - Added source/browser checks for the suggestion icon command list.
  - Added assertions for list semantics, real button actions, visible action names, no menu/menuitem semantics, `ACTION` / `ALERT` / `INFO` type markers, and matching icon markers.
  - Added dedicated desktop/mobile suggestion popover screenshots.
- Refreshed assistant workbench screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/`.

## SubAgent
- Spawned read-only subAgent Fermat to review the planned slice.
- Findings handled:
  - Used `AssistantSuggestion[]` instead of a narrowed `{ id, label }` shape.
  - Kept list/listitem + real button semantics instead of menu roles.
  - Added type/icon markers and kept neutral ink/muted styling rather than type colors.
  - Preserved passive no-provider proof by not clicking suggestion actions in this QA path.
- Scope confirmed: only `GlobalAssistant` UI and assistant QA changed; no AI provider, API route, assistant store behavior, theater/SPIN logic, schema, Prisma, or compliance fields were touched.

## Validation
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`. One run also emitted transient `.bin` link warnings, but direct fallback binaries remained present and executable.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node --check scripts/assistant-workbench-entry-qa.mjs`
- PASS `git diff --check`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry node scripts/assistant-workbench-entry-qa.mjs`
  - `QA_STATUS=0`
  - Desktop/mobile passed: `assistant suggestions popover renders an icon command list`, `assistant suggestions keep safe type markers`, `assistant suggestions popover shell is card-free`, `assistant suggestions popover avoids nested card surfaces`, `assistant entry proof does not call /api/ai/chat`, and `assistant workbench entry has no horizontal overflow`.
- Visual sanity checked `assistant-workbench-suggestions-desktop.png`.

## DB / Prisma
- No schema changes.
- No Prisma validate/generate/db push was needed.
- No DB writes, provider calls, `AiUsageLog` writes, CRM fact writes, production actions, or external service changes were performed.

## NANDA Alignment
- No AgentFacts manifest, protocol adapter, provider contract, or registry status changed.
- This is a least-disclosure interface simplification: suggestion types are safe UI metadata only and do not expose prompts, transcripts, provider payloads, private customer data, or registry metadata.
- Global assistant capability remains `internal-only`; no external NANDA or third-party registry action was attempted.

## Next Recommended Loop
- Continue assistant simplification by reviewing history and artifact surfaces for any remaining text-heavy controls that can become icon-led popovers or flat rails.
- Keep passive/active proof separate: passive assistant entry should keep asserting no `/api/ai/chat`; any future suggestion-click proof should intercept `/api/ai/chat` in a separate active-send test.
