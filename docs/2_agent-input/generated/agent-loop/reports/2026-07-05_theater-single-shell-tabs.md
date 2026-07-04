# 2026-07-05 Theater Single Shell Tabs

## Strategic Review Gate
- Main goal: keep simplifying Route B theater and adjacent AI workbench UI toward fewer card regions and more icon tabs, popovers, sheets, and flow-based controls.
- Recent loops removed visible provider/proof jargon and merged the lane header into the HUD. This loop is intentionally an L2 structure slice, not another copy-only pass.
- Acceptance target: Route B session keeps relationship map, chat, private targeting, comment annotations, provider/no-CRM proof, and browser QA coverage while collapsing the permanent map/chat split into one workspace surface.

## Selected Slice
- Implemented the next slice recommended by the read-only subAgent: a single theater workspace with icon tabs for chat and relationship map.
- Default experience is chat-first so the session opens as a playable theater/chat surface.
- Relationship map remains one click away in the same surface; clicking a map person switches back to chat/private lane and preserves addressee/state target synchronization.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Added `RouteBStageView` and `activeStageView` for `CHAT` / `MAP`.
  - Replaced the previous two-column stage workspace with one `data-route-b-stage-workspace="single-surface"` shell.
  - Added a card-free icon tab rail with stable `data-route-b-stage-view-*` and `data-route-b-stage-experience-*` markers.
  - Moved relationship map and chat lane into mutually exclusive active panels.
  - Preserved existing group/private lane behavior, comment mode, advanced sheet, proof popovers, no-provider markers, and no confirmed CRM write markers.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Updated initial assertions to expect chat-first tabs instead of an always-visible relationship map.
  - Added `openStageView()` to make each browser proof explicitly choose chat or map.
  - Updated stage workspace proof from "two direct experience regions" to "one active experience panel plus one icon tab rail".
  - Scoped map private-target clicks to the relationship graph to avoid same-label private lane buttons.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - Added static marker coverage for the single-tabs shell, chat/map panels, and tab labels.
  - Replaced the obsolete `hasRelationshipStageMap` initial-visible proof with chat-first tab proof markers.
- Refreshed 76 Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Used a read-only explorer subAgent to inspect the Route B session layout and QA risk before implementation.
- The subAgent completed without edits and was closed after its recommendation was integrated.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs && node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `git diff --check`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS targeted fallback ESLint: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_1fea5ec1192e4fdcbd446fa06dc48124`
  - Covered desktop and mobile Route B session flows.
  - New tab assertions passed: chat/map tabs exist, default is chat, map tab opens graph, map person click returns to chat/private lane.
  - Comment mode still saves annotation rows with no provider and no confirmed CRM write.
  - No fake `AiUsageLog`: `before=6 after=6`.
- Visual sanity checked refreshed desktop/mobile chat and relationship-map screenshots.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This is a least-disclosure UI simplification: map/chat proof fields remain scoped to data markers and popovers while the working surface becomes less fragmented.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue the same simplification path in adjacent AI workbench surfaces: reduce remaining duplicated proof/control rails into one shared command rail per surface.
- In Route B session, the next likely polish is mobile header density: keep the tab structure but tighten vertical rhythm around the title/tool rail without hiding proof access.
