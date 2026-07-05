# 2026-07-05 Route B Source Command Rail

## Strategic Review Gate
- Main goal: continue theater / adjacent AI workbench simplification by removing duplicated card regions and pushing secondary proof into icon popovers, sheets, tabs, or the stage flow.
- Recent loops compacted Route B red-line, context, next-turn, and source child panels. The previous loop identified the parent `來源瀏覽` header as the next duplicated explanatory surface.
- This is an L2 implementation/proof slice. It changes only Route B session UI and QA assertions; theater provider/session/scoring/API contracts remain untouched.

## Selected Slice
- Compact the parent source browser header into a flat command rail.
- Keep only a short visible advisor summary: `只讀來源・三類切換・不寫 CRM`.
- Move the selected source count summary into a guidance popover opened by an info icon.
- Keep the three source modes as icon tabs with stable accessible names: `會議訊號`, `人物脈絡`, `關係線索`.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Replaced the parent source header title/summary stack with `data-route-b-source-browser-header="compact-command-rail"`.
  - Added `data-route-b-source-browser-guidance-trigger="true"` and `data-route-b-source-browser-guidance-popover="true"` so selected source details live behind an icon popover.
  - Converted source selection into `data-route-b-source-browser-tabs="icon-rail"` with flat icon-only tabs.
  - Preserved existing `data-route-b-source-browser-summary*`, source browser active markers, source panel markers, boundary proof popovers, and no-write copy.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added desktop/mobile assertions for the compact source command rail, guidance popover, and flat source icon tabs.
  - Added proof that long source summaries are hidden from the parent header and present in the guidance popover.
  - Avoided re-clicking the already selected source tab and closed the guidance popover through its trigger to keep Base UI portal/tooltip interactions stable.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned read-only explorer subAgent `Franklin` to inspect source browser parent header and QA risk.
- Franklin did not edit files.
- Franklin confirmed the markers to preserve and recommended the new command rail, guidance popover, and icon rail assertions.
- Franklin also highlighted the mobile risk around `min-w-0`, `truncate`, and popover `max-w`; those constraints were included in the implementation.

## Validation
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` still fails before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- Expected blocked baseline: `pnpm lint:changed` fails before running with the same `[ERR_PNPM_IGNORED_BUILDS]` pnpm wrapper issue.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS targeted fallback ESLint: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `git diff --check`
- Browser skill: read the in-app Browser skill and full browser documentation. Used the project Route B Playwright QA harness for authenticated/dev-header proof.
- PASS browser proof: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_24a9e2f2dba94a24a2c050b27ef991f8`.
  - New desktop/mobile assertions passed: source browser compact command rail, hidden long header summary, guidance popover, flat source icon tabs, child source panels still intact.
  - No fake `AiUsageLog`: `before=6 after=6`.

## Screenshots
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-browser-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-browser-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-guidance-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-guidance-popover-mobile.png`
- Existing Route B advanced/source boundary screenshots in the same folder were refreshed by the full browser QA run.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: source counts and boundary detail moved into a scoped popover; default UI only shows advisor-facing source scope.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue Route B advanced panel simplification by scanning for remaining duplicated section headings inside boundary/proof popovers.
- Good next candidate: audit source boundary popover titles for repeated parent/child phrasing while preserving raw proof attributes and no-write markers.
- Push skipped by user instruction.
