# 2026-07-05 Route B Source Boundary Proof Rails

## Strategic Review Gate
- Main goal: continue theater / adjacent AI workbench simplification by removing duplicated card-like regions and keeping secondary evidence behind icon popovers, sheets, tabs, or compact rails.
- Recent loops compacted Route B red-line, context, next-turn, source child panels, and the parent source browser command rail.
- This is an L2 implementation/proof slice. It follows the previous report's next candidate: simplify repeated boundary/proof headings inside source evidence popovers while preserving proof attributes and no-write markers.

## Selected Slice
- Compress the three source evidence boundary popover headers:
  - `會議訊號` boundary proof
  - `人物脈絡` boundary proof
  - `關係線索` boundary proof
- Replace duplicated two-level headings like `來源邊界` + `會議訊號邊界` with one flat proof rail and one short advisor-facing boundary summary.
- Keep all detailed proof fields inside the same popover and keep raw booleans in data attributes only.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Added flat proof rail headers:
    - `data-route-b-meeting-signal-source-boundary-header="proof-rail"`
    - `data-route-b-family-profile-source-boundary-header="proof-rail"`
    - `data-route-b-edge-shadow-source-boundary-header="proof-rail"`
  - Replaced repeated boundary titles with concise copy:
    - `會議訊號來源證明` / `限本次拜訪・不呼叫 AI・不寫 CRM`
    - `人物脈絡來源證明` / `限本組織關係圖・不顯示來源參照・不寫 CRM`
    - `關係候選來源證明` / `只讀候選・不回傳草稿・不寫 CRM`
  - Preserved source panel roots, source browser tabs, boundary proof grids, raw data attributes, and no-provider/no-CRM-write proof.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Added desktop/mobile assertions that each boundary popover header is a card-free flat proof rail.
  - Added assertions that old duplicate headings no longer appear in the new proof rail.
  - Preserved existing checks for advisor-facing metric values, raw attribute values, no raw booleans, no card chrome, and no horizontal overflow.
- Refreshed Route B session screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## SubAgent
- Spawned read-only explorer subAgent `Ptolemy` to inspect source boundary popovers and QA risk.
- Ptolemy did not edit files.
- The subAgent did not complete before the proof path finished and was closed; no subAgent findings were used as authoritative input for this loop.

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
  - Session: `route_b_session_c80a712ad72346ba82cca5dbba9b73c0`.
  - New desktop/mobile assertions passed: meeting/family/edge source boundary popover headers render as flat proof rails and hide duplicate `來源邊界` titles.
  - No fake `AiUsageLog`: `before=6 after=6`.

## Screenshots
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-meeting-boundary-proof-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-meeting-boundary-proof-popover-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-boundary-proof-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-boundary-proof-popover-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-boundary-proof-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-boundary-proof-popover-mobile.png`
- Existing Route B stage proof screenshots in the same folder were refreshed by the full browser QA run.

## DB / Prisma
- No schema changes.
- Browser QA used approved demo/test Route B writes only.
- No provider call, no fake `AiUsageLog`, no confirmed CRM fact write, no production external action.

## NANDA Alignment
- No AgentFacts manifest, provider adapter, registry status, or AI route contract changed.
- This loop preserves least-disclosure: default source evidence remains compact, proof details stay in scoped popovers, and raw proof values remain data attributes rather than visible booleans.
- Theater capability remains `internal-only`; no external registry publication.

## Next Recommended Loop
- Continue Route B advanced panel simplification by auditing adjacent boundary popovers outside source evidence, especially chat HUD or context provider guard headings that still show stacked title/subtitle patterns.
- Keep changes narrow: one boundary surface at a time with desktop/mobile QA and no API/provider/schema changes.
- Push skipped by user instruction.
