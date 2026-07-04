# 2026-07-05 Theater Legacy Composer Command Row

## Strategic Review Gate

- 主目標：延續劇場模式與 AI 工作台介面的簡化方向，將 legacy theater session 逐步從多卡片/多容器改成單一工作流 surface。
- 最近輪次：已完成 legacy header popover、side rail、transcript row list、empty opening cue 的卡片移除與 QA guard。
- 本輪不是重複文件整理：直接做 L2 UI implementation/proof slice，把 composer 的 outer form + inner bordered dock 收斂成單一 command shell。
- 對 release evidence 的推進：更新 Playwright QA，讓 desktop/mobile 驗收明確防止 composer/completion strip 回到 nested card 或雙層 bordered dock。

## Scope

- 只改 legacy theater session composer 與對應 QA。
- 不改 Theater enum、store、AI route、scoring JSON、Prisma schema 或資料模型。
- 使用 subagent 做 read-only review；主線完成實作與驗收。

## Changes

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Composer form 改為唯一 `command-shell`，由外層 form 承擔 `border-y` hairline。
  - Active composer dock 改為無邊框/無背景的 `command-row`，只保留輸入與送出 icon。
  - Completed state 改為 `completion-cue`，沿用同一 composer shell，不再自帶 nested `border-y` strip。
- `scripts/theater-legacy-side-rail-qa.mjs`
  - QA 改為驗證 form 是唯一 command shell。
  - 驗證 dock 不含 `border-y`、`bg-paper`、`rounded-lg`，且無水平 overflow。
  - 驗證 completed strip 不含 nested border/background/card styling。
  - 新增 source guard，避免 legacy composer 重新依賴 nested card/chrome 或 Route B/scoring surface。

## Validation

- `node --check scripts/theater-legacy-side-rail-qa.mjs`：pass
- `./node_modules/.bin/tsc --noEmit --pretty false`：pass
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：pass，2 changed files
- `git diff --check`：pass
- Browser QA：
  - Command: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail node scripts/theater-legacy-side-rail-qa.mjs`
  - Result: pass, `QA_STATUS=0`
  - Covered desktop and mobile pending, typing, submitted, completed, score, popover, feedback-detail states.
- Screenshot spot check:
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-side-rail-pending-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/legacy-side-rail-pending-mobile.png`

## Known Environment Blocker

- Required AGENTS commands were attempted but blocked before execution by local pnpm dependency approval:
  - `pnpm exec tsc --noEmit --pretty false`
  - `pnpm lint:changed`
- Error: `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- Safe fallback commands above passed and were used as proof.

## DB / Prisma

- No DB operations.
- No Prisma schema or generated client changes.

## NANDA Alignment

- No AI module, AI route, agent manifest, provider adapter, or registry-readiness surface changed in this loop.
- Existing `/api/ai/theater` and `/api/ai/theater/score` contracts were intentionally untouched.

## Git / Handoff

- Push remains skipped by prior user instruction.
- Next recommended slice: further reduce the composer text input visual weight if desired, for example making the input read as a bare writing line inside the command shell while preserving mobile tap target and accessibility.
