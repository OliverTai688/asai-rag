# 2026-07-03 Route B Review Toolbar Rails

## Strategic Review Gate
- 主目標：延續劇場模式 UI 簡化，將 Route B review/compliance 的主要動作從大顆 rounded text buttons 收斂成 icon rail，減少同屏卡片/按鈕噪音。
- 最近三輪已完成 composer mode rail、settings rail、review/compliance tabs rail；本輪不重做 tab 分類，而是處理相鄰 action toolbar。
- Acceptance anchor：`/theater/[sessionId]` 必須保留關係圖、群聊/私聊、comment mode、五視角回顧、待審閱候選、provider/no fake `AiUsageLog`/no confirmed CRM write 邊界，且 desktop/mobile browser proof 無水平 overflow。

## Completed Slice
- `RouteBFeedbackReviewPanel` 的「讀取回顧 / 生成回顧」full-width rounded buttons 改成 `data-route-b-feedback-toolbar="icon-rail"` flat icon rail。
- `RouteBComplianceReviewIntakePanel` 的「讀取候選」full-width rounded button 改成 `data-route-b-compliance-toolbar="icon-rail"` flat icon rail。
- 保留原本 `aria-label`、tooltip、disabled state 與 click handlers；QA 不點擊 `generate`，只驗形狀、marker 與 accessible wiring。
- 拿掉原先嘗試加入的 visible helper copy，避免為了 toolbar 改動新增介面說明文字。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile assertions：toolbar card-free、action markers、aria-labelled buttons、fixed-size icon-only class、無 rounded/shadow/bg-paper/bg-card chrome。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新增 source markers 與 QA label checks。

## SubAgent
- Read-only subAgent `019f26b5-9bbe-7c60-9055-3f8b05ce8297` 專門檢查 review/compliance toolbar slice。
- 採納：feedback/compliance toolbar markers、fixed-size icon button assertions、aria-labelled action assertions、不要點擊 generate。
- 採納修正：移除不必要 visible helper copy，維持更乾淨的 UI delta。

## Validation
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - QA log recorded 567 PASS lines and no FAIL lines.
  - desktop/mobile feedback review actions collapse into a flat icon rail.
  - desktop/mobile feedback review action rail preserves aria-labelled actions.
  - desktop/mobile feedback review actions are fixed-size icon buttons.
  - desktop/mobile compliance intake actions collapse into a flat icon rail.
  - desktop/mobile compliance intake action rail preserves aria-labelled read action.
  - desktop/mobile compliance intake action is a fixed-size icon button.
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
- No provider call was introduced; QA did not click generate; no raw provider payload rendering; no confirmed CRM fact write.
- No fake `AiUsageLog`; proof confirms `AiUsageLog` count unchanged.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, external discovery, or cross-org agent access changed.
- This is UI + proof hardening only; AgentFacts-style registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the recurring local tool blocker.

## Next Recommended Entry
- Continue with the next unadopted review/compliance simplification: perspective/red-line/candidate pill tabs into row-lists, or private character cue popover shell flattening.
