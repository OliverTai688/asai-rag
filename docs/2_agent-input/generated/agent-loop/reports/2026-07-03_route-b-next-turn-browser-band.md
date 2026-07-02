# 2026-07-03 Route B Next-Turn Browser Band

## Strategic Review Gate
- 主目標：延續使用者「不要有多個卡片區域」方向，將劇場 Route B session 的 next-turn popover 由卡片外框收斂成單一體驗 band。
- 最近三輪已完成 `/theater/build` package/source/workspace rails 與 `/theater/[sessionId]` next-turn/source rails；本輪不重做來源內容，而是處理上一輪明確留下的 next-turn browser outer frame。
- Acceptance anchor：`RouteBNextTurnPreviewPanel` 必須保留 icon tabs、no-provider draft、provider append proof、runtime source rails、no fake `AiUsageLog`，同時外殼不得回到 rounded card。

## Completed Slice
- `RouteBNextTurnPreviewPanel` 外層從 `rounded-lg border border-hairline bg-background` 改成 `border-y border-hairline bg-background`。
- 新增 `data-route-b-next-turn-browser-card-free="true"`，讓 browser QA 與 static reconciliation 可鎖定 card-free shell。
- `scripts/theater-route-b-next-turn-ui-contract-qa.mjs` 新增 scoped source-slice guard，確認 next-turn browser shell 不含舊 rounded card class。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile browser assertion，確認 next-turn browser class 包含 `border-y` 且不含 `rounded-lg/xl/2xl` 或 shadow。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步 marker 與 proof label。

## SubAgent
- Read-only subAgent `019f24e4-7155-7433-b41a-9f5a11c0c1db` 確認本輪已套用 next-turn shell flattening，並建議下一輪可處理 advanced sheet tab rail、provider proof popover、review/context browsers。
- 採納本輪範圍：只完成 next-turn browser band，不碰 provider candidate/append behavior、API routes、theater store、scoring JSON 或 `AiUsageLog` contract；advanced wrappers 留作下一輪入口。

## Validation
- PASS: `node --check scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile next-turn browser shell is a card-free band: `mx-auto max-w-3xl overflow-hidden border-y border-hairline bg-background`.
  - desktop/mobile next-turn source rails, source browser band, comment mode, stage-map private focus, and advanced sheet checks still pass.
  - no fake `AiUsageLog`: before=6, after=6.
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-next-turn-ui-contract-qa.mjs scripts/theater-route-b-session-ui-qa.mjs scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Browser QA re-ran the Route B session desktop/mobile flow. No screenshot files changed in git for this narrow shell-only update.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate needed.
- Browser proof creates demo/test Route B sessions and seeds group/private comment turns through existing QA setup only.
- No provider calls and no fake `AiUsageLog`; session create remains no-provider and proof confirms `AiUsageLog` count unchanged.
- No confirmed CRM fact write and no raw provider payload rendering added.

## NANDA Alignment
- No AI route, AgentFacts manifest, adapter, registry endpoint, or external access changed.
- This is UI-only internal Route B session simplification; registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the only recurring local tool blocker.

## Next Recommended Entry
- Implement the subAgent-recommended advanced wrapper slice: flatten `RouteBProviderProofPopover`, advanced sheet tab rail, `RouteBReviewBrowser`, and `RouteBContextBrowser` wrappers with scoped QA markers, while preserving provider proof labels and tab trigger accessibility.
