# 2026-07-04 — Theater Source And Feedback Advisor Copy

## Strategic review gate

- 主目標：延續 Route B 劇場模式「少卡片、用 icon / popover / tabs 收斂」的 UI 簡化，把相鄰 source / feedback proof 從 raw boolean 改成顧問可讀語彙。
- 最近完成：provider proof、stage boundary、next-turn proof、red-line / compliance proof 已轉成 advisor-facing copy，並用 `data-*` 保留 raw proof。
- 本輪不是重複任務：這次聚焦 source browser 的 meeting / family / relationship grounding proof，以及 feedback overview 的 boundary / source proof，不再改紅線與合規主流程。
- Acceptance item：Route B session UI QA 的 card-free source/feedback popover、no raw visible boolean、no-provider、no-confirmed-CRM-write、no-fake-AiUsageLog。

## Completed

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - 新增顧問語彙 helpers：拜訪範圍、關係圖範圍、瀏覽器 ID 邊界、操作嘗試、總分呈現。
  - 會議訊號來源邊界：`true/false` 改為 `限本次拜訪`、`不採用瀏覽器 ID`、`未嘗試`、`不寫入`。
  - 人物脈絡來源邊界：關係圖範圍、瀏覽器 ID、原始中繼資料、來源參照、資料庫/CRM 寫入改成顧問語彙。
  - 關係線索來源邊界：草稿回傳、正式格式核可、資料庫與關係圖寫入改成顧問語彙。
  - feedback overview 邊界 rail / popover：改為 `AI 呼叫 未嘗試 / CRM 寫入 不寫入`，總分改為 `總分呈現`。
  - feedback source proof：關係候選與人物資料回顧邊界不再顯示 raw boolean。
  - 所有 touched proof 保留 raw values in `data-*`，供 QA 驗證。
- `scripts/theater-route-b-session-ui-qa.mjs`
  - 新增 source / feedback proof assertions：visible text 不含 raw `true/false`，raw values 只存在 `data-*`。
  - 更新 meeting / family / relationship grounding、feedback boundary、feedback source popover 的顧問文案期待值。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - 同步前幾輪與本輪改名後的 QA marker，讓 reconcile script 重新成為可跑的 acceptance 閘門。
- Browser QA refreshed Route B proof screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## Validation

- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Persisted session: `route_b_session_0b2cc40c2e004a99beb4e2fc32850283`
  - No fake AiUsageLog: `before=6 after=6`
  - Desktop/mobile source and feedback proof popovers passed advisor-copy and raw-data-attribute assertions.
- Expected environment blocker:
  - `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because pnpm blocks ignored build scripts for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
  - Direct `tsc` and `lint-changed.mjs` fallback passed.

## DB / Prisma

- No schema changes; Prisma validate/generate not required.
- Browser QA used approved demo/test Route B writes only.
- No fake `AiUsageLog`, no provider-candidate call requirement, no confirmed CRM fact write.

## NANDA alignment

- No AI route, manifest, adapter, registry readiness state, or external registry behavior changed.
- This is a least-disclosure presenter-layer improvement: visible proof avoids raw booleans while internal data markers preserve verifiable capability boundaries.
- Theater capability remains `internal-only`.

## Next suggested entry

- Continue scanning lower-frequency Route B proof surfaces outside the main source/feedback path, especially any remaining proof rows that expose raw technical words or debug-oriented labels.
- Push skipped per user instruction.
