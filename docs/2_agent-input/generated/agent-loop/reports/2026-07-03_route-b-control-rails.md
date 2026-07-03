# 2026-07-03 Route B Control Rails

## Strategic Review Gate
- 主目標：延續使用者「不要多個卡片區域，改用 icon、popover、sheet、tabs 或體驗流程」的方向，聚焦 `/theater/[sessionId]` 的劇場 runtime，而不是重複文件整理。
- 最近三輪已處理 legacy header/composer/sidebar 與 next-turn/source rails；本輪避開已完成的 source/review/context browser，改收斂仍有明顯 button-card / rule-card chrome 的 stage lane header 與 red-line browser。
- Acceptance anchor：Route B session 必須保留關係圖、聊天室、comment mode、no-provider / no fake `AiUsageLog` / no confirmed CRM write 邊界，並以 desktop/mobile browser QA 證明無水平 overflow。

## Completed Slice
- `RouteBSessionStage` 的 stage lane header 改成 flat control rail，新增 `data-route-b-stage-lane-header-rail` 與 card-free marker。
- 群聊／私聊 lane switcher 從 pill container 改成 `border-y` icon rail，新增 `data-route-b-stage-lane-tabs-card-free` 與 `data-route-b-stage-lane-tabs-surface="icon-rail"`。
- `RouteBSevereRedLineWarningPanel` root 宣告 card-free surface；讀取／保存從兩顆大型文字按鈕收成 header icon toolbar，保留 tooltip、aria-label、loading state。
- red-line rule browser 從多張 wide rule tabs 改成 compact number tabs + tooltip；畫面一次只展開 selected rule detail，新增 `data-route-b-red-line-selected-rule` marker。
- error / empty fallback 從 rounded paper card 改成 `border-y` flow row，避免在同一 sheet 中再堆卡片。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 stage lane rail、red-line toolbar、rule tabs、selected detail 的 card-free assertions。

## SubAgent
- Read-only subAgent `019f2571-b96b-75e1-a211-84b78ddbe406` 建議本輪聚焦 `RouteBSevereRedLineWarningPanel` 的 read/save controls、red-line rule tabs 與 selected rule detail。
- 採納：本輪只改 session UI 與 QA proof；不碰 theater store、Route B API、AI route、scoring JSON、Prisma schema 或 provider append contract。SubAgent 已關閉。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile stage lane header is a flat control rail.
  - desktop/mobile stage lane switcher is an icon rail, not a pill card.
  - desktop/mobile red-line browser declares card-free surface.
  - desktop/mobile red-line read/save controls collapse into icon rail.
  - desktop/mobile red-line rule tabs are compact icon tabs, not cards.
  - desktop/mobile red-line browser expands only the selected rule detail.
  - desktop/mobile comment mode remains card-free and no horizontal overflow.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-lane-switcher-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-lane-switcher-mobile.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-action-popover-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-red-line-action-popover-mobile.png`
- Updated by the same browser proof: route-b-session-stage desktop/mobile runtime, comment, source, feedback, compliance, and relationship evidence screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions and seeds group/private comment turns through existing QA setup only.
- No provider calls and no fake `AiUsageLog`; session create remains no-provider and proof confirms `AiUsageLog` count unchanged.
- No confirmed CRM fact write and no raw provider payload rendering added.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, or external access changed.
- This is UI-only internal Route B session simplification; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the only recurring local tool blocker.

## Next Recommended Entry
- Continue simplifying the same Route B session surface by shrinking the advanced sheet tab content around provider candidate controls, or shift to the adjacent AI workbench shell where duplicate control cards still compete with the primary chat flow.
