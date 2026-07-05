# 2026-07-06 Route B Advisor Settings Boundary Popover-Only

## Strategic Review
- 主目標：延續使用者「不要有多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B 與相鄰 AI 工作台。
- 最近幾輪已把 context provider、next-turn provider、comment settings header 與 comment settings metrics 收進 icon/popover proof；本輪不重做那些區塊，而是接續上一輪 report 指名的 `advisor settings`。
- 選定 slice：`發話設定` popover 仍顯示 header helper copy 與 `需顧問確認` / `寫入 CRM 事實` boundary metrics。這些不是發話設定控制本身，應由既有 composer shield popover 承接。
- Acceptance anchor：ACC-003 compact popover / icon proof / card-free / no horizontal overflow，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用只讀 subagent `Bernoulli` 確認 advisor settings 中的可見 helper copy / boundary metrics，並確認既有 `RouteBComposerProviderProofPopover` 是最小安全承接點。
- `RouteBAdvisorComposerSettingsPopover` header 改為 title-only，並加上 `data-route-b-advisor-settings-boundary-copy="composer-proof-popover"`。
- 移除 advisor settings 內 `data-route-b-advisor-settings-boundary-copy="advisor"` block。
- `發話設定` popover 現在只保留：
  - 發話範圍 tabs
  - 私聊對象 row selector
  - 狀態對象 row selector
  - 待確認狀態筆記 textarea
- 既有 `回覆保護範圍` composer shield popover 維持單一 proof source，承載 `AI 呼叫嘗試`、`回覆紀錄`、`需顧問確認`、`寫入 CRM 事實` 與 raw data markers。
- QA 更新為：
  - advisor settings header 不含 helper sentence。
  - advisor settings text 不含 `需顧問確認` / `寫入 CRM 事實` / raw confirmation field names。
  - composer provider proof popover 正向驗證 `data-requires-confirmation="true"` 與 `data-writes-confirmed-crm-fact="false"`。

## Files Changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/2_agent-input/generated/agent-loop/reports/2026-07-06_route-b-advisor-settings-boundary-popover-only.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/*.png` refreshed by full Route B browser QA.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 408.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline, with the same install-time shadcn bin warning.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `git diff --check`: pass.
- Full Route B browser QA:
  - Command target: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`.
  - QA log length: 2957 lines.
  - No `FAIL` / `P2028` in the QA log.
  - New desktop/mobile checks passed:
    - `advisor settings keeps header copy title-only`
    - `advisor settings keeps boundary metrics in composer proof popover only`
    - `composer provider proof popover proves no provider and no confirmed CRM write`
  - Final proof passed: `PASS Route B session UI proof writes no fake AiUsageLog -- before=6 after=6`.
- Visual QA: inspected `route-b-session-stage-composer-settings-desktop.png` and `route-b-session-stage-composer-provider-proof-desktop.png`; settings has no helper copy or boundary metrics, shield popover carries proof.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/review records through dev API only; no production write and no destructive DB operation.

## NANDA Alignment
- No AI route, provider adapter, manifest, registry endpoint, or external discovery contract changed.
- Least-disclosure boundary improved in the UI: advisor settings no longer displays provider/CRM proof metrics by default, while the existing composer shield popover and data markers preserve no-provider / no fake usage / no CRM-write evidence.
- Registry readiness unchanged: internal-only Route B UI simplification, not external registration.

## Remaining Blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next Recommended Entry
- Continue with another Route B simplification that is not the settings popovers: the static `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` appears to contain older provider-copy expectations and can be reconciled with the newer popover-only proof model, or inspect the advanced/context proof rails for any remaining duplicated visible safety copy.
