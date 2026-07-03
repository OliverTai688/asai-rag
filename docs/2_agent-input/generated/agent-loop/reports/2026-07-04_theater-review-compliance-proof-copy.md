# 2026-07-04 Theater Review / Compliance Proof Copy Loop

## Strategic review

- 主目標：延續劇場 Route B 與相鄰 AI 工作台的介面簡化，將 proof 細節收進 icon popover / row-list，不讓主畫面堆多個卡片區域或工程語。
- 最近脈絡：前輪已把 source boundary proof 文案顧問化，本輪往 review / compliance / red-line / next-turn runtime source proof 補齊同一條體驗線。
- 本輪不是文件整理：實作修改 `src/app/(dashboard)/theater/[sessionId]/page.tsx` 與 Route B browser QA assertion，並刷新相關截圖。
- Acceptance anchor：ACC-003 modern minimal page acceptance + Route B session UI proof script，聚焦「card-free、icon popover、proof hidden until requested、mobile no-overflow」。

## Implementation

- 紅線工作流 proof：`Workflow Boundary`、`Provider call`、`AiUsageLog`、`Formal finding` 等 proof labels 改為 zh-TW 顧問語意，保留 action id / enum / data attributes 作為 boundary proof。
- 已選紅線規則 proof：規則狀態、偵測方式、處置狀態、佐證參照、寫入 CRM 事實等欄位改成中文；row selector 仍只顯示索引與規則名稱，狀態保留在 data attributes。
- 五視角回顧 proof：回顧邊界、來源證明、紅線證明改成中文欄位；來源摘要從 `edges / fields` 改為 `條關係 / 項線索`。
- 合規候選 proof：候選總覽、候選證明、審閱邊界都改成中文欄位；raw `reviewStatus` 在 row / summary 顯示改成「需要審閱 / 需要佐證 / 待審閱」。
- 下一回合 runtime source proof：來源證明、會議訊號、關係候選、人物脈絡與邊界欄位改成中文；工程欄位如 `Raw draft edges`、`Source refs`、`Provider payload` 不再直接出現在 UI。
- 保持不變：沒有修改 Theater enum、API route、scoring JSON、AiUsageLog policy、Prisma schema 或 data contract。

## Validation

- `node --check scripts/theater-route-b-session-ui-qa.mjs`：通過。
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`：通過。
- `git diff --check`：通過。
- `pnpm exec tsc --noEmit --pretty false`：被既有 `ERR_PNPM_IGNORED_BUILDS` 擋住，未進入 tsc。
- `./node_modules/.bin/tsc --noEmit --pretty false`：通過。
- `pnpm lint:changed`：被既有 `ERR_PNPM_IGNORED_BUILDS` 擋住，未進入 lint。
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：通過，檢查 2 個變更檔。
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`：第一輪在 `mobile compliance boundary hides proof until popover opens` 抓到可見說明誤含 proof label，已修正；第二輪在後段 `GET /red-line-actions` DB 讀取卡住約 4.9 分鐘並因中斷出現 `Connection terminated unexpectedly`，因此不記為完整通過。
- Targeted browser proof：通過。用已 seed 的 Route B session 驗證 mobile 合規邊界：未展開狀態不含 `正式法遵處置 / 真實通知 / 寫入 CRM 事實` proof labels；展開 icon popover 後三個欄位皆存在且為 `false`。

## Browser evidence

- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-boundary-targeted-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-boundary-proof-targeted-mobile.png`
- Full QA 前半段亦刷新 review / compliance / red-line / next-turn runtime source 相關 desktop/mobile 截圖；因後段 DB 讀取卡住，本輪只將 targeted proof 當作最終 browser acceptance。

## DB / provider boundary

- 本輪沒有 schema / migration / provider route 改動。
- Browser QA 與 targeted proof 僅使用 demo/test Route B session 與既有 non-provider proof；未建立假 AiUsageLog，也未宣稱 provider 呼叫成功。
- DB 卡點來自完整 QA 後段 `red-line-actions` 讀取連線中止，已作為 residual risk 記錄。

## NANDA alignment

- 本輪提升 least-disclosure：可見 UI 不再暴露 raw proof field names，正式邊界欄位只在 icon popover 中按需查看。
- AgentFacts / registry 狀態未改，仍維持 internal-only；沒有新增對外 discovery 或 registry endpoint。
- 下一個可驗收切片：把剩餘 source browser negative-regex 覆蓋的工程詞做同樣文案收斂，並拆出較短的 targeted browser QA，降低完整 QA 被外部 DB 連線拖住的風險。

## Issue question

- 無新增人工決策問題。

## Git / push

- 本輪預計本地 commit；依 2026-06-20 使用者指示，push skipped。
