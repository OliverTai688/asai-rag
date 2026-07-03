# 2026-07-03 Route B Stage Header Rail

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，避免多個卡片區域，將 Route B session header 的 route/provider/summary metadata 從 badge + 長文字改成 flat rail + icon popover。
- 最近三輪已完成 relationship stage graph rails 與 person metrics popover；本輪不再改 stage graph 內部，而是處理相鄰 header chrome，讓劇場第一屏更像單一體驗結構。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、群聊/私聊聊天室、comment mode、provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- Route B session header 新增 card-free markers：`data-route-b-stage-header`、`data-route-b-stage-header-card-free`、`data-route-b-stage-header-rail`。
- 移除 header 內可見 `Route B` / `guarded-disabled` badge chips 與長 metadata paragraph，改成 `border-y bg-background` compact rail。
- 將 roles、relationships、state patches、meeting signals、family profile fields、edge readiness 摘要收進 `Route B 舞台摘要` icon popover。
- Popover 使用 `rounded-none border-hairline shadow-none`，新增 `data-route-b-stage-header-summary-popover-card-free`，並保留 no-provider/no CRM write boundary copy。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile header rail assertions 與 header summary screenshots。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步 source markers 與 QA proof labels。

## SubAgent
- Read-only subAgent `019f25a7-e753-7b12-8e01-a803908ac231` 建議下一個安全切片是 flatten Route B composer mode dock/action rail，移除目前 mode tabs 的 pill chrome。
- 本輪收到建議時 header rail slice 已進入驗收，因此沒有混改 mode dock；已將此建議保留為下一輪最建議入口。SubAgent 已關閉。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile stage header declares card-free shell.
  - desktop/mobile stage header metadata is a flat rail.
  - desktop/mobile stage header removes visible badge chips.
  - desktop/mobile stage header summary popover is card-free.
  - desktop/mobile stage header summary has no horizontal overflow.
  - group/private chat, comment mode, stage-map private click, provider proof, and no confirmed CRM write checks still pass.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-header-summary-desktop.png`
- Added: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-header-summary-mobile.png`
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
- Follow Lagrange's subAgent recommendation: flatten Route B composer mode dock/action rail in `src/app/(dashboard)/theater/[sessionId]/page.tsx`, preserving `aria-label`, `aria-pressed`, tooltips, advisor/observe/comment behavior, and no-provider/no-CRM-write proof.
