# 2026-07-04 — Theater Red-Line And Compliance Advisor Copy

## Strategic review gate

- 主目標：延續 Route B 劇場模式「少卡片、用 icon / popover / tabs 收斂」的 UI 簡化，把進階紅線／合規 proof 從 debug boolean 改成顧問可讀語彙。
- 最近完成：provider proof、stage boundary、next-turn proof 已轉成 advisor-facing copy，並用 `data-*` 保留 raw proof。
- 本輪不是重複任務：這次聚焦紅線工作流、紅線規則、feedback red-line proof、合規候選與合規邊界 proof，不碰 next-turn。
- Acceptance item：Route B session UI QA 的 card-free proof popover、no-provider、no-confirmed-CRM-write、no-fake-AiUsageLog。

## Completed

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - 新增顧問語彙 helpers：法律建議、正式法遵處置、通知、自動阻擋。
  - 紅線工作流邊界：`false` 改為 `未嘗試`、`未寫入`、`不阻擋`、`不建立`。
  - 紅線規則 proof：原因代碼／佐證參照改為 `需要`，法律建議與 CRM 寫入改為 `不產生`、`不寫入`。
  - feedback red-line proof：固定 `false` 改為 `不產生`、`不建立`、`不寫入`、`不發送`。
  - 合規 overview / candidate / boundary proof：AI、正式處置、通知、CRM 寫入改為 advisor-facing labels。
  - 所有 touched proof 保留 raw values in `data-*`，供 QA 驗證。
- `scripts/theater-route-b-session-ui-qa.mjs`
  - 更新 red-line/compliance assertions，不再期待 visible `false`。
  - 新增 raw boolean data marker checks，並用 `rawBooleanTokenPattern` 確認 visible proof text 無 raw boolean。
- Browser QA refreshed related screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`:
  - compliance overview/candidate/boundary proof popovers
  - feedback red-line proof popovers
  - red-line boundary/rule proof popovers

## Validation

- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs | tail -n 24`
- PASS `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Persisted session: `route_b_session_995f63a7e30542ac8aa28556280f6a7e`
  - No fake AiUsageLog: `before=6 after=6`
  - Desktop/mobile red-line and compliance proof popovers passed advisor-copy assertions.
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

- Continue the same pattern for neighboring source / feedback boundary proof surfaces that still display raw boolean copy, especially relationship/family source grounding proof rows.
- Push skipped per user instruction.

