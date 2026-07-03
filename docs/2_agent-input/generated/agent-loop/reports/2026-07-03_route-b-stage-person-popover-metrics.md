# 2026-07-03 Route B Stage Person Popover Metrics

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，將 Route B 關係圖 person row 上的可見 count chrome 收進 info popover，讓舞台圖更像體驗結構而非多個資料卡。
- 最近三輪已完成 context provider guard rail 與 stage graph rails；本輪不重複外殼扁平化，而是降低剛完成的 person row / detail popover 資訊密度。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、群聊/私聊聊天室、comment mode、私聊 click、count attrs、no-provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `StageNode` visible row 移除 inline Known/Inference/Unknown 數字 rail，只保留人物 icon、姓名、角色與一個 info icon。
- Person row 新增 `data-route-b-stage-person-metrics-mode="popover"`，但仍保留 `data-route-b-fact-count`、`data-route-b-inference-count`、`data-route-b-unknown-count`、`data-route-b-state-patch-count`。
- Person detail popover 從 `dl/dt/dd` table-like rows 改成單一 compact metric rail：已知、推論、未知、狀態。
- Popover boundary copy 改為 zh-TW：不呼叫 provider、不寫 CRM 既成事實、僅切換私聊範圍。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 assertions：person row 必須是 popover metrics mode、row 不再出現 inline metric chrome、detail popover 無 definition-list table。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新 marker 與 proof labels。

## SubAgent
- Read-only subAgent `019f259e-9705-7a11-ae1b-6617e81d0ec5` 建議將可見 count trio 收進既有 info popover，保留 person target/count attrs 與私聊行為。
- 採納：本輪只改 `src/components/theater/route-b-stage-graph.tsx` 與兩支 QA proof；不碰 API/domain/lib、`RouteBRelationshipStageMap` wrapper、next-turn Provider tab、Prisma/generated、assistant/sidebar/FAB。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile relationship stage graph remains a card-free no-provider surface.
  - desktop/mobile person rows preserve private target and count attrs in popover mode.
  - desktop/mobile person rows hide inline metric chrome.
  - desktop/mobile person detail popover is card-free and avoids table-like definition lists.
  - stage-map click still opens private lane, selects `character_spouse`, and syncs state target.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-relationship-map-desktop.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-relationship-map-mobile.png`
- Refreshed by full browser proof: affected route-b session stage screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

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
- Continue with adjacent theater session chrome that still repeats visible metadata, such as the session header/action rail or stage instruction copy, while preserving group/private chat and comment mode proof.
