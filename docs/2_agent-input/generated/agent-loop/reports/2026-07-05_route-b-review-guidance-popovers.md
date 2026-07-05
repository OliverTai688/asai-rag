# 2026-07-05 Route B Review Guidance Popovers

## Strategic Review Gate
- 主目標：延續劇場模式與相鄰 AI 工作台的介面簡化，減少多卡片與常駐說明，把低頻資訊收進 icon / popover / sheet / tabs。
- 最近成果：Route B session 已完成 comment submit proof 與進階 sheet icon/popover 收斂；`/theater/build` 已完成建構包 tabs、素材設定 popover 與 local comment mode。
- 本輪選擇：`質化回饋` 子頁內的五視角回顧與合規候選仍各有常駐長說明，和 toolbar 分成兩段。這輪把兩者改成 compact command rail，長說明移入 info popover，保留既有 icon action rail。
- 本輪不是文件整理：完成 UI implementation、QA assertions、desktop/mobile browser proof 與新截圖。

## Scope
- 只改：
  - `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - `scripts/theater-route-b-session-ui-qa.mjs`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`
- 未改：
  - `/api/theater/route-b/sessions/*`
  - `/api/ai/theater`
  - provider candidate / next-turn provider flow
  - Theater enum / scoring JSON
  - SPIN state machine
  - Prisma schema / generated client
  - AiUsageLog contract

## Completed
- `RouteBFeedbackReviewPanel` header 改成 one-line command rail：
  - `data-route-b-feedback-header="compact-command-rail"`
  - 主畫面只保留 `質化・無排名・不寫 CRM` 摘要。
  - 長說明移入 `五視角回顧說明` info popover。
  - read / generate actions 保留在同一 icon rail。
- `RouteBComplianceReviewIntakePanel` header 改成對稱 command rail：
  - `data-route-b-compliance-header="compact-command-rail"`
  - 主畫面只保留 `需要佐證・升級候選・不發通知` 摘要。
  - 長說明移入 `待審閱候選說明` info popover。
  - read action 保留在同一 icon rail。
- QA 新增：
  - header card-free / command-rail markers。
  - guidance copy 不在 default visible header。
  - guidance popover card-free shell。
  - desktop/mobile guidance popover screenshots。

## Validation
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Created persisted QA session: `route_b_session_ef76142f8d9d442e904ac33f8973e05d`.
  - Desktop/mobile review and compliance guidance popovers passed.
  - AiUsageLog proof: `before=6 after=6`.
- BLOCKED by local dependency approval guard:
  - `pnpm exec tsc --noEmit --pretty false`
  - `pnpm lint:changed`
  - Both failed before execution with `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.

## Browser Evidence
- New core screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-guidance-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-feedback-guidance-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-guidance-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-compliance-guidance-popover-mobile.png`
- Full Route B stage evidence refreshed under:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`
- Browser QA covered desktop `1440x1000` and mobile `390x844`, including no horizontal overflow checks across review, compliance, red-line, source, context, composer, comment, and stage map flows.

## DB / Prisma / Provider
- DB/Prisma schema changes: none.
- Prisma generate/validate/db push: not run; no schema change.
- DB writes: yes, the existing Route B UI QA creates non-destructive persisted demo/test sessions and test turns for proof.
- Provider calls: none introduced by this UI slice.
- `AiUsageLog`: count unchanged (`before=6 after=6`), so no fake or accidental provider usage record was written.
- Confirmed CRM facts: not written; existing proof markers stay `data-writes-confirmed-crm-fact="false"`.

## NANDA Alignment
- No AI route, manifest, registry state, adapter boundary, or external discovery change.
- This loop improves least-disclosure UX for the internal Theater Route B capability: review and compliance boundaries remain available but require explicit info-popover intent.
- Registry readiness remains unchanged; no external NANDA publication was attempted.

## Git / Push
- Local commit required after validation.
- Push remains skipped by user instruction (`先不用 git push`).

## Remaining Blockers
- Official `pnpm` wrapper remains blocked by dependency build approval; direct binary fallback validation passed.
- No product/operator decision needed from this slice.

## Next Recommended Slice
- Continue with the subagent-identified follow-up: move the `合規紅線` tab's remaining long `紅線工作台 / 守門紅線` explanation into a header info popover, keeping the existing red-line toolbar count stable or updating QA carefully.
