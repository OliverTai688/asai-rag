# 2026-07-05 Route B Source Child Rails

## Strategic Review Gate
- Main goal: continue theater / adjacent AI workbench simplification by removing duplicated visible card regions and keeping proof/context in icon rails, popovers, tabs, or the main stage flow.
- Recent loops compacted Route B red-line, context, and next-turn headers. The previous loop's report identified source evidence child panels as the next remaining duplicated surface.
- This is an L2 implementation/proof slice. It changes Route B source evidence UI and QA assertions while preserving provider/session/scoring contracts and all source-boundary proof markers.

## Selected Slice
- Remove duplicated child panel headings from the `來源證據` source browser: `會議訊號來源`, `人物脈絡來源`, and `關係線索來源`.
- Keep parent `來源瀏覽` label/summary and source tabs as the single source selection hierarchy.
- Convert child summaries into flat hairline rails and keep boundary details behind the existing icon popovers.
- Fix the visible typo `關係邊邊界` -> `關係邊界`.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Replaced meeting-signal child title/summary with `data-route-b-meeting-signal-source-summary-rail="true"` containing compact metrics: `訊號 / 待確認 / 補問`.
  - Replaced family-profile child title/summary with `data-route-b-family-profile-source-summary-rail="true"` containing compact metrics: `人物 / 線索 / 待確認`.
  - Replaced relationship-edge child title/summary with `data-route-b-edge-shadow-source-summary-rail="boundary-only"` and one short no-write boundary prompt.
  - Kept all source row lists, boundary proof popovers, raw proof data attributes, and no-write markers intact.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added desktop/mobile assertions that source child summaries are flat rails, not card shells.
  - Added assertions that duplicated child headings are no longer visible by default.
  - Preserved existing row-list, boundary proof, raw attribute, no-overflow, and no-card assertions.
- Refreshed Route B source evidence screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned read-only explorer subAgent `Hilbert` to inspect Route B source evidence child panels and QA risk.
- Hilbert did not edit files.
- Hilbert confirmed the three duplicated child headings and highlighted the proof markers to preserve: parent source browser markers, meeting/family/edge root markers, row list markers, boundary proof rails/triggers/popovers, and raw proof attributes.
- Hilbert also confirmed the exact child headings were not directly asserted by existing QA; the only necessary QA updates were around meeting/family summary copy and edge metric structure.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` still fails before running because the Codex pnpm wrapper triggers `[ERR_PNPM_IGNORED_BUILDS]` approval metadata for Prisma/MSW/sharp/unrs-resolver builds.
- Expected blocked baseline: `pnpm lint:changed` fails before running with the same `[ERR_PNPM_IGNORED_BUILDS]` pnpm wrapper issue.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS targeted fallback ESLint: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`
- PASS `git diff --check`
- Browser skill: read the in-app Browser skill and full browser documentation, attempted to attach to `http://127.0.0.1:3100/theater`, then hit the known webview attach timeout. Read troubleshooting guidance and used the project Route B Playwright QA harness for authenticated/dev-header proof.
- PASS browser proof: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Session: `route_b_session_7cdb8ea120804ca88c5c169d936cbdfd`.
  - New desktop/mobile assertions passed: meeting summary flat rail, family summary flat rail, edge boundary prompt flat rail, and no duplicated child headers.
  - No fake `AiUsageLog`: `before=6 after=6`.

## Screenshots
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-signal-rows-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-signal-rows-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-rows-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-rows-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-rails-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-rails-mobile.png`
- Existing advanced/source boundary and Route B stage screenshots in the same folder were refreshed by the full browser QA run.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider candidate append, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: source boundaries remain in data attributes and proof popovers, while default source evidence UI only shows advisor-facing summaries.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue scanning the Route B advanced panel for remaining duplicated proof text or redundant nested rails after source/context/next-turn cleanup.
- Good next candidates: parent `來源瀏覽` header itself can be compacted into a command rail like context/next-turn, or the source boundary popovers can be audited for overly long visible titles while preserving proof attributes.
- Push skipped by user instruction.
