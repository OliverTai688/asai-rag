# 2026-07-05 Route B Red-Line Guidance Popover

## Strategic Review Gate
- Main goal: continue theater / adjacent AI workbench simplification by removing always-visible explanatory card regions and keeping action surfaces in icon rails, popovers, tabs, or the core experience flow.
- Recent loops already collapsed Route B stage, composer, review, and compliance guidance surfaces. This loop targets the remaining always-visible long guidance in the Route B `合規紅線` tab.
- This is an L2 implementation/proof slice, not a documentation-only loop. It changes UI structure and browser assertions while preserving Theater contracts and provider boundaries.

## Selected Slice
- Collapse the `紅線工作台 / 守門紅線` header into one compact command rail.
- Move the long red-line scope copy into an info popover.
- Keep red-line read/save/boundary actions as an icon rail next to the guidance trigger.
- Preserve no-provider behavior, no confirmed CRM fact write, and red-line workflow boundary proof.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Reworked `RouteBSevereRedLineWarningPanel` header into `data-route-b-red-line-header="compact-command-rail"`.
  - Replaced the always-visible long red-line explanation with the short summary `嚴重即時・單條聚焦・顧問處置`.
  - Added a card-free `守門紅線說明` popover for the full guidance text.
  - Kept read, save, and boundary proof controls in the existing icon rail, nested inside the same header action cluster.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added desktop/mobile browser assertions for the compact header, card-free popover, hidden-by-default long guidance, nested icon toolbar, and no overflow/card chrome.
  - Added screenshots for the new red-line guidance popover.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- No new subAgent was spawned in this loop. This was a narrow follow-up from the previous Route B stage/review simplification recommendation and used the existing dedicated browser QA harness as proof.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` still fails before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- Expected blocked baseline: `pnpm lint:changed` fails before running with the same `[ERR_PNPM_IGNORED_BUILDS]` pnpm wrapper issue.
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `git diff --check`
- PASS browser proof: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_49aa973a14964b0ea96a0fefd1c0c450`.
  - New desktop/mobile assertions passed: `red-line browser header compresses guidance and actions into one command rail`, `red-line browser header keeps only a short summary before popover`, `red-line guidance popover is card-free`, and `red-line guidance long copy lives inside popover`.
  - No fake `AiUsageLog`: `before=6 after=6`.

## Screenshots
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-guidance-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-guidance-popover-mobile.png`
- Existing Route B stage screenshots in the same folder were refreshed by the full browser QA run.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: red-line boundary values remain in data markers/proof popovers, while the default UI shows advisor-facing labels only.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue with Route B advanced/context surfaces: scan for remaining always-visible explanatory copy or duplicated proof text and move it behind icon popovers or sheet-scoped controls.
- Keep the same proof pattern: stable `data-*` markers, desktop/mobile no-overflow checks, card-free popover assertions, and refreshed screenshots.
