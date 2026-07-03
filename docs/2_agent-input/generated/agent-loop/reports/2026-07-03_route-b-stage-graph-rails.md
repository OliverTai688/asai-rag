# 2026-07-03 Route B Stage Graph Rails

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，將 Route B 關係圖從多個 rounded card 節點改成一個 flat stage band + compact person rows/pins。
- 最近三輪已完成 next-turn provider command rail、context provider guard rail 與多個 advanced sheet browser rails；本輪不重複 provider/next-turn，而是處理 Hume 上輪指出的 `RouteBStageGraph` 剩餘卡片化節點。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、聊天室、comment mode、私聊切換、count attrs、no-provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `StageNode` 從 `rounded-lg border bg-paper p-3` card button 改成 flat person row：主要私聊 action 是 icon+text button，人物資料進入 icon popover。
- Desktop relationship map 外殼從 rounded canvas 改為 `border-y` stage band；mobile stack 改成 `border-y bg-background` flat row band。
- 新增 card-free markers：`data-route-b-stage-graph-card-free`、`data-route-b-stage-map-card-free`、`data-route-b-stage-person-card-free`、`data-route-b-stage-person-detail-popover`。
- 保留 `data-route-b-stage-person`、`data-route-b-private-chat-target`、fact/inference/unknown/state patch count attrs，以及 no-provider/no-CRM-write graph proof markers。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 relationship stage map helper，驗證 visible map、person attrs、popover、no card-like shells、no overflow，並新增 relationship map desktop/mobile 截圖。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新 markers 與 QA proof labels。

## SubAgent
- Read-only subAgent `019f2595-86a7-7130-98bf-6b4d9fba66a0` 檢查 `route-b-stage-graph.tsx` 與 session UI QA，建議保留 `onSelect` / private chat aria-label / count attrs / no-provider markers，並新增 graph/map/person card-free markers。
- 採納：本輪只改 `src/components/theater/route-b-stage-graph.tsx` 與兩支 QA proof；不碰 `RouteBRelationshipStageMap` page wrapper、Route B next-turn provider tab、API、domain、Prisma schema 或 assistant/sidebar/FAB。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile relationship stage graph declares card-free no-provider surface.
  - desktop/mobile visible map is a `border-y bg-background` flat band.
  - desktop/mobile person rows preserve private target and count attrs.
  - desktop/mobile graph avoids rounded card shells, `bg-paper`, `bg-card`, shadows, and `data-slot=card`.
  - desktop/mobile person detail popover is card-free.
  - stage-map click still opens private lane, selects `character_spouse`, and syncs state target.
  - no fake `AiUsageLog`: before=6, after=6.
- FIXED DURING QA: first browser run caught mobile `mobile-stack` missing `border-y bg-background`; added the rail shell and reran browser QA to pass.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-relationship-map-desktop.png`
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-relationship-map-mobile.png`
- Refreshed by full browser proof: route-b session stage screenshot bundle under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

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
- Continue simplifying adjacent AI workbench surfaces that still show duplicated row/card chrome. A safe next slice is the Route B stage graph detail popover copy density or the theater session header/action rail, as long as the work keeps private/group chat and comment mode proof unchanged.
