# 2026-07-06 Route B Provider Proof Label And Dock Offset

## Strategic review
- 主目標：延續使用者「不要有多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B 與相鄰 AI 工作台。
- 上一輪已把 context provider proof 的 `AI 回覆進階證明` 收斂為 `回覆保護細節`；本輪接續處理 top-level / composer provider proof 的重複 `AI 回覆邊界` 與 `證明` 文案。
- 本輪對應 acceptance：ACC-003 modern minimal icon popover / card-free proof rail / mobile overflow，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用 subagent 做只讀 audit，確認可安全降噪的是 top-level provider proof 與 composer provider proof 的 visible/aria/title/header copy；context tab/guidance 的 `AI 回覆邊界` 仍應保留。
- 將 `RouteBProviderProofPopover` trigger `aria-label` / `title` 與 header 從 `AI 回覆邊界` / `AI 回覆範圍證明` 收斂為 `回覆保護範圍`。
- 將 `RouteBComposerProviderProofPopover` trigger `aria-label` / `title` 與 header 從 `AI 回覆邊界` / `AI 回覆邊界證明` 收斂為 `回覆保護範圍`。
- Composer provider proof popover 加上 `max-h-[min(62vh,420px)]`、`overflow-y-auto` 與局部 `-translate-y-36` offset，避免 mobile proof popover 壓住 composer dock。
- 更新 Route B QA：
  - provider/composer proof header 改驗 `回覆保護範圍`。
  - 明確排除舊 `AI 回覆範圍證明` / `AI 回覆邊界證明` heading。
  - composer provider proof 追加 constrained + dock-offset class assertion。
- 保留所有 provider proof `data-*` markers、metric labels、no-provider / no fake usage log / no CRM write semantics。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-provider-proof-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-provider-proof-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-composer-provider-proof-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-composer-provider-proof-mobile.png`

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 400.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs && git diff --check`: pass.
- Full Route B browser QA attempted twice:
  - `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Both attempts reached `/feedback-review` seed, then hit Prisma `P2028` interactive transaction timeout and later timed out waiting for `[data-route-b-feedback-view]`.
  - This is recorded as a proof-harness/dev DB timing blocker, not a provider proof copy regression.
- Targeted browser proof passed:
  - Created Route B session `route_b_session_a26c138f27d64ea8a0ddbb95cca7a070`.
  - Desktop/mobile stage provider proof uses `回覆保護範圍`, old `AI 回覆範圍證明` / `AI 回覆邊界` heading absent, card-free, no internal or page horizontal overflow.
  - Desktop/mobile composer provider proof uses `回覆保護範圍`, old `AI 回覆邊界證明` heading absent, constrained/scrollable, opens above composer dock (`desktop popoverBottom=814 dockTop=852`; `mobile popoverBottom=648 dockTop=661`), card-free, no internal or page horizontal overflow.
  - Targeted AiUsageLog proof: `before=6 after=6`.
- Visual QA: inspected `route-b-session-stage-provider-proof-desktop.png` and `route-b-session-stage-composer-provider-proof-mobile.png`; proof label is shortened and mobile composer proof no longer covers the composer dock.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser proof created demo Route B session/turn records through dev API only; no production write, no destructive DB operation.

## NANDA alignment
- No AI route, provider adapter, manifest, registry endpoint, or external discovery contract changed.
- Least-disclosure proof remains intact: shorter advisor-facing copy while raw provider booleans/enums remain hidden in `data-*` markers; no provider call, no fake `AiUsageLog`, and no confirmed CRM fact write.
- Registry readiness unchanged: internal-only UI proof polish, not external registration.

## Remaining blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Full `theater-route-b-session-ui-qa.mjs` currently has a `feedback-review` seed transaction timeout (`P2028`). Targeted proof covers this UI slice; next hardening slice can add retry/timeout handling or reduce transaction work.
- Push skipped by standing user instruction.

## Next recommended entry
- Either harden `feedback-review` seed proof so the full Route B session UI QA becomes reliable again, or continue Route B/AI workbench UI simplification in a non-overlapping area such as remaining observe-mode `AI 回覆保護中` copy and compact guidance rails.
