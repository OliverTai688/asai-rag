# 2026-07-05 Theater Home Activity Popover

## Strategic Review Gate

- 主目標：延續劇場模式與相鄰 AI 工作台的低噪音操作介面，把頁首多個 utility popover 收斂成單一活動入口。
- 最近三輪：legacy feedback anchor、feedback detail menu、theater home mode/launch surfaces 已逐步把多卡片區域改為 tabs、popover、row list 與 strip。
- 本輪不是重複 polish：直接處理 `/theater` 頁首「審閱佇列 / 最近演練」兩個相鄰 popover，改成一個 icon trigger + popover 內 icon tabs。
- 完成後更接近的結果：劇場首頁第一屏只保留一個活動入口；待審閱數與最近劇場都在同一個 card-free popover 中切換。

## Scope

- 只改 `/theater` header utility controls 與既有 theater home browser QA。
- 不改 theater store、Route B session API、compliance queue API、score/scoring contract、Prisma schema 或 provider path。
- 使用 read-only subagent 檢查 accessibility、state、navigation contract、mobile overflow 與 QA 更新；採納 tab semantics、keyboard switching、count visibility、Escape focus return 與 history link proof。

## Changes

- `src/app/(dashboard)/theater/page.tsx`
  - 將 `ReviewQueuePopover` + `HistoryPopover` 合併為 `TheaterActivityPopover`。
  - Header utility rail 現在只保留一個 `data-theater-utility-trigger="activity"` icon trigger。
  - Popover 內新增 `role="tablist"` icon tabs：`審閱佇列`、`最近演練`。
  - 支援 ArrowLeft / ArrowRight / Home / End 切換 tab 並移動 focus；Enter / Space 維持原生 button activation。
  - Review tab 保留 Route B compliance counts、安全邊界 copy、候選 row list 與 `onOpenSession` button navigation。
  - History tab 會讀取目前 Route B 可進入劇場列，並保留 legacy theater row links 作為 fallback/完整歷史。
  - 移除 header badge 負位移，避免 mobile header action 產生 internal overflow。
- `scripts/theater-home-mode-tabs-ui-qa.mjs`
  - 更新 header proof：期待單一 activity trigger，不再期待 review/history 兩個 trigger。
  - 驗證 activity popover 是 card-free tabbed surface。
  - 驗證 tab roles、`aria-controls`、default review state、ArrowRight/ArrowLeft、Space/Enter、Escape focus return。
  - 驗證 review panel counts/safety copy/no rounded rows/no overflow。
  - 驗證 history panel Route B row list/no rounded rows/no overflow。

## Validation

- `node --check scripts/theater-home-mode-tabs-ui-qa.mjs`：pass
- `./node_modules/.bin/tsc --noEmit --pretty false`：pass
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：pass，2 changed files
- `git diff --check`：pass
- Browser QA:
  - Command: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs node scripts/theater-home-mode-tabs-ui-qa.mjs`
  - First run caught two real issues: mobile header overflow from the negative badge offset, and history tab missing Route B row links.
  - After fixes: pass, `QA_STATUS=0`.
- Required AGENTS commands attempted at final sweep:
  - `pnpm exec tsc --noEmit --pretty false`：blocked before execution by `[ERR_PNPM_IGNORED_BUILDS]`
  - `pnpm lint:changed`：blocked before execution by the same pnpm dependency approval guard

## Evidence

- Refreshed screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs/`.
- New spot-checked screenshots:
  - `theater-home-activity-popover-desktop.png`
  - `theater-home-activity-popover-mobile.png`

## DB / Prisma

- No Prisma schema or generated client changes.
- Browser QA created disposable demo Route B sessions through `/api/theater/route-b/sessions`, same as the existing theater home QA.
- Provider path remained disabled/no-provider in the QA flow; no fake `AiUsageLog`.

## NANDA Alignment

- No AI module, provider adapter, AgentFacts-style manifest, registry readiness state, or external discovery surface changed.
- This loop only simplified the theater home control shell around existing Route B activity data.

## Git / Handoff

- Push remains skipped by prior user instruction.
- Next recommended slice: inspect the global assistant workbench switch popover and `/theater/build` package sheet for any remaining two-level card/list surfaces that can be flattened into icon tabs or row-list sheets without touching AI/provider contracts.
