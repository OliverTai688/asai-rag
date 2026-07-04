# 2026-07-04 Theater User-Facing Copy Simplification

## Strategic review gate
- Main goal: continue Route B theater UI simplification toward fewer card regions and more icon/popover/tabs/flow-based controls, while removing technical copy from user-facing surfaces.
- Recent loops completed provider/source/next-turn proof popover copy cleanup and card-free browser QA.
- This loop is not a repeat docs pass: it implements a narrow L2 UI/QA slice on the live theater session page.
- Acceptance target: Route B session UI browser QA for header, chat HUD, source/review/compliance/next-turn popovers, comment mode, no fake AiUsageLog, and no visible technical/debug copy in accessible control names.

## Changes
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Localized user-visible Route B technical copy in the stage header, summary popover, toast/error fallbacks, comment/advisor controls, review/compliance controls, next-turn controls, and read-error state.
  - Replaced user-facing `Route B`, `provider prompt context`, `瀏覽器 ID`, `原始中繼資料`, `原始草稿關係`, and `保留原始 AI 內容` copy with advisor-facing terms such as `舞台模式`, `系統整理的紅線脈絡`, `瀏覽器識別碼`, `中繼資料顯示`, `草稿關係顯示`, and `AI 內容保留`.
  - Kept `data-route-b-*` proof markers and audit `confirmationReason` unchanged for traceability.
- `scripts/theater-route-b-session-ui-qa.mjs`
  - Updated accessible-name selectors to the new advisor-facing copy.
  - Added a small stabilization wait after reading feedback review so the QA waits for a feedback view before tab assertions.
  - Preserved no-provider/no-fake-AiUsageLog and raw data marker checks.
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - Updated source marker expectations for renamed advisor/comment controls.
- Screenshot evidence under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/` was refreshed by the passing browser QA.

## SubAgent
- Used a read-only explorer subAgent to scan theater user-facing copy and QA selectors for remaining `Route B`, `provider`, `proof`, `next-turn`, `runtime`, `raw`, `payload`, and `ID` terms.
- Integrated the actionable findings for visible copy and accessible selector changes; left internal proof markers untouched.

## Validation
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs && node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Final pass used session `route_b_session_7248e6994d8c4640b1dae473ee1ae12b`.
  - No fake `AiUsageLog`: `before=6 after=6`.
  - One earlier browser QA attempt hit a transient Prisma interactive transaction timeout while seeding feedback review; rerun passed.
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before execution with `[ERR_PNPM_IGNORED_BUILDS]` for approved-builds metadata. Direct binary fallback above passed.

## DB / Prisma
- No schema changes.
- Browser QA performed approved demo/test Route B writes only.
- No provider-candidate call requirement, no fake `AiUsageLog`, no confirmed CRM fact write.

## NANDA alignment
- This is a least-disclosure presenter-layer improvement: external/user-facing copy now hides route/provider/raw-payload style terminology while internal markers continue to preserve verifiable capability boundaries.
- Registry readiness remains `internal-only`; no external registry publication or protocol change was made.

## Next recommended slice
- Continue scanning adjacent AI workbench/theater surfaces for visible technical words in empty states and popover titles, then prefer one small UI simplification slice over further report-only work.
