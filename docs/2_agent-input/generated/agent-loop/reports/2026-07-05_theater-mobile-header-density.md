# 2026-07-05 Theater Mobile Header Density

## Strategic Review Gate
- Main goal: continue Route B theater / AI workbench simplification without adding more cards or proof panels.
- Previous loop collapsed the session into one chat/map tab shell. This loop follows its next recommendation: tighten mobile header density so the playable theater surface enters the first screen sooner.
- This is an L2 UI proof slice, not a copy-only pass: it changes responsive structure, keeps proof access, and updates browser/static QA markers.

## Selected Slice
- Compact the Route B session header on mobile while preserving desktop rhythm.
- Keep the full accessible theater title even when the mobile visual title is shortened.
- Preserve the card-free header rail, provider guarded proof, summary popover, chat/map tabs, private chat, comment annotations, and no-provider/no-CRM-write boundaries.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Reduced mobile page padding and gap while leaving `sm+` spacing unchanged.
  - Marked the stage header and rail with `data-route-b-stage-header-density="compact-mobile"` and `data-route-b-stage-header-rail-density="compact-mobile"`.
  - Shortened the mobile visual title to `林先生 劇場` while keeping the full heading accessible name via `aria-label`.
  - Reduced mobile rail font size, spacing, summary button size, and back-button footprint.
  - Removed rail-level overflow clipping after read-only review flagged a possible focus-ring clipping risk; truncation remains scoped to the provider text.
  - Gave the mobile workspace a slightly larger minimum height by using `min-h-[calc(100vh-190px)]` below `sm`.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Updated header assertions to require the compact header and compact flat metadata rail markers.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - Added static marker coverage for the compact header density markers and updated the proof text expectations.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned a read-only explorer subAgent to review the final diff for accessibility marker preservation, QA coverage, and mobile overflow/layout risk.
- The subAgent did not edit files and found no blocker. It noted one minor focus-ring clipping risk from rail-level `overflow-hidden`; this was fixed before final validation.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `git diff --check`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS browser proof after fix: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_5818a7be70194dde9391c821f499ac95`
  - New assertions passed: desktop/mobile `stage header declares card-free compact shell` and `stage header metadata is a compact flat rail`.
  - First browser run failed because the shortened mobile visual heading removed the accessible `多角色劇場` name. Fixed with `aria-label`, then full browser QA passed.
  - No fake `AiUsageLog`: `before=6 after=6`.
- Visual sanity checked refreshed mobile chat and relationship-map screenshots.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop keeps proof least-disclosure: guarded provider state remains in data markers and the summary popover, not as visible raw enum text.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue reducing duplicated control chrome around the Route B session command rails, especially where mobile still shows repeated icon clusters near the stage view tabs and mode dock.
- Preserve the compact header `aria-label` pattern whenever mobile visual copy is shortened.
