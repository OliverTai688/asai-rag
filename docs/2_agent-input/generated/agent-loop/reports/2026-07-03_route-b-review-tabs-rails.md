# 2026-07-03 Route B Review Tabs Rails

## Strategic Review Gate
- 主目標：延續劇場模式 UI 簡化，將 Route B 質化回顧 / 待審閱候選瀏覽器的分類 controls 從圓形小按鈕收斂成單一 flat icon rail。
- 最近三輪已完成 stage header、composer mode dock、composer settings popover；本輪不重做 composer，而是處理相鄰 advanced sheet 的 review/compliance 分類層。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、群聊/私聊、comment mode、五視角回顧、待審閱候選、provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `RouteBReviewBrowser` 的 feedback/compliance top-level tabs 改成 `border-y bg-background` flat icon rail，新增 `data-route-b-review-tabs-card-free="true"`、`data-route-b-review-tabs-surface="icon-rail"` 與 per-tab markers。
- `RouteBFeedbackReviewPanel` 內層 `overview / perspectives / redLines` tabs 改成 flat icon rail，新增 `data-route-b-feedback-inner-tabs-*` markers。
- `RouteBComplianceReviewIntakePanel` 內層 `overview / candidate / boundary` tabs 改成 flat icon rail，新增 `data-route-b-compliance-inner-tabs-*` markers。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile runtime assertions：review top tabs、feedback inner tabs、compliance inner tabs 都必須是 card-free icon rail，且無 rounded/shadow/bg-paper/bg-card chrome。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新增 source markers 與 QA label checks。

## SubAgent
- Read-only subAgent `019f26ac-b963-7073-b5fb-13e8161d37f8` 建議 Route B review/compliance tab and cue flattening。
- 採納：top-level review tabs、feedback inner tabs、compliance inner tabs 的 flat icon rail + QA/reconcile proof。
- 暫不採納：toolbar 移到 icon rail、perspective/red-line/candidate pill tabs 改 row-list、private cue popover。那些會擴大互動結構，留作下一輪。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log recorded 555 PASS lines and no FAIL lines.
  - desktop/mobile review browser top tabs collapse into a flat icon rail.
  - desktop/mobile feedback inner tabs collapse into a flat icon rail.
  - desktop/mobile compliance inner tabs collapse into a flat icon rail.
  - desktop/mobile review/compliance browser views have no horizontal overflow.
  - no fake `AiUsageLog`: before=6, after=6.
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-browser-desktop.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-browser-mobile.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-metrics-desktop.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-metrics-mobile.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-browser-desktop.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-browser-mobile.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-metrics-desktop.png`
- Refreshed: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-metrics-mobile.png`

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push needed.
- Browser proof creates demo/test Route B sessions through existing QA setup only.
- No API route, BFF payload, theater store, Theater enum, provider candidate/append contract, scoring JSON, or statePatch write semantics changed.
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
- Continue with the unadopted subAgent suggestions: feedback/compliance action toolbar icon rails, row-list replacements for perspective/red-line/candidate selectors, or private cue popover shell flattening.
