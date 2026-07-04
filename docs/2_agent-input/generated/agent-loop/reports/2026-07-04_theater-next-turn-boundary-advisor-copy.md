# 2026-07-04 — Theater Next-Turn Boundary Advisor Copy

## Strategic review gate

- 主目標：延續 Route B 劇場模式「少卡片、以 icon / popover / tabs 收斂」的 UI 簡化，聚焦相鄰 AI 工作台的下一回合瀏覽器。
- 最近完成：stage header / game chat HUD / observe-comment settings 已把 provider boundary 從 raw boolean 改成顧問語彙並保留 data proof。
- 本輪不重複只寫文件：直接改 next-turn preview/provider/guard/source runtime proof popover，補自動化 assertion 與瀏覽器截圖。
- Acceptance item：延續 `PLN-015` / Route B session UI QA 的 card-free proof popover、no-provider、no-confirmed-CRM-write、no-fake-AiUsageLog acceptance。

## Completed

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - 下一回合 preview proof popover 不再顯示 `true/false`，改用 `不可產生`、`未嘗試`、`未寫入`、`不寫入`、`未回傳` 等顧問語彙。
  - 下一回合 provider proof popover 改為 `需要`、`不保留`、`不寫入` 等語彙，並新增 `data-route-b-next-turn-provider-proof`。
  - 下一回合 guard proof popover 改為顧問語彙，保留 `data-auto-write-blocked` 與 no-provider data markers。
  - 下一回合 source runtime proof popover 的原始 ID、來源參照、AI 原始酬載、關係圖/拜訪規劃/CRM 寫入也改成 advisor-facing labels。
  - 原始 boolean proof 全部保留在 `data-*`，畫面不再直接呈現 raw provider/persistence boolean。
- `scripts/theater-route-b-session-ui-qa.mjs`
  - 更新 preview/provider/guard assertions，改驗顧問語彙。
  - 新增 `rawBooleanTokenPattern`，確認 next-turn proof popover 可見文字不含 `true/false`。
  - 新增 source runtime proof popover coverage，確認 raw booleans 只存在於 data attributes。
- Browser QA refreshed next-turn proof screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-preview-proof-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-provider-proof-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-provider-proof-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-guard-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-guard-proof-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-sources-runtime-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-sources-runtime-mobile.png`

## Validation

- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs | tail -n 24`
- PASS `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Persisted session: `route_b_session_9c932d6bf6e14b67b5a12b992a7f26ea`
  - No fake AiUsageLog: `before=6 after=6`
  - Desktop/mobile next-turn proof popovers passed advisor-copy assertions.
- Expected environment blocker:
  - `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because pnpm blocks ignored build scripts for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
  - Fallback direct `tsc` and `lint-changed.mjs` passed.

## DB / Prisma

- No schema changes; Prisma validate/generate not required.
- Browser QA performed approved LCH demo/test non-destructive writes for Route B QA fixtures only.
- No provider-candidate endpoint call occurred in the provider tab QA; no fake `AiUsageLog` was created.

## NANDA alignment

- No AI route, manifest, provider adapter, or registry readiness state changed.
- This was a presenter-layer least-disclosure improvement: capability proof remains machine-verifiable through `data-*`, while visible UI avoids exposing raw provider/persistence booleans to advisors.
- Next slice: continue replacing raw boolean copy in adjacent advanced proof popovers outside next-turn, especially red-line and compliance proof rows that are already highlighted by full QA output.

## Next suggested entry

- Continue Route B advanced workbench cleanup by converting remaining visible `true/false` proof copy in red-line/compliance/source-browser popovers into advisor-facing labels, then extend QA with the same `no raw boolean visible text` assertion.

