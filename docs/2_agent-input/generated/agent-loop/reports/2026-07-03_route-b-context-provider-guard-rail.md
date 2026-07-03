# 2026-07-03 Route B Context Provider Guard Rail

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，避免多卡片區域，將 advanced sheet 的舞台脈絡 provider guard 從小卡片 proof 區收斂成 flat rail + icon popover。
- 最近幾輪已完成 next-turn provider command rail、control rails、source rails；本輪不重複 next-turn Provider tab，而是處理相鄰 `舞台脈絡` context browser 裡的剩餘 provider proof card shell。
- Acceptance anchor：`/theater/[sessionId]` advanced sheet 仍需保留關係圖、聊天室、comment mode、source/review/risk/context tabs、no-provider / no fake `AiUsageLog` / no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `RouteBProviderGuardStrip` 從 `bg-paper/40` bordered mini-card 改成 `border-y` flat rail，新增 `data-route-b-advanced-provider-strip-card-free="true"`。
- Owner/scoped/raw-provider/usage-log proof 從外露 grid/badge cluster 移進 icon-only popover，新增 `data-route-b-advanced-provider-actions="icon-rail"` 與 `data-route-b-advanced-provider-proof-popover="true"`。
- Provider guard 狀態改用單一 `RouteBInlineMetricRail` 呈現 `callsEnabled`、`callAttempted`、`usageLogWritten`、`rawProvider`，移除 nested card / pill proof fragments。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile context provider guard checks：flat rail marker、one icon rail、one inline metric rail、popover least-disclosure proof、no card-like shells、provider proof screenshots。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新增 provider guard card-free source markers。

## SubAgent
- Read-only subAgent `019f258c-a455-7c91-bffe-54730e6d06f3` 回報建議下一個安全切片是 `Route B relationship stage map node flattening`，目標是 `src/components/theater/route-b-stage-graph.tsx` 的 `StageNode` 與 desktop/mobile map shell。
- 本輪收到建議時 provider guard slice 已進入驗收，因此沒有混改 stage graph；已將 stage map node flattening 保留為下一輪最建議入口。SubAgent 已關閉。

## Validation
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile context browser shell is a card-free band.
  - desktop/mobile context provider guard strip is a flat rail.
  - desktop/mobile provider proof is opened from one icon rail and renders as card-free popover.
  - desktop/mobile proof keeps least-disclosure boundary: owner read true, scoped turn columns true, raw provider payload false, usage log required listed.
  - desktop/mobile context browser has no horizontal overflow.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-provider-proof-desktop.png`
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-provider-proof-mobile.png`
- Updated by browser proof: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-desktop.png`

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions and seeds group/private comment turns through existing QA setup only.
- No provider calls and no fake `AiUsageLog`; proof confirms `AiUsageLog` count unchanged.
- No confirmed CRM fact write, no raw provider payload rendering, and no external registry/discovery changes.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, external discovery, or cross-org agent access changed.
- This is UI-only internal Route B session simplification; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the only recurring local tool blocker.

## Next Recommended Entry
- Follow Hume's subAgent recommendation: flatten Route B relationship stage map nodes in `src/components/theater/route-b-stage-graph.tsx` into a card-free stage band with compact person pins/rows, while preserving `onPrivateFocus`, private chat target markers, count attributes, and no-provider/no-CRM-write proofs.
