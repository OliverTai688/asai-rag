# 2026-07-03 Route B Next-Turn Provider Command Rail

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式簡化，避免多卡片區域，讓下一回合 provider candidate controls 從文字 CTA / proof paragraphs 收斂成 icon command rail + proof popover。
- 最近幾輪已完成 stage lane、red-line browser、next-turn source rails；本輪不重複來源證據或紅線區，而是處理 `RouteBNextTurnPreviewPanel` Provider tab 的剩餘大按鈕區。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、聊天室、comment mode、next-turn no-provider draft、provider candidate append gate、no fake `AiUsageLog`，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `RouteBNextTurnPreviewPanel` Provider tab 從兩顆大型文字按鈕與外露 proof paragraphs 改成 `border-y` command rail。
- Generate / append 兩個動作改為 icon buttons + tooltip，新增 `data-route-b-next-turn-provider-action="generate|append"`。
- Provider proof detail 移到 card-free popover，新增 `data-route-b-next-turn-provider-proof-popover` 與 least-disclosure proof rows。
- Provider tab 新增狀態 markers：`data-route-b-next-turn-provider-status`、`data-route-b-next-turn-provider-append-ready`。
- 候選尚未產生時只顯示一條 dashed flow row，不再露出「產生角色候選 / 確認並寫入回合」大型 CTA 文案。
- QA 擴充：
  - `theater-route-b-session-ui-qa.mjs` 會先點 no-provider `/next-turn` refresh，再驗 Provider tab command rail、proof popover、no provider-candidate request、desktop/mobile screenshots。
  - `theater-route-b-next-turn-ui-contract-qa.mjs` 靜態檢查 provider command rail markers 與移除舊 two-button grid。
  - `theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新 markers。

## SubAgent
- Read-only subAgent `019f257c-670f-7d70-a23a-ff337418e820` 建議本輪聚焦 Route B next-turn provider command rail。
- 採納：只改 `RouteBNextTurnPreviewPanel` UI 與 QA proof；不碰 `generateNextTurnProviderCandidate`、`handleConfirmNextTurnAppend`、provider-candidate API、append-candidate API、`isSafeRouteBProviderCandidate`、AI route、Prisma schema、Theater enum 或 scoring contract。SubAgent 已關閉。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile next-turn Provider view declares card-free surface.
  - desktop/mobile provider command rail is flat and uses icon actions.
  - desktop/mobile provider proof popover exposes `AiUsageLog=false`, `requiresAdvisorConfirmation=true`, `storesRawProviderPayload=false`, `writesConfirmedCrmFact=false`.
  - desktop/mobile QA did not call `/next-turn/provider-candidate`.
  - desktop/mobile next-turn browser has no horizontal overflow.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-provider-proof-desktop.png`
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-next-turn-provider-proof-mobile.png`
- Updated by browser proof: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-rows-mobile.png`

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions and seeds group/private comment turns through existing QA setup only.
- QA calls `/next-turn` no-provider draft endpoint, but explicitly proves `/next-turn/provider-candidate` is not called.
- No provider calls and no fake `AiUsageLog`; proof confirms `AiUsageLog` count unchanged.
- No append-candidate call, no confirmed CRM fact write, no raw provider payload rendering added.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, external discovery, or cross-org agent access changed.
- This is UI-only internal Route B session simplification; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the only recurring local tool blocker.

## Next Recommended Entry
- Continue with the adjacent AI workbench shell or Route B compliance candidate intake only if a saved review fixture is available; otherwise prefer another UI-only proof slice with stable seeded data.
