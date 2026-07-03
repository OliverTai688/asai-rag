# 2026-07-03 Route B Composer Mode Rail

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，避免多個卡片區域，將 Route B composer 的對話 / 觀察 / Comment mode dock 從 pill chrome 改成 flat icon rail。
- 最近三輪已完成 stage graph、person metrics popover 與 session header rail；本輪不重複 graph/header，而是處理相鄰 composer mode controls，讓聊天室底部更像單一操作流。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、群聊/私聊聊天室、comment mode、next-turn preview、provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `data-route-b-mode-tabs` 從 rounded pill 改成 `border-y bg-background` icon rail，新增 `data-route-b-mode-tabs-card-free` 與 `data-route-b-mode-tabs-surface="icon-rail"`。
- `RouteBModeIconButton` 改為 flat rail cell，並用 optional `tabId` 只在 composer mode tabs 上輸出 `data-route-b-mode-tab` / `data-route-b-mode-tab-active`，避免污染群聊/私聊 lane switcher。
- Composer actions 新增 `data-route-b-composer-actions-card-free`、`data-route-b-composer-actions-surface="icon-rail"`，並標記 `next-turn-preview`、`provider-proof-locked`、`comment-boundary` 三種 icon/popover action。
- `RouteBNextTurnPopover` 的 popover content 改為 `rounded-none border-hairline shadow-none`，新增 `data-route-b-next-turn-popover-card-free`。
- Route B create session transaction 套用既有 append-turn 相同的 `timeout: 60_000` pattern，避免 browser proof 在慢 DB / cold runtime 下反覆 P2028 transaction timeout。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile assertions：mode dock card-free、mode tabs flat rail、stable mode ids、active marker sync、composer actions icon rail、next-turn popover card-free、comment mode active marker。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新增 source markers 與 proof labels。

## SubAgent
- Read-only subAgent `019f2618-852b-71a3-a629-356937451171` 建議把 composer mode tabs / actions / next-turn popover 轉成 icon rail + card-free popover，並提醒 `RouteBModeIconButton` 也被群聊/私聊 lane 共用。
- 採納：composer 專用 marker 改成 optional `tabId`，不改 Theater enum、Route B turn contract、provider candidate/append 流程、API route、Prisma schema 或 domain types。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check -- src/app/(dashboard)/theater/[sessionId]/page.tsx src/lib/theater/route-b-session-bff-repository.ts scripts/theater-route-b-session-ui-qa.mjs scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3000 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile composer mode dock declares card-free flow.
  - desktop/mobile composer mode tabs are a flat icon rail.
  - desktop/mobile stable mode ids are `converse`, `observe`, `comment`.
  - desktop/mobile composer actions render as a flat icon rail.
  - desktop/mobile next-turn preview popover shell is card-free.
  - desktop/mobile comment mode active marker switches to comment.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-desktop.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-mobile.png`
- Refreshed by full browser proof: route-b session stage screenshot bundle under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions and seeds group/private comment turns through existing QA setup only.
- Route B create transaction timeout now matches the existing append turn timeout pattern; no provider call, no new persistence model, and no confirmed CRM fact write.
- No fake `AiUsageLog`; proof confirms `AiUsageLog` count unchanged.
- No raw provider payload rendering and no external registry/discovery changes.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, external discovery, or cross-org agent access changed.
- This is UI + Route B proof-hardening only; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the recurring local tool blocker.

## Next Recommended Entry
- Continue with the next adjacent theater control surface that still has rounded chrome, such as composer settings trigger/popover density or private character cue popovers, while preserving group/private chat, comment mode, provider guard, and no-CRM-write proof.
