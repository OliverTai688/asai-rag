# 2026-07-05 Theater Build Comment Mode Composer

## Strategic Review Gate
- 主目標：延續 theater / AI 工作台的低噪音介面收斂，讓劇場建場更接近可操作流程，而不是多個常駐控制面板。
- 最近成果：`/theater/build` 的建構包 sheet 已改成 icon tabs focused panel，補素材設定也已收進 popover。
- 本輪選擇：主 conversation composer 仍只有單一路徑「送出回答」，尚未承接使用者早期要求的 comment mode / 情境註記。這是相鄰且安全的 no-provider UI slice。
- 本輪不是文件整理：新增 local-only comment mode、更新 browser QA，並保留 no provider/no session proof。

## Scope
- 只改：
  - `src/app/(dashboard)/theater/build/page.tsx`
  - `scripts/theater-build-workspace-qa.mjs`
  - theater build workspace screenshots
- 未改：
  - `/api/ai/theater-build`
  - `/api/theater/route-b/sessions`
  - `addMaterial(text, dataClass, category)`
  - Theater enum / SPIN 狀態機
  - provider / DB / Prisma
  - 高敏感建場 gate copy

## Completed
- 在建場 composer 新增 icon mode tabs：
  - `訪談回答`
  - `情境註記`
- `情境註記` 模式送出時只做 local state update：
  - 對話串 append `情境註記：...`
  - known materials append `UNKNOWN: scenario_note=...`
  - 清空輸入
  - 不呼叫 `/api/ai/theater-build`
- 保留原本回答模式、語音轉寫與送出回答行為。
- QA 新增：
  - composer mode tablist / icon-only / aria selected 檢查
  - 切換 comment mode 後 input aria-label / placeholder / summary 檢查
  - 送出 comment 後 provider route count 仍為 0
  - 返回 answer mode 檢查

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
- Refreshed screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-status-rail-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-workspace-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-add-material-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace/theater-build-add-material-popover-mobile.png`
- Browser proof covered desktop and mobile, no horizontal overflow, no passive `/api/ai/theater-build`, and no Route B session creation.

## DB / Prisma / Provider
- DB writes: none.
- Prisma changes: none.
- Provider calls: none.
- `AiUsageLog`: not touched because comment mode is local-only and no AI route was triggered.

## NANDA Alignment
- No AI module, manifest, registry state, adapter, or external discovery change.
- The local UI now distinguishes answer generation from advisor comment context without changing internal Theater capability registration or provider contracts.

## Remaining Blockers
- Local `pnpm` wrapper remains blocked by dependency build approval.
- Push remains skipped by prior user instruction.

## Next Recommended Slice
- Move from build workspace to theater Route B session UI and add/verify a similarly local `comment` interaction affordance there, but only if it can preserve existing Route B session QA anchors and no provider/session-write boundaries.
- If staying on `/theater/build`, consider reducing the visible user message styling for local notes so comment entries feel like annotations rather than full answer turns.
