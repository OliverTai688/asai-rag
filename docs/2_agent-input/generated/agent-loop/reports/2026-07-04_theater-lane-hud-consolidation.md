# 2026-07-04 Theater Lane HUD Consolidation

## Strategic Review Gate
- Main goal: continue theater/AI workbench simplification toward fewer card-like regions and more icon rail / popover / sheet driven controls.
- Recent loops cleaned visible technical copy in Route B theater proof surfaces; this loop avoids another copy-only pass and makes a small L2 structure change.
- Acceptance target: Route B session UI keeps relationship map, group/private chat, comment mode, advanced sheet, no-provider boundary, and no fake `AiUsageLog`, while removing one redundant chat lane header region.

## Selected Slice
- Implemented a safe incremental version of the subAgent recommendation.
- SubAgent recommended a larger single-shell `chat/map` tab architecture; this is useful next, but too broad for one heartbeat because current browser QA deeply covers map/chat/composer interactions.
- This loop instead merged the separate `群聊/私聊` lane header into the existing game/chat HUD, reducing the right-side chat area from HUD + lane header + panel + composer to HUD + panel + composer.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Removed the standalone `data-route-b-stage-lane-header-rail` row.
  - Extended `RouteBGameChatHud` to accept `stageLane` and `onStageLaneChange`.
  - Moved the `群聊/私聊` icon rail into the HUD summary row with `data-route-b-stage-lane-summary-rail="hud"`.
  - Preserved all group/private lane behavior, private-focus map click behavior, comment mode, advanced sheet, provider proof, and raw no-provider/no-CRM data markers.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Updated assertions to require the old lane header to be absent and the new HUD lane summary rail to be present.
  - Kept existing checks for group/private switching, one active lane panel, no horizontal overflow, comment mode, provider boundary, and no fake `AiUsageLog`.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - Added static marker coverage for the new HUD lane summary rail.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Used a read-only explorer subAgent to inspect theater session/list QA and recommend the next UI simplification slice.
- The larger recommendation is to eventually convert map/chat into a single-shell tab experience; next loop can use that as the starting point.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs && node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `git diff --check`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running with `[ERR_PNPM_IGNORED_BUILDS]` for approved-builds metadata.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_a68de5edb4a345268c93c72448dc60dd`
  - New assertion passed: `stage lane header is merged into the HUD summary rail`
  - No fake `AiUsageLog`: `before=6 after=6`
- In-app Browser setup documentation was read; a lightweight `/theater` DOM check timed out while waiting for the webview attach, so official browser evidence for this loop is the passing local Playwright harness.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This is a least-disclosure UI simplification: proof fields remain data markers and popovers, while the working surface becomes less fragmented.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Use the subAgent recommendation as the next implementation slice: evaluate a single-shell `chat/map` tab structure for Route B session so the relationship graph becomes a mode inside the same experience rather than a permanent neighboring region.
- Keep all `data-route-b-*` proof markers and update browser QA before changing the layout.
