# 2026-07-05 Route B Advanced Sheet Icon Popover

## Strategic Review Gate
- 主目標：延續劇場模式與相鄰 AI 工作台的介面簡化，減少同屏說明與多區塊掃描，把低頻資訊收進 icon / popover / sheet / tabs。
- 最近成果：`/theater/build` 已完成建構包 tabs、素材設定 popover、comment mode；Route B session 已完成 comment submit proof。
- 本輪選擇：Route B session 右側 `進階面板` 雖然已是 sheet + tabs，但 header 仍常駐長說明，四個 tab 仍顯示文字，造成第一屏密度偏高。本輪把說明收進 info popover，tab rail 改為 icon-only。
- 本輪不是文件整理：更新 UI + QA，跑完整 Route B browser proof，並修掉第一次 QA 發現的 info trigger 與 sheet close button hit target overlap。

## Scope
- 只改：
  - `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - `scripts/theater-route-b-session-ui-qa.mjs`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`
- 未改：
  - `/api/theater/route-b/sessions/*`
  - `/api/ai/theater`
  - Theater enum / scoring JSON
  - SPIN state machine
  - Prisma schema / generated client
  - provider prompt / provider candidate flow

## Completed
- `進階面板` sheet header 改成 compact rail：
  - visible summary: `來源・回饋・紅線・脈絡`
  - long guidance moved to `進階面板說明` info popover
  - `SheetDescription` retained as `sr-only` for accessibility
  - header reserves right padding so the info trigger does not overlap the sheet close button
- Advanced tab rail changed to icon-only:
  - `來源證據`
  - `質化回饋`
  - `合規紅線`
  - `舞台脈絡`
  - exact `aria-label` / `title` retained for accessible names and basic hover affordance
- QA added assertions for:
  - `data-route-b-advanced-header="compact-rail"`
  - card-free header rail
  - info popover card-free shell
  - advanced tab rail `data-route-b-advanced-tab-rail-surface="icon-only"`
  - four `data-route-b-advanced-tab-icon-only="true"` triggers

## Validation
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `git diff --check`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Created persisted QA session: `route_b_session_34454516f37f4670b7262dfcd210e2de`.
  - Advanced sheet header / info popover / icon-only tabs passed desktop and mobile checks.
  - AiUsageLog proof: `before=6 after=6`.
- First browser QA attempt failed because the new info trigger sat under the sheet close button hit area. Fixed by adding right padding to the compact header, then reran the full QA successfully.
- BLOCKED by local dependency approval guard:
  - `pnpm exec tsc --noEmit --pretty false`
  - `pnpm lint:changed`
  - Both failed before execution with `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.

## Browser Evidence
- New core screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-advanced-info-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-advanced-info-popover-mobile.png`
- Refreshed Route B stage screenshots under:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`
- Browser QA covered desktop `1440x1000` and mobile `390x844`, including no horizontal overflow checks across the advanced source/feedback/compliance/context tabs.

## DB / Prisma / Provider
- DB/Prisma schema changes: none.
- Prisma generate/validate/db push: not run; no schema change.
- DB writes: yes, the existing Route B UI QA creates non-destructive persisted demo/test sessions and test turns for proof.
- Provider calls: none introduced by this UI slice.
- `AiUsageLog`: count unchanged (`before=6 after=6`), so no fake or accidental provider usage record was written.
- Confirmed CRM facts: not written; existing proof markers remain `data-writes-confirmed-crm-fact="false"`.

## NANDA Alignment
- No AI route, manifest, registry state, adapter boundary, or external discovery change.
- This loop improves least-disclosure and discoverability of the internal Theater Route B capability: advanced evidence is still available, but hidden behind explicit icon/popover controls.
- Registry readiness remains unchanged; no external NANDA publication was attempted.

## Git / Push
- Local commit required after validation.
- Push remains skipped by user instruction (`先不用 git push`).

## Remaining Blockers
- Official `pnpm` wrapper remains blocked by dependency build approval; direct binary fallback validation passed.
- No product/operator decision needed from this slice.

## Next Recommended Slice
- Continue Route B density reduction by inspecting the advanced feedback/compliance child browsers for any remaining always-visible explanatory paragraphs that can move into local info popovers without touching API/provider contracts.
