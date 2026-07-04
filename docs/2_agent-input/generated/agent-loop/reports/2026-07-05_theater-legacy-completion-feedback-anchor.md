# 2026-07-05 Theater Legacy Completion Feedback Anchor

## Strategic Review Gate

- 主目標：延續劇場模式與 AI 工作台介面簡化，避免完成後再出現長說明或第二個卡片區域。
- 最近三輪：empty opening cue、composer command row、composer writing-line 已完成，legacy theater session 已從多卡片逐步收斂成單一演練流。
- 本輪不是重複 polish：直接處理 completed state 與 feedback rail 的關係，讓完成 cue 成為流程錨點，而不是一段新的說明區。
- 完成後更接近的結果：mobile 完成後可從 compact cue 直接跳到評分 rail，桌面則保持回饋欄位為主，未改動 scoring contract。

## Scope

- 只改 legacy theater completed-session cue、feedback rail anchor target 與 QA。
- 不改 `/api/ai/theater/score`、theater store、score payload、Route B contracts、Prisma schema 或 DB。
- 使用 read-only subagent 檢查 accessibility、mobile layout、anchor behavior、desktop layout 與 QA coverage；採納 focus transfer、tap target、tooltip、click proof 建議。

## Changes

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - Completed composer cue 改為 compact `feedback-anchor` mode：
    - 左側短狀態：`演練完成` / `評分摘要已在回饋區更新`
    - 右側 icon-first anchor：`查看評分摘要`
  - Anchor 具備 40px mobile tap target、tooltip、aria-label 與 focus ring。
  - Anchor click 會 scroll 到 `#legacy-theater-feedback`，將 focus 移到 feedback rail，並更新 URL hash。
  - Feedback rail 新增 `id="legacy-theater-feedback"`、`tabIndex={-1}`、`aria-label`、`scroll-mt-6` 與 focus ring。
- `scripts/theater-legacy-side-rail-qa.mjs`
  - 驗證 completed cue 不再包含長說明或「回到劇場啟動下一場演練」。
  - 驗證 anchor href、aria-label、mobile tap target class 與 feedback rail target id。
  - 實際 click anchor，驗證 URL hash 為 `#legacy-theater-feedback`、active element 是 feedback rail、target visible。
  - Source guard 防止 tooltip、focus-transfer handler、focusable rail、anchor target 被移除。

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
  - Notable proof: desktop/mobile completed cue uses compact copy, anchor click scrolls and moves focus to feedback rail, score rows and feedback popovers still pass.

## Evidence

- Refreshed screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/`.
- Spot checked:
  - `legacy-side-rail-scored-desktop.png`
  - `legacy-side-rail-scored-mobile.png`

## DB / Prisma

- No DB operations.
- No Prisma schema or generated client changes.

## NANDA Alignment

- No AI module, route, manifest, provider adapter, registry readiness state, or external discovery surface changed.
- This loop intentionally left theater provider/scoring contracts untouched.

## Git / Handoff

- Push remains skipped by prior user instruction.
- Next recommended slice: inspect whether legacy score summary action buttons should become a single popover/menu on mobile, while keeping the two scored detail popovers available.
