# 2026-07-05 Theater Composer Single Flow

## Strategic Review Gate
- Main goal: continue Route B theater / adjacent AI workbench simplification by reducing stacked control regions.
- Recent loops made the stage header compact, then collapsed chat/map into a single workspace and one stage command rail. This loop follows the next recommended entry: the lower composer and mode dock.
- This is an L2 UI/proof slice. It changes responsive structure and assertions, not docs-only evidence.

## Selected Slice
- Make the Route B composer area read as one input-command flow instead of an input band plus a separate tool band.
- Preserve advisor conversation, observation mode, comment annotations, next-turn preview, private targeting, provider guarded proof, and no confirmed CRM write.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Marked the composer dock as `data-route-b-composer-flow="single-surface"` and `data-route-b-composer-flow-surface="input-command-rail"`.
  - Removed inner `border-y` chrome from advisor, observe, and comment active composer content so the outer composer dock owns the surface.
  - Added `inline-flow` markers for advisor, observe, and comment mode content.
  - Marked the mode dock as `data-route-b-mode-dock-surface="command-rail"` and tightened its vertical gap.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added browser assertions for one card-free composer flow, no nested card shells, and no composer-flow overflow.
  - Updated advisor/comment/observe checks to require the new `inline-flow` surface and absence of inner `border-y`.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - Added static source marker and proof-label coverage for the new composer single-flow contract.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned a read-only explorer subAgent to inspect the current diff for scope, protected-logic risk, and layout/accessibility concerns.
- The subAgent did not edit files and confirmed the diff is limited to Route B composer/mode-dock surface simplification.
- It found no protected-logic touch and no obvious layout/a11y regression. Its only watch item was mobile spacing after `py-2` -> `py-1`; refreshed mobile screenshot remained readable.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `git diff --check`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS browser proof: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_3432ed21bad54a21abb847da03c34227`.
  - New assertions passed for desktop/mobile: `composer dock is one card-free input command flow`, `composer dock single flow avoids card shells and overflow`, and `advisor composer shares the single inline flow`.
  - No fake `AiUsageLog`: `before=6 after=6`.
- Visual sanity checked refreshed mobile mode-dock screenshot.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This is a least-disclosure UI simplification: guarded provider status remains in proof popovers/data markers, not visible raw provider chrome.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue the same lower-surface simplification by merging the comment boundary / next-turn action semantics into a more unified command model, or move adjacent AI workbench surfaces toward this same input-command-flow contract.
- Keep every icon-only simplification covered by stable data markers, overflow assertions, and refreshed mobile screenshot evidence.
