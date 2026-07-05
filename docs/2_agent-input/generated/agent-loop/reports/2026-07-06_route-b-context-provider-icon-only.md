# 2026-07-06 Route B Context Provider Icon-Only Rail

## Strategic review
- 主目標：延續使用者「不要有多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B 與相鄰 AI 工作台。
- 最近三輪已分別處理 feedback-review QA blocker、observe inline rail、stage header provider summary；本輪不是重複 header 或 observe，而是往 `進階面板 > 脈絡瀏覽 > AI 回覆邊界` 的下一層 visible proof rail 收斂。
- 選定 slice：`RouteBProviderGuardStrip` 仍在 visible rail 顯示 `保護中・不寫 CRM・需紀錄` 與 `回覆證明收在圖示內；舞台狀態不寫回 CRM。`，但同一 rail 已有 `回覆保護細節` popover 可承載完整 proof。
- Acceptance anchor：ACC-003 icon-only / popover / card-free / no horizontal overflow，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用只讀 subagent `Cicero` 檢查 Route B session UI；建議同一個低風險切片：把 context provider guard visible proof 文案收進現有 popover。
- `RouteBProviderGuardStrip` visible rail 現在只保留盾牌狀態點與 info trigger。
- 移除 visible `保護中・不寫 CRM・需紀錄` 與 `回覆證明收在圖示內；舞台狀態不寫回 CRM。`。
- 新增 safe data markers：
  - `data-route-b-advanced-provider-summary="icon-only"`
  - `data-route-b-advanced-provider-summary-copy="popover-only"`
  - `data-route-b-advanced-provider-summary-state="guarded"`
- `回覆保護細節` popover 保留完整 advisor proof、no-provider / no fake usage / no CRM write markers。
- QA 更新為要求 visible strip 不含 proof/boundary 文案，且在 popover 開啟後才出現 detailed proof。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/2_agent-input/generated/agent-loop/reports/2026-07-06_route-b-context-provider-icon-only.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/*.png` refreshed by full Route B browser QA.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 404.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `git diff --check`: pass.
- Full Route B browser QA:
  - Command target: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`.
  - QA log length: 2941 lines.
  - No `FAIL` / `P2028` in the QA log.
  - New desktop/mobile checks passed:
    - `context provider guard keeps visible proof copy in icon popover only`
    - `context provider guard hides boundary proof until popover opens`
    - `context provider guard proof popover uses advisor-facing proof copy`
  - Final proof passed: `PASS Route B session UI proof writes no fake AiUsageLog -- before=6 after=6`.
- Visual QA: inspected `route-b-session-stage-context-provider-proof-desktop.png`; the rail is icon-only and the detailed proof appears only in the popover.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/review records through dev API only; no production write and no destructive DB operation.

## NANDA alignment
- No AI route, provider adapter, manifest, registry endpoint, or external discovery contract changed.
- Least-disclosure boundary improved in the UI: visible context rail hides provider/proof wording, while popover and data markers preserve verifiable no-provider / no fake usage / no CRM-write evidence.
- Registry readiness unchanged: internal-only Route B UI simplification, not external registration.

## Remaining blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next recommended entry
- Continue a non-overlapping simplification slice in Route B around remaining repeated proof text in comment/settings or next-turn provider surfaces, or shift to adjacent AI workbench chrome now that stage/context rails are much quieter.
