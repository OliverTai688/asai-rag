# 2026-07-05 Theater Build Package Sheet Tabs

## Strategic Review Gate
- 主目標：延續 theater 與 AI 工作台的介面簡化，優先移除同屏多卡片堆疊，改用 icon、popover、sheet、tabs 與單一任務流程。
- 最近成果：劇場首頁活動 popover、AI 工作台切換 popover、legacy theater 多處 command/rail/header 簡化已完成。本輪不是文件整理，而是 L2 implementation/proof slice。
- 本輪選擇：`/theater/build` 的右側「場域建構包」sheet 仍同時堆疊概要、角色、素材、補素材、開演區塊；這是使用者「不要多個卡片區域」方向下最小且安全的 theater 相鄰切片。
- 產品推進：完成後建場包從多段掃描頁變成 icon tabs focused panel，使用者一次只處理一個建場步驟，下一輪可繼續收斂補素材表單或 theater session 控制列。

## Scope
- 只改 UI rendering 與 QA proof：
  - `src/app/(dashboard)/theater/build/page.tsx`
  - `scripts/theater-build-workspace-qa.mjs`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/*`
- 未改：
  - `/api/ai/theater-build`
  - `/api/theater/route-b/sessions`
  - `handleStartRouteBSession`
  - `addMaterial`
  - Theater enum / SPIN 狀態機
  - 高敏感建場 gate copy
  - DB / Prisma schema / seed

## Completed
- 將「場域建構包」sheet 改為 `icon-tabs-focused-panel`：
  - `概要`
  - `角色`
  - `素材`
  - `補素材`
  - `開演`
- 每個 tab 使用 icon-only button，具備 `aria-label`、`role="tab"`、`aria-selected`、`aria-controls` 與 keyboard navigation。
- sheet 內一次只 render 一個 `tabpanel`，保留既有 draft summary、character rail、material rail、AddMaterialForm 與 Route B start action。
- completion/start 區改成 focused action panel，保留 `建立 Route B 劇場` 按鈕與既有 guarded-disabled 行為。
- QA script 新增檢查：
  - package sheet layout marker 必須是 `icon-tabs-focused-panel`
  - 5 個 labeled icon tabs
  - default summary panel
  - ArrowRight 切到角色與素材 panel
  - End 切到開演 panel
  - 任一時刻只有一個 package panel
  - passive proof 不打 `/api/ai/theater-build` 或 Route B session request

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
- Refreshed desktop/mobile screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-mobile.png`
- Browser proof covered desktop and mobile, with no horizontal overflow and no passive AI/provider/session calls.

## DB / Prisma / Provider
- DB writes: none.
- Prisma changes: none.
- Provider calls: none.
- `AiUsageLog`: not touched because this was a passive UI proof and did not trigger an AI route.

## NANDA Alignment
- No AI module, manifest, registry, protocol adapter, or external discovery change in this slice.
- Registry readiness remains unchanged. The UI continues to call existing internal Theater flows only when the user explicitly starts generation/session work.

## Remaining Blockers
- Local `pnpm` wrapper remains blocked by ignored dependency build approval. Direct repo-local TypeScript and lint fallbacks pass.
- Push remains skipped by prior user instruction.

## Next Recommended Slice
- Continue `/theater/build` simplification by converting `AddMaterialForm` settings into a compact popover while preserving `onAdd(text, dataClass, category)`.
- Alternative: move to theater session composer/control rail only if the slice can avoid provider/session contract changes and keep existing Route B QA anchors intact.
