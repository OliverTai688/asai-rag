# 2026-07-05 Assistant Workbench Icon Tabs

## Strategic Review Gate

- 主目標：延續「劇場模式與相鄰 AI 工作台」的介面簡化，把工作台切換從多列卡片感清單收斂成 icon tabs + 單一焦點面板。
- 最近三輪：劇場 legacy feedback、劇場首頁模式/啟動、劇場首頁活動 popover 已把多個卡片區域改為 tabs、popover、row list 與單一入口。
- 本輪不是重複 polish：直接處理上一輪 handoff 指定的 global assistant workbench switch popover，屬於相鄰 AI 工作台入口，不再新增卡片或文件-only 變更。
- 完成後更接近的結果：助理面板頂部只用一個 icon trigger 開啟 AI 工作台切換器；popover 內只呈現一個 active workbench panel，訪談/劇場路由透過 icon tab 切換顯示。

## Scope

- 只改 `src/components/assistant/global-assistant.tsx` 的 `AssistantWorkbenchSwitchPopover` 與其 browser proof。
- 不改 assistant store、chat API、theater route、interview route、provider path、Prisma schema 或 AI scoring/turn contract。
- 使用 read-only subagent 掃描既有 QA anchors、mobile Escape guard、a11y tab semantics 與 route proof；採納保留 trigger/popover/card-free markers、改 surface contract、補 tablist/tabpanel proof 的建議。

## Changes

- `src/components/assistant/global-assistant.tsx`
  - 將 `three-entry-command-list` 改為 `icon-tabs-focused-panel`。
  - 新增 `assistantWorkbenchEntries` 常數與 `AssistantWorkbenchId` 型別，避免每次 render 重建 entry data。
  - Popover 內改為 `role="tablist"` 的三個 icon tab：`問誠問 AI`、`AI 了解客戶`、`AI 劇場演練`。
  - 支援 ArrowLeft / ArrowRight / ArrowUp / ArrowDown / Home / End 鍵盤切換 tab 並移動 focus。
  - 面板區只渲染目前 active workbench：assistant 顯示目前狀態；interview/theater 顯示單一 route CTA。
  - 移除 tab 內巢狀 Tooltip bubble，改用 `aria-label` + `title`，避免小 popover 內再疊浮層。
  - Active tab 改為底線式髮絲焦點，不使用大面積卡片反白。
- `scripts/assistant-workbench-entry-qa.mjs`
  - 更新 source guard 與 browser proof，期待 `icon-tabs-focused-panel`。
  - 驗證 card-free popover、opaque surface、無 nested card、`role="tablist"`、三個 labeled icon tab。
  - 驗證 default assistant panel 只有一個 visible workbench row，且沒有 fake disabled control。
  - 驗證鍵盤切到 interview/theater 後只顯示一個 route panel，且 href 仍是 `/interview` / `/theater`。
  - Escape proof 保留助理面板開啟；若第一下 Escape 先處理焦點浮層，第二下會收 workbench popover。

## Validation

- `node --check scripts/assistant-workbench-entry-qa.mjs`：pass
- `./node_modules/.bin/tsc --noEmit --pretty false`：pass
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：pass，2 changed files
- `git diff --check`：pass
- Browser QA:
  - Command: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry node scripts/assistant-workbench-entry-qa.mjs`
  - Result: pass
  - Covered desktop 1440x1000 and mobile 390x844.
  - Proof confirmed no `/api/ai/chat` call and no horizontal overflow.
- Required AGENTS commands attempted at final sweep:
  - `pnpm exec tsc --noEmit --pretty false`：blocked before execution by `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`
  - `pnpm lint:changed`：blocked before execution by the same pnpm dependency approval guard

## Evidence

- Refreshed screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/`.
- Spot-checked:
  - `assistant-workbench-switch-desktop.png`
  - `assistant-workbench-switch-mobile.png`

## DB / Prisma

- No Prisma schema or generated client changes.
- No DB writes were introduced by this loop.
- Browser proof stayed on dashboard/assistant shell interactions and explicitly confirmed no `/api/ai/chat` request.

## NANDA Alignment

- No AI module manifest, AgentFacts-style registry state, provider adapter, or external discovery endpoint changed.
- This loop only simplified the internal AI workbench navigation surface around existing assistant/interview/theater entry points.
- Registry readiness remains unchanged: internal UI shell only.

## Git / Handoff

- Push remains skipped by prior user instruction.
- Next recommended slice: inspect `/theater/build` package sheet and theater session adjacent controls for any remaining nested card/list clusters that can be converted to icon tabs, row-list sheets, or a single focused flow without touching AI/provider contracts.
