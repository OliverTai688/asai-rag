# 2026-07-03 Theater Build Package Sheet Rails

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，避免多卡片區域，改用 sheet 內 row/list rail 承載次要資訊。
- 最近三輪已完成 assistant inner rail、theater build workspace rail、theater build source-review bands；本輪不重做 chat/source review，而是處理同一 `/theater/build` 右側 `場域建構包` sheet 的剩餘小卡片。
- Acceptance anchor：`場域概要`、`角色`、`素材分層`、完成提示改成 card-free row/list 結構；保留 `AddMaterialForm` 表單控件與 Route B 建場流程不動。

## Completed Slice
- `DraftRow` 改成純 row，移除 `rounded-lg border bg-paper` mini-card。
- `DraftList` 改成素材分層 row，父層以 `divide-y + border-y` 呈現單一 rail。
- Sheet 內角色列表改為 `divide-y` row rail，角色 row 移除 card frame。
- 完成提示改為 `border-y` note，不再是 rounded card。
- 新增 `data-theater-build-package-sheet-*`、draft/material/character row markers，並在 `scripts/theater-build-workspace-qa.mjs` 加上 source-slice strict guard。

## SubAgent
- Read-only subAgent `019f24ce-e490-78c0-9010-8bd6467ed279` 建議本輪只動 `DraftRow`、`DraftList`、角色 rows、完成提示，且不碰 `AddMaterialForm`、`handleStartRouteBSession`、source-review/sensitive gate。
- 採納：`AddMaterialForm` 保持原表單控件，避免擴大範圍；QA 新增針對 sheet/DraftRow/DraftList 的 strict mini-card fragment check。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/build/page.tsx' scripts/theater-build-workspace-qa.mjs`
- PASS: `node --check scripts/theater-build-workspace-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-build-workspace-qa.mjs`
  - source markers preserved across workspace, source-review, stage review, sensitive gate, and package sheet.
  - strict sheet source guard rejects `rounded-lg`, `rounded-xl`, `rounded-2xl`, `shadow-*`, `bg-card`, and `border border-hairline bg-paper` in package sheet / `DraftRow` / `DraftList` slices.
  - desktop/mobile browser proof opens `場域建構包`, verifies summary/material rails and row markers, no `/api/ai/theater-build`, no Route B session request, no horizontal overflow.
- PASS: in-app browser DOM proof on `http://127.0.0.1:3100/theater/build`: package sheet opened, sheet card-free marker present, summary rail count 1, draft row count 4, material rail count 1, draft list count 3, no horizontal overflow.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-mobile.png`
- Both screenshots now capture the opened `場域建構包` sheet as the proof surface.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate needed.
- No DB writes.
- No provider calls and no fake `AiUsageLog`; proof confirms no theater-build provider request and no Route B session creation.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, or external access changed.
- This is UI-only internal theater build simplification; registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Next Recommended Entry
- Continue the same simplification language into adjacent theater/assistant transition controls, or evaluate whether long source-review boundary copy should move behind icon popovers without weakening sensitive-data visibility.
