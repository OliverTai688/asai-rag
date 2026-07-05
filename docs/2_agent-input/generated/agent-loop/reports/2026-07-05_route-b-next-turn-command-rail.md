# 2026-07-05 Route B Next-Turn Command Rail

## Strategic Review Gate
- Main goal: continue theater / adjacent AI workbench simplification by removing extra visible card regions and keeping secondary guidance in icon rails, popovers, sheets, tabs, or the core play flow.
- Recent loops compacted Route B stage, advanced sheet, review/compliance, red-line, and context surfaces. This loop targets the remaining `下一回合瀏覽` surface, where long guidance and selected-view summary still occupied default visible space.
- This is an L2 implementation/proof slice. It changes UI structure and browser QA assertions while preserving Theater Route B provider/session/scoring contracts.

## Selected Slice
- Collapse the `下一回合瀏覽` browser header into one compact command rail.
- Keep the four next-turn categories as icon tabs inside that rail.
- Move selected-view summary and long no-provider guidance into a card-free info popover.
- Preserve the refresh action as a single icon control in the same rail.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Added `data-route-b-next-turn-header="compact-command-rail"` around the next-turn header.
  - Replaced the always-visible long copy with `只讀預覽・四類切換・需確認`.
  - Added `下一回合瀏覽說明` as a card-free info popover containing the selected view summary and no-provider guidance.
  - Converted next-turn category tabs to `data-route-b-next-turn-tabs="icon-rail"`.
  - Kept the refresh action in the same compact rail with a stable proof marker.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added desktop/mobile assertions for compact next-turn header structure, hidden-by-default long guidance, card-free guidance popover, and flat icon tab rail.
  - Added screenshots for the new next-turn guidance popover.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned a read-only explorer subAgent for the next Route B simplification candidate.
- The subAgent did not edit files.
- It identified source evidence child panels as the next best target: `會議訊號來源`, `人物脈絡來源`, and `關係線索來源` duplicate parent source label/summary copy. Recommended next loop: remove or collapse those child header blocks while preserving boundary proof rails and data markers.
- It also spotted a small typo candidate if that area is touched: `關係邊邊界` -> `關係邊界`.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` still fails before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- Expected blocked baseline: `pnpm lint:changed` fails before running with the same `[ERR_PNPM_IGNORED_BUILDS]` pnpm wrapper issue.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS targeted fallback ESLint: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`
- PASS `git diff --check`
- Browser skill: loaded the browser runtime, attempted in-app Browser attach to `http://127.0.0.1:3100/theater`, then hit the known webview attach timeout. Read troubleshooting guidance and used the project Route B Playwright QA harness for the authenticated/dev-header flow.
- PASS browser proof: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_8b7f29c7fb284e56ba6ef4dae7fbac3e`.
  - New desktop/mobile assertions passed: `next-turn browser header compresses guidance, tabs, and refresh into one command rail`, `next-turn browser header keeps only a short summary before popover`, `next-turn browser tabs collapse into a flat icon rail`, `next-turn guidance popover is card-free`, and `next-turn guidance long copy lives inside popover`.
  - No fake `AiUsageLog`: `before=6 after=6`.

## Screenshots
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-guidance-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-guidance-popover-mobile.png`
- Existing next-turn, red-line, source, compliance, and Route B stage screenshots in the same folder were refreshed by the full browser QA run.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: provider and write-boundary proof stay in data markers/proof popovers, while default next-turn UI only shows an advisor-facing short summary.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Simplify source evidence child panels in the Route B source browser: remove duplicated child labels/summaries for `會議訊號來源`, `人物脈絡來源`, and `關係線索來源`; preserve proof rails, data markers, and desktop/mobile no-overflow assertions.
- Fix the `關係邊邊界` typo if working in that same source evidence area.
