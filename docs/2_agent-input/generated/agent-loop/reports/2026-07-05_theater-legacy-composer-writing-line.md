# 2026-07-05 Theater Legacy Composer Writing Line

## Strategic Review Gate

- 主目標：延續劇場模式與 AI 工作台介面的簡化，避免同屏出現多層卡片或框線區域。
- 最近三輪：legacy transcript row list、empty opening cue、composer command row 已完成，劇場 legacy session 正逐步收斂為單一工作流 surface。
- 本輪不是文件整理：直接處理上一輪留下的 composer input 視覺重量，將暗色方塊輸入改成透明 writing-line。
- 完成後更接近的 product result：劇場模式對話介面更像沉浸式練習工作台，輸入、送出 icon、回饋欄位維持同一體驗結構而非多卡片堆疊。

## Scope

- 只改 legacy theater session composer input 與對應 QA。
- 不改 Theater enum、store、API route、scoring JSON、Route B provider contract、Prisma schema 或 DB。
- 使用 read-only subagent 檢查此 UI slice 的可及性、mobile、Enter submit 與 dark-mode 風險。

## Changes

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Legacy composer input 從 shared `Textarea` primitive 改成受控 native `textarea`，避免 primitive 的 `dark:bg-input/30` 讓輸入區變成暗色方塊。
  - 新增 `data-theater-legacy-composer-input-surface="writing-line"`。
  - 保留原本 `value`、`onChange`、`onKeyDown`、placeholder、`aria-describedby`、`aria-label`、disabled 狀態與送出邏輯。
  - Resting state 使用可見 `border-hairline` bottom line；focus state 使用 `focus-visible:border-ring` 與 `focus-visible:ring-2 focus-visible:ring-ring/20`，採納 subagent 對 focus 太弱與底線不可見的提醒。
- `scripts/theater-legacy-side-rail-qa.mjs`
  - 驗證 composer input 是 transparent writing-line，而非 boxed primitive。
  - 讀取 computed style，要求背景透明、bottom border 實際為 `1px`、bottom border color 非透明、上/左/右框線為 `0px`。
  - Source guard 擋住 `<Textarea>`、`dark:bg-input`、`border-transparent`、`focus-visible:ring-0` 回流。

## Validation

- `node --check scripts/theater-legacy-side-rail-qa.mjs`：pass
- `./node_modules/.bin/tsc --noEmit --pretty false`：pass
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：pass，2 changed files
- `git diff --check`：pass
- Required AGENTS commands attempted:
  - `pnpm exec tsc --noEmit --pretty false`：blocked before execution by `[ERR_PNPM_IGNORED_BUILDS]`
  - `pnpm lint:changed`：blocked before execution by the same pnpm dependency approval guard
- Browser QA:
  - Command: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail node scripts/theater-legacy-side-rail-qa.mjs`
  - Result: pass, `QA_STATUS=0`
  - Notable proof: desktop/mobile composer input background `rgba(0, 0, 0, 0)`, bottom border `1px`, no horizontal overflow, submit/typing/completed/score flows still pass.

## Evidence

- Refreshed screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/`.
- Spot checked:
  - `legacy-side-rail-pending-desktop.png`
  - `legacy-side-rail-pending-mobile.png`

## DB / Prisma

- No DB operations.
- No Prisma schema or generated client changes.

## NANDA Alignment

- No AI module, route, manifest, provider adapter, registry readiness state, or external discovery surface changed.
- This UI-only loop intentionally left `/api/ai/theater` and `/api/ai/theater/score` untouched.

## Git / Handoff

- Push remains skipped by prior user instruction.
- Next recommended slice: evaluate whether the completed-state cue and score feedback side rail can be merged more tightly on mobile after completion, without touching scoring contracts.
