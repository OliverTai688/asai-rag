# 2026-07-04 — Theater Provider Proof Advisor Copy Loop

## Strategic Review Gate
- 主目標：延續劇場模式與相鄰 AI 工作台的介面簡化，把 raw/debug-like provider proof 收進 icon popover / data markers，讓顧問看到的是可讀的工作語言。
- 最近三輪已完成：composer/private cue copy、relationship/comment/next-turn copy、review/compliance proof copy。
- 本輪不是重複任務：這次聚焦尚未收斂的 Route B provider proof surfaces，特別是 stage AI 回覆邊界與進階脈絡中的 AI 回覆邊界。
- 對應 acceptance：Modern Minimal / Route B session UI proof 要維持 card-free、popover-based、no fake provider/AiUsageLog、raw boundary values 只留在可驗證 data markers。

## Scope
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - 新增 provider proof presenter helper，將 `true/false` 與 `DIRECTOR/CHARACTER/FEEDBACK` 轉成顧問語言。
  - 主舞台 AI 回覆邊界 popover 改顯示 `未嘗試`、`未寫入`、`只限顧問`、`已隔離`、`不保留`；raw boolean 留在 data attributes。
  - 進階脈絡 AI 回覆邊界 popover 將 `需回覆紀錄角色` 改成 `需紀錄的 AI 動作`，顯示 `導演選角、角色台詞、五視角回顧`；raw enum list 留在 `data-route-b-advanced-provider-usage-log-required-for`。
  - 私聊角色提示補上安全 fallback copy；合規候選摘要補強「不代表正式案件處理」與「需要佐證」語句。
- `scripts/theater-route-b-session-ui-qa.mjs`
  - 更新 provider proof 斷言，確認顧問可見文案不含 raw boolean/enum，且 raw 值仍在 hidden data markers。
  - 收斂 popover / candidate QA 的 locator 範圍與等待條件，避免讀到預掛 DOM 或切換前的舊 detail。
  - 將 QA page default timeout 提到 60s，避免 full-page screenshot 在重頁面上偶發 timeout。
- Screenshots refreshed by full Route B session UI QA under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## Validation
- `pnpm exec tsc --noEmit --pretty false`：未通過，仍卡既有 `[ERR_PNPM_IGNORED_BUILDS]` (`@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`)。
- `pnpm lint:changed`：未通過，同上，pnpm install deps-status check 被 ignored builds 擋住。
- `./node_modules/.bin/tsc --noEmit --pretty false`：PASS。
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：PASS，linted 2 changed files。
- `node --check scripts/theater-route-b-session-ui-qa.mjs`：PASS。
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs | tail -n 24`：PASS。
- `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`：PASS (`exit=0`)，desktop/mobile full Route B session proof；final usage check `before=6 after=6` confirms no fake `AiUsageLog`.

## DB / Prisma
- No schema change; Prisma validate/generate not required.
- Full UI QA used authorized demo/test writes: Route B sessions, transcript turns, red-line action state, feedback review, compliance intake candidates. No provider candidate call was required for this loop, and no confirmed CRM fact or fake `AiUsageLog` was written.

## NANDA Alignment
- No AI route, manifest, registry status, provider adapter, or external registration changed.
- Presenter layer now better separates least-disclosure advisor copy from raw verification values: raw provider booleans/enums remain available only as internal data markers for QA.
- Registry readiness remains `internal-only` for this theater capability.

## Remaining Notes
- Some neighboring proof popovers still intentionally show raw boolean fields in deeper compliance/red-line boundaries; next UI polish loop can continue converting those to advisor-facing copy while preserving raw data attributes.
- Push skipped per user instruction; local commit required.
