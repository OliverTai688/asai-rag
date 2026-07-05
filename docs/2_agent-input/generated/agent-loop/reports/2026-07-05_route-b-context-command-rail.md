# 2026-07-05 Route B Context Command Rail

## Strategic Review Gate
- Main goal: continue theater / adjacent AI workbench simplification by removing always-visible explanatory regions and keeping secondary material in icon rails, popovers, sheets, tabs, or the core experience flow.
- Recent loops already compacted Route B stage, advanced sheet, review/compliance, and red-line guidance. This loop follows the remaining `舞台脈絡` surface, where context guidance and provider guard explanation still read as separate visible regions.
- This is an L2 implementation/proof slice. It changes UI structure and browser QA assertions while preserving Theater Route B provider/session contracts.

## Selected Slice
- Collapse the `舞台脈絡` context browser header into one compact command rail.
- Keep context categories as icon tabs inside that rail.
- Move context summary guidance into an info popover.
- Shorten the default `AI 回覆邊界` provider guard copy and keep the full explanation inside the existing proof popover.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Added `data-route-b-context-header="compact-command-rail"` around the context browser heading.
  - Replaced the visible context summary with `只讀脈絡・五類切換・不寫 CRM`.
  - Added `舞台脈絡說明` as a card-free info popover with the selected context summary and no-write guidance.
  - Converted the context category tabs to a nested `data-route-b-context-tabs="icon-rail"` rail.
  - Replaced the always-visible provider guard sentence with `保護中・不寫 CRM・需紀錄`; moved the full provider-guard sentence into the proof popover.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added desktop/mobile assertions for the compact context header, context guidance popover, flat icon tab rail, and hidden-by-default long guidance.
  - Added provider guard assertions that default UI shows the short summary while the full explanation remains in the proof popover.
  - Added screenshots for the new context guidance popover.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned a read-only explorer subAgent for a narrow inspection of remaining Route B session UI noise.
- The subAgent did not edit files.
- It identified `RouteBProviderGuardStrip` as the remaining default long-copy hotspot; that recommendation was folded into this loop after the context header work.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` still fails before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- Expected blocked baseline: `pnpm lint:changed` fails before running with the same `[ERR_PNPM_IGNORED_BUILDS]` pnpm wrapper issue.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS targeted fallback ESLint: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`
- PASS `git diff --check`
- Browser skill: loaded and connected to the browser runtime, then the in-app Browser webview timed out while attaching to the local page. Read troubleshooting guidance and used the project Route B Playwright QA harness for the authenticated/dev-header flow.
- PASS browser proof: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_f07fcc09b32e423a863265c80337aad2`.
  - New desktop/mobile assertions passed: `context browser header compresses guidance and tabs into one command rail`, `context browser header keeps only a short summary before popover`, `context browser tabs collapse into a flat icon rail`, `context guidance popover is card-free`, and provider guard proof remains hidden until popover open.
  - No fake `AiUsageLog`: `before=6 after=6`.

## Screenshots
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-guidance-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-guidance-popover-mobile.png`
- Existing context/provider and Route B stage screenshots in the same folder were refreshed by the full browser QA run.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: provider and visibility proof values remain in data markers/proof popovers, while the default context UI only shows advisor-facing summaries.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue scanning Route B adjacent AI workbench surfaces for duplicated first-screen explanation, especially next-turn preview/provider views and source evidence child panels.
- Keep the same proof pattern: stable `data-*` markers, card-free popover assertions, desktop/mobile no-overflow checks, and refreshed screenshots.
