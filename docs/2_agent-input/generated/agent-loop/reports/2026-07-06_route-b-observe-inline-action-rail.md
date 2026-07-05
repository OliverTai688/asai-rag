# 2026-07-06 Route B Observe Inline Action Rail

## Strategic review
- 主目標：延續使用者「不要有多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B 與相鄰 AI 工作台。
- 最近三輪已處理 provider proof label、context/header proof rail，以及 full QA `feedback-review` P2028 blocker；本輪不重複 proof hardening，而是回到 visible theater experience simplification。
- 選定 slice：observe mode 仍把「觀察提示」和「下一回合預覽」分成兩條底部 action surface，且 visible rail 仍露出 `AI 回覆保護中`。這是小而明確的體驗結構噪音。
- Acceptance anchor：ACC-003 icon rail / popover / card-free / mobile overflow，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用只讀 subagent `Pascal` 做 observe-mode 風險掃描；建議把 observe 提示、下一回合預覽、邊界證明收成同一條 inline command rail。
- `RouteBObserveModeStrip` 現在接收 `nextTurnAction`，把 `RouteBNextTurnPopover` 與 `觀察模式邊界` icon 放進同一個 `data-route-b-observe-actions="preview-locked"` rail。
- Observe 模式下不再 render 另一條 `data-route-b-composer-actions` rail；mode dock 只保留三個模式 tab。
- Visible observe metadata 只留 `觀察回合` / `導演預覽`；provider state 改由 `data-route-b-observe-provider-state="guarded"`、`data-route-b-observe-provider-copy="popover-only"` 與 info popover 保留。
- Observe boundary popover 明確標記 `data-route-b-observe-info-popover-card-free="true"`，並使用 `rounded-none` / `shadow-none` / `ring-0`。
- QA 新增 observe 專屬 assertions 與 desktop/mobile screenshot：`route-b-session-stage-observe-rail-{desktop,mobile}.png`。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/2_agent-input/generated/agent-loop/reports/2026-07-06_route-b-observe-inline-action-rail.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/*.png` refreshed by full Route B browser QA.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 402.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `git diff --check`: pass.
- Full Route B browser QA:
  - Command target: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`.
  - QA log length: 2963 lines.
  - No `FAIL` / `P2028` in the QA log.
  - New observe checks passed on desktop/mobile:
    - `observe strip keeps provider state out of the visible rail`
    - `observe actions live inside the strip icon rail`
  - Final proof passed: `PASS Route B session UI proof writes no fake AiUsageLog -- before=6 after=6`.
- Visual QA: inspected `route-b-session-stage-observe-rail-desktop.png` and `route-b-session-stage-observe-rail-mobile.png`; both render nonblank observe rail + icon popover, with no visible extra composer action rail.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/review records through dev API only; no production write and no destructive DB operation.

## NANDA alignment
- No AI route, provider adapter, manifest, registry endpoint, or external discovery contract changed.
- Least-disclosure boundary remains intact: visible observe rail hides provider booleans/state, while safe data markers and the boundary popover preserve no-provider / no fake usage / no CRM-write evidence.
- Registry readiness unchanged: internal-only Route B UI simplification, not external registration.

## Remaining blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next recommended entry
- Continue a non-overlapping Route B simplification slice, preferably the stage header summary rail that still shows `AI 回覆保護中` visibly; keep provider state discoverable through the existing summary icon/popover rather than the first-line metadata.
