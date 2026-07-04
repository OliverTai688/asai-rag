# 2026-07-05 Theater Legacy Feedback Detail Menu

## Strategic Review Gate

- 主目標：延續劇場模式介面簡化，減少 completed feedback rail 上的多個卡片入口與同屏動作噪音。
- 最近三輪：composer writing line、completed feedback anchor、side rail score row proof 已把 legacy theater session 收斂成單一演練流。
- 本輪不是重複 polish：直接處理上一輪 handoff 指出的 score summary action noise，把兩個 feedback detail icon 合併為一個 popover menu。
- 完成後更接近的結果：完成後回饋區只留一個明確「回饋細節」入口，桌面與 mobile 都能在同一 menu 內讀到錯失契機與建議說法。

## Scope

- 只改 legacy theater completed feedback summary 的細節入口與對應 browser QA。
- 不改 `/api/ai/theater/score`、theater store、score JSON、Route B contracts、Prisma schema 或 DB。
- 使用 read-only subagent 檢查 accessibility、keyboard focus、mobile layout、兩組 feedback preservation 與 QA coverage；採納 `aria-labelledby` 與 Escape 後 focus return proof。

## Changes

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - `LegacyFeedbackSummary` 的 feedback actions 標記為 `single-popover` surface。
  - 兩個 `FeedbackDetails` icon popover 合併為一個 `FeedbackDetailsMenu`。
  - Trigger 採單一 40px icon button、tooltip、`aria-label="查看回饋細節"` 與 focus ring。
  - Popover 使用 card-free row-list surface，並用 `aria-labelledby="legacy-feedback-detail-menu-title"` 指向可見標題。
  - Menu 內保留兩段 scored feedback group：錯失契機、建議說法。
- `scripts/theater-legacy-side-rail-qa.mjs`
  - 驗證 scored side rail 只剩一個 feedback detail menu trigger，且舊的 per-group triggers 不存在。
  - 驗證 menu popover 仍是 opaque、card-free、無 shadow、無 nested card chrome。
  - 驗證同一 menu 內保留兩組 feedback、四筆 fixture items 與 row-list marker。
  - 驗證按 Escape 關閉後 focus 回到 trigger。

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
  - Notable proof: desktop/mobile side rail consolidates scored feedback into one detail menu; menu is card-free and opaque; both scored feedback groups remain visible; Escape returns focus to trigger.

## Evidence

- Refreshed screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/`.
- New spot-checked screenshots:
  - `legacy-feedback-detail-menu-desktop.png`
  - `legacy-feedback-detail-menu-mobile.png`

## DB / Prisma

- No DB operations.
- No Prisma schema or generated client changes.

## NANDA Alignment

- No AI module, route, provider adapter, AgentFacts-style manifest, registry readiness state, or external discovery surface changed.
- This loop intentionally left theater provider/scoring contracts untouched and only simplified the UI shell around existing scored output.

## Git / Handoff

- Push remains skipped by prior user instruction.
- Next recommended slice: inspect the adjacent Route B / AI workbench theater entry points for any remaining multi-card surfaces that can become icon popovers, sheets, or tabs without changing theater contracts.
