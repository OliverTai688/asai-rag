# 2026-07-03 Route B Review Row Lists

## Strategic Review Gate
- 主目標：延續劇場模式 UI 簡化，移除 Route B review/compliance 內剩餘的 pill tab clusters，讓劇場模式維持「關係圖 + 聊天室 + comment mode + 進階抽屜」的單一體驗結構。
- 最近三輪已完成 settings rails、review tabs rails、review toolbar rails；本輪不重做外層 tabs，而是處理下一個具名未收斂點：五視角、紅線、待審閱候選項目 selector。
- Acceptance anchor：`/theater/[sessionId]` 的五視角回顧與待審閱候選仍可讀取 seeded review/candidate，desktop/mobile 無水平 overflow，且 provider/no fake `AiUsageLog`/no confirmed CRM write 邊界不變。

## Completed Slice
- `RouteBFeedbackReviewPanel` 的五視角 selector 從 `rounded-full` pill tab buttons 改為 `border-y + divide-y` flat row-list。
- `RouteBFeedbackReviewPanel` 的紅線 selector 改為 flat row-list，右側只保留狀態文字，不再形成一串小膠囊。
- `RouteBComplianceReviewIntakePanel` 的候選 selector 改為 flat row-list，保留 tab semantics、active row marker 與原 click handlers。
- 新增 stable markers：`data-route-b-feedback-perspective-selector-surface="row-list"`、`data-route-b-feedback-red-line-selector-surface="row-list"`、`data-route-b-compliance-candidate-selector-surface="row-list"` 及 per-row active markers。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 shared row-list assertion helper，檢查 row-list class、row count、active row count、no pill/card chrome、no horizontal overflow。
- Browser QA 會先用既有 no-provider owner-scoped API seed red-line action state、deterministic feedback review、compliance intake candidates，再點 read icon 載入資料，避免只驗 empty state。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新增 static markers 與 QA coverage markers。

## SubAgent
- Read-only subAgent `019f26bf-e58d-7741-8eb2-cb4af7e6ed8f` 檢查 review/compliance item selectors。
- 採納：三組 selector 改為 row-list、保留 tab semantics、不碰 API/store/Theater enum/scoring JSON/AiUsageLog/Prisma、QA scope 只掃 selector buttons 避免誤判 evidence badges。
- 採納延伸：browser QA 用 seeded deterministic review/candidate 狀態驗真實 row-list；generate/provider action 仍不點。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log: 617 PASS lines, 0 FAIL lines.
  - desktop/mobile feedback perspective selector renders as shared flat row-list, row count 5, exactly one active row.
  - desktop/mobile feedback red-line selector renders as shared flat row-list, row count 18, exactly one active row.
  - desktop/mobile compliance candidate selector renders as shared flat row-list, row count 2, exactly one active row.
  - seeded review/candidate flow remains no-provider, no notification, no confirmed CRM write.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Refreshed by full browser proof under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.
- Key updated views: `route-b-session-stage-feedback-browser-desktop.png`, `route-b-session-stage-feedback-browser-mobile.png`, `route-b-session-stage-compliance-browser-desktop.png`, `route-b-session-stage-compliance-browser-mobile.png`.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions and seeds owner-scoped review state through existing QA APIs only.
- No API route, BFF payload, theater store, Theater enum, provider candidate/append contract, scoring JSON, or statePatch write semantics changed.
- No provider call was introduced; QA clicks read icons only, not generate/provider actions.
- No raw provider payload rendering, no external notification, no confirmed CRM fact write, and no fake `AiUsageLog`.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, external discovery, or cross-org agent access changed.
- This is UI + proof hardening only; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the recurring local tool blocker.

## Next Recommended Entry
- Continue with the next visible simplification seam: reduce remaining long red-line rule tab rail or review detail evidence badge clusters into compact row/action-popover patterns, while preserving Route B relation map, chat/comment flow, provider guard, and no-CRM-write proof.
