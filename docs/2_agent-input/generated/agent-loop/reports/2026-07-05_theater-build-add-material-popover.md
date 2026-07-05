# 2026-07-05 Theater Build Add Material Popover

## Strategic Review Gate
- 主目標：延續 theater / AI 工作台的低噪音介面收斂，優先消除多卡片與常駐設定區。
- 最近成果：`/theater/build` 的場域建構包已改成 icon tabs focused panel；本輪沿用同一安全切片，處理其中仍像表單卡片的「補素材」區。
- 本輪不是文件整理：完成一個 L2 UI implementation + browser proof slice，並更新 QA anchors。
- 產品推進：補素材主面只留下目前設定摘要、內容輸入與加入動作；分類/可信度降到 icon popover，讓建場流程更接近「一步一事」。

## Scope
- 只改：
  - `src/app/(dashboard)/theater/build/page.tsx`
  - `scripts/theater-build-workspace-qa.mjs`
  - theater build workspace screenshots
- 未改：
  - `addMaterial(text, dataClass, category)` contract
  - `/api/ai/theater-build`
  - `/api/theater/route-b/sessions`
  - `handleStartRouteBSession`
  - provider / store / Prisma / Theater enum
  - 高敏感建場 gate copy

## Completed
- 將 `AddMaterialForm` 的兩個常駐 native select 移除。
- 新增 compact settings summary rail，顯示目前素材類別與可信度。
- 新增 icon-only settings trigger：`aria-label="調整素材分類與可信度"`。
- 用 existing `Popover` 收納：
  - 7 個素材類別 option
  - 3 個可信度 option
- 保留原本 textarea placeholder behavior：類別切到 `陪演角色` 時仍顯示 `王太太|DECISION_MAKER` 範例。
- 保留 submit behavior：只呼叫 `onAdd(text, dataClass, category)` 並清空 `text`。
- QA 新增：
  - 補素材 tab labeled icon assertion
  - add panel single panel assertion
  - no native select assertion
  - settings popover category/class option count
  - popover selection updates local state
  - AddMaterialForm strict no-card source slice

## Validation
- PASS: `node --check scripts/theater-build-workspace-qa.mjs`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace node scripts/theater-build-workspace-qa.mjs`
- BLOCKED by local dependency approval guard:
  - `pnpm exec tsc --noEmit --pretty false`
  - `pnpm lint:changed`
  - Both failed before execution with `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.

## Browser Evidence
- Refreshed:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-mobile.png`
- New focused evidence:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-add-material-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-add-material-popover-mobile.png`
- Browser QA covered desktop and mobile, no horizontal overflow, no passive `/api/ai/theater-build`, and no Route B session creation.

## DB / Prisma / Provider
- DB writes: none.
- Prisma changes: none.
- Provider calls: none.
- `AiUsageLog`: not touched because no AI route was triggered.

## NANDA Alignment
- No AI module, manifest, registry state, adapter, or external discovery change.
- Existing internal-only Theater capability remains unchanged; this loop only simplifies the local UI that prepares a stage packet.

## Remaining Blockers
- Local `pnpm` wrapper still fails before command execution due ignored dependency build approval.
- Push remains skipped by prior user instruction.

## Next Recommended Slice
- If continuing theater build: reduce the main conversation composer/control dock further with a command-menu or segmented flow, without touching `/api/ai/theater-build`.
- If moving to theater session: only choose a source-safe control rail or comment-mode UI polish slice that keeps Route B provider/session QA anchors intact.
