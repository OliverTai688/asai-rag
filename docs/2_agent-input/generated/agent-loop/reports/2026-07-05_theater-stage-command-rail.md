# 2026-07-05 Theater Stage Command Rail

## Strategic Review Gate
- Main goal: continue Route B theater / adjacent AI workbench simplification by removing stacked card-like control regions.
- Recent loops compacted the page header and collapsed the stage into one chat/map tab shell. This loop follows the next concrete UI bottleneck: duplicated stage controls around the chat/map surface.
- This is an L2 implementation/proof slice. It changes responsive UI structure and proof assertions, not documentation-only tracking.

## Selected Slice
- Compress the Route B stage experience header into one mobile command rail.
- Keep chat/map as icon tabs and keep character/evidence/provider/advanced controls as icon popovers.
- Preserve comment mode, private chat, relationship map, guarded-disabled provider proof, no-provider behavior, and no confirmed CRM write.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Converted the stage experience header to a single responsive command rail with `data-route-b-stage-experience-header-density="mobile-command-rail"`.
  - Kept the mobile visual stage header icon-only by hiding the stage title visually below `sm`, while desktop still shows the current stage title.
  - Added `data-route-b-stage-command-rail="true"` and `data-route-b-stage-command-actions="true"` markers for QA.
  - Reduced stage tool trigger size from `40px` to `36px` on mobile, preserving the `40px` desktop size.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added browser assertions that the stage workspace has one mobile command rail and exactly four compact tool actions with no internal overflow.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - Added static marker coverage for the new command rail markers and proof labels.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned a read-only explorer subAgent to inspect the current diff for scope, protected logic risk, and command rail accessibility/layout concerns.
- The subAgent did not edit files and found no protected-logic touch.
- It noted that the first proof only checked the tool-action rail overflow, not the whole combined command rail; added `stage workspace command rail has no horizontal overflow` to close that QA gap.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `git diff --check`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_178f56e431cb42468005791ee65cf19d`.
  - New assertions passed for desktop/mobile empty and seeded sessions: `stage workspace uses one mobile command rail`, `stage workspace command rail has no horizontal overflow`, and `stage workspace command rail keeps four compact tool actions`.
  - No fake `AiUsageLog`: `before=6 after=6`.
- Visual sanity checked refreshed mobile chat and relationship-map screenshots.
- Browser plugin note: the in-app Browser skill was loaded and retried after troubleshooting, but the Browser webview attach timed out twice on localhost. The dedicated Playwright QA script completed and produced the screenshots above.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: provider boundary values remain in data markers/proof popovers, not visible raw enum chrome.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue simplifying the lower composer/mode dock rails so the chat input, comment mode, and next-turn preview feel like one flow instead of separate tool islands.
- Keep the command-rail proof pattern: every new icon-only simplification should have stable `data-*` markers, no overflow assertion, and mobile screenshot evidence.
