# 2026-07-03 Route B Settings Rails

## Strategic Review Gate
- 主目標：延續劇場模式 UI 簡化，將 Route B composer settings 從小卡片感的控制區收斂成 icon trigger + flat popover + row-list / icon-rail。
- 最近幾輪已處理 stage graph、header、composer mode dock；本輪不重複主舞台，而是處理相鄰的 advisor/comment settings popover，讓關係圖、聊天室與 comment mode 之間的操作結構更一致。
- Acceptance anchor：`/theater/[sessionId]` 必須保留群聊/私聊、關係圖點選切私聊、comment mode 注記、provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `RouteBCharacterSelectorRows` 新增 shared card-free markers：`data-route-b-character-selector-rows-card-free="true"`、`data-route-b-character-selector-rows-surface="row-list"` 與 per-row `data-route-b-character-selector-row="true"`。
- Advisor settings popover 新增 shared + advisor-specific card-free markers，shell 明確使用 `rounded-none shadow-none ring-0`，scope tabs 改成 `border-y bg-background` flat icon rail。
- Advisor state note textarea 移除 `rounded-lg bg-background` 小卡感，改為 `rounded-none border-x-0 border-y bg-transparent shadow-none` flat textarea band，並新增 `data-route-b-advisor-state-note-card-free="true"`。
- Comment settings popover 新增 shared card-free marker，comment scope tabs 改成 flat icon rail，並加上 group/private icons 與 per-tab marker。
- QA script 新增 advisor/comment settings runtime assertions：popover shell card-free、scope tabs icon rail、shared selector row-list、state note flat band、comment target row-list。
- Reconcile script 同步新增 source markers 與 proof labels，讓 stage-map acceptance 對此 UI 收斂有靜態回歸防線。
- Browser QA 的 `/next-turn` response timeout 從 30s 放寬到 60s；本輪 server log 顯示一次 response 約 29.9s，30s 造成假陰性，語意仍是等待同一個 `/next-turn` proof。

## SubAgent
- Read-only subAgent `019f269c-fda4-7af0-87fa-f90238650e27` 建議補 shared card-free marker、advisor state note flat textarea、comment scope per-tab/icon-rail marker，以及不要碰 API/payload/statePatch/Theater enum/provider/AiUsageLog/schema。
- 採納：UI marker/class 與 QA/reconcile proof。
- 未採納：更大範圍的 settings IA 重排；本輪保持低風險，避免影響 Route B turn contract。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log recorded 549 PASS lines and no FAIL lines.
  - desktop/mobile advisor settings popover shell is card-free.
  - desktop/mobile advisor scope tabs are a flat icon rail.
  - desktop/mobile advisor addressee/state target selectors are shared flat row lists.
  - desktop/mobile advisor state note is a flat textarea band.
  - desktop/mobile comment settings popover shell is card-free.
  - desktop/mobile comment scope tabs are a flat icon rail.
  - desktop/mobile comment target selector is a shared flat row list.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Refreshed by full browser proof: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-desktop.png`
- Refreshed by full browser proof: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-mobile.png`
- Refreshed by full browser proof: route-b session stage screenshot bundle under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions through existing QA setup only.
- No API route, BFF payload, theater store, Theater enum, provider candidate/append contract, or statePatch write semantics changed.
- No provider call was introduced; no raw provider payload rendering; no confirmed CRM fact write.
- No fake `AiUsageLog`; proof confirms `AiUsageLog` count unchanged.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, external discovery, or cross-org agent access changed.
- This is UI + proof hardening only; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the recurring local tool blocker.

## Next Recommended Entry
- Continue with remaining Route B rounded chrome inside private character cues or review/compliance inner tab buttons, while preserving relation map, chat/comment workflow, provider guard, and no-CRM-write proof.
