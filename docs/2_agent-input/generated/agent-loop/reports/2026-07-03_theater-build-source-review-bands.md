# 2026-07-03 Theater Build Source Review Bands

## Strategic Review Gate
- 主目標：延續劇場模式與相鄰 AI 工作台的介面簡化，將 `/theater/build` 從多卡片區塊收斂成劇場工作流式的 band / row / icon-first 結構。
- 最近三輪已完成 assistant entry dock、assistant inner surfaces、theater build workspace rail；本輪不重複 chat/composer，而是處理下一個明顯卡片堆疊來源：source-review panels。
- 本輪 acceptance item：回應使用者「不要有多個卡片區域，全部用 icon, pop up 或是體驗結構去簡化」，聚焦 `VisitSourceReviewPanel`、`ClientBuildSourceReviewPanel`、source count / preview / stage readiness。

## Completed Slice
- 將 `VisitSourceReviewPanel` 與 `ClientBuildSourceReviewPanel` 外層從 rounded card 改為 `border-y` source-review band，新增 `data-theater-build-source-review-card-free` 護欄。
- 將 `SourceCountPill` 從 mini card 改成左髮絲線 metric rail；`SourcePreviewList` 改成 border-separated row list。
- 將 `FamilyProfileStageReview`、`MeetingSignalStageReview`、`RelationshipEdgeShadowReadiness` 內層卡片改成 row bands，保留既有 stage-only / readiness copy 與 marker。
- 高敏感 gate 保持警示框樣式與原文：`高敏感建場理由`、risk checkbox、`確認並重新建場` 未改動。
- `scripts/theater-build-workspace-qa.mjs` 新增 source marker 與 flatness guard，防止 source-review functions 回到 `rounded-xl`、`bg-card` 或 shadow card styling。

## SubAgent
- Read-only subAgent `019f24c6-dce1-7222-9d5b-1651eea7004a` 檢查了 `/theater/build` source-review scope，建議本輪只動 `VisitSourceReviewPanel`、`ClientBuildSourceReviewPanel`、`SourceCountPill`、`SourcePreviewList` 與三個 stage readiness 元件。
- 採納其保護邊界：不碰 `BLOCKED_SENSITIVE` semantics、Route B start、parser/material helpers、chat/composer markers。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/build/page.tsx' scripts/theater-build-workspace-qa.mjs`
- PASS: `node --check scripts/theater-build-workspace-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-build-workspace-qa.mjs`
  - source markers preserved for visit/client source review, family profile, meeting signal, narrator preview, edge-shadow readiness, sensitive gate label/copy.
  - flatness guard passed for all source-review functions.
  - desktop/mobile `/theater/build` browser proof passed: workspace/composer/message rails remain card-free, no provider route or Route B session request, no horizontal overflow.
- PASS: in-app browser DOM check on `http://127.0.0.1:3100/theater/build`: heading present, workspace/composer card-free markers present, `送出回答` aria label preserved, no horizontal overflow.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-mobile.png`
- Re-ran desktop proof; generated image matched tracked content with no git diff.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate needed.
- No DB writes.
- No OpenAI/Anthropic/provider route invoked; proof explicitly confirmed no `/api/ai/theater-build` or Route B session creation.

## NANDA Alignment
- No AI route or provider contract changed.
- Preserved internal theater build capability boundaries: source-review remains stage/readiness UI only, no CRM fact writeback and no registry/export change.
- Registry readiness unchanged: internal-only UI proof slice.

## Next Recommended Entry
- Continue flattening the right-sheet `場域建構包` secondary work items (`DraftRow`, `DraftList`, character rows) into row/list controls, or add a compact popover for long stage-only boundary notes if the page still feels text-heavy.
