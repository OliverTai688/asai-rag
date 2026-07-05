# 2026-07-05 Route B Context Header Neutral Rail

## Strategic review
- 主目標：延續使用者「不要有多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B session 與相鄰 AI 工作台。
- 上一輪已把 context provider guard 的重複 `AI 回覆邊界` 收成 single proof rail；本輪接續把 `RouteBContextBrowser` header 本身中性化，不再把 active tab label 當成第二層標題。
- 本輪對應 acceptance：ACC-003 modern minimal card-free command rail / popover semantics / mobile overflow，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用 subagent 做只讀 audit，確認移除的是 header 可見 active label，不是 tab / aria / popover / provider proof semantics。
- 將 `RouteBContextBrowser` header 改為 neutral command rail：
  - 可見 header 只保留 `脈絡瀏覽` 與 `只讀脈絡・五類切換・不寫 CRM`。
  - 新增 `data-route-b-context-header-active-label="icon-tabs"`。
  - active context label 保留在 icon tab `aria-label` / `aria-selected` / tooltip，以及 guidance popover 的 `selectedContext.label` / `selectedContext.summary`。
- 更新 Route B browser QA：
  - 不再要求 context header 包含 active tab label。
  - 驗證 header 不包含 `AI 回覆邊界`、`導演開場`、`關係脈絡`、`旁白補問`、`可見性規則`。
  - 驗證 default guard tab count = 1、`aria-selected=true`、`data-route-b-context-browser-active=guard`。
  - 驗證 guidance popover 仍包含 `AI 回覆邊界` 與長說明。
  - 驗證 provider guard 預設畫面中 `AI 回覆邊界` count = 0，label 只保留在 icon tab / popover。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-guidance-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-guidance-popover-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-provider-proof-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-provider-proof-mobile.png`
- Full Route B browser QA also refreshed deterministic evidence screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 398.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs && git diff --check`: pass.
- Browser QA command:
  - `ALLOW_DEV_AUTH_HEADER=true NEXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`
  - `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
- Browser QA result: pass, session `route_b_session_cb08d14da82b458eb9126c4c82a02d4a`.
- Specific new proof checks passed:
  - `desktop/mobile context browser keeps active label in icon tab semantics`
  - `desktop/mobile context provider guard keeps boundary label in icon tab and popover only`
  - `desktop/mobile context browser header keeps only a short summary before popover`
- AiUsageLog proof: `before=6 after=6`, no fake provider usage log.
- Visual QA: inspected `route-b-session-stage-context-provider-proof-desktop.png` and `route-b-session-stage-context-guidance-popover-desktop.png`.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/red-line/review proof records through dev API only; no production write, no destructive DB operation.

## NANDA alignment
- No AI module, registry manifest, route contract, or provider adapter changed.
- UI remains least-disclosure: raw provider booleans/enums are hidden in data markers, active context semantics remain available through aria/popup affordances, no fake `AiUsageLog`, and no confirmed CRM fact write.
- Registry readiness unchanged; this remains internal-only UI proof polish, not external registration.

## Remaining blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next recommended entry
- Move to adjacent AI workbench or remaining Route B popover copy polish: good candidates are reducing repeated `AI 回覆進階證明` wording inside the provider proof popover, or tightening AI workbench command rail density without changing provider/API contracts.
