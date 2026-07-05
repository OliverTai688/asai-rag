# 2026-07-05 Route B Context Boundary Compact Rail

## Strategic review
- 主目標：延續使用者「不要多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B session 與相鄰 AI 工作台。
- 上一輪已把 advisor settings 的重複標題收成 compact rail；本輪接續處理進階面板 / 舞台脈絡瀏覽中重複出現的 `AI 回覆邊界`。
- 本輪對應 acceptance：ACC-003 modern minimal card-free popover / mobile overflow / focused proof evidence，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用 subagent 做只讀 audit，確認重複來源在 `RouteBContextBrowser` header/tab 與 `RouteBProviderGuardStrip` eyebrow + title，並確認不可碰 Theater enum、Route B API shape、provider boundary fields、scoring JSON。
- 將 `RouteBProviderGuardStrip` 改為單一 icon + status proof rail：
  - 新增 `data-route-b-advanced-provider-strip-mode="single-proof-rail"`。
  - 保留 `data-route-b-advanced-provider-proof-fields="popover"` 與 raw provider boundary data markers。
  - 預設可見文案改為 `保護中・不寫 CRM・需紀錄` 與 `回覆證明收在圖示內；舞台狀態不寫回 CRM。`
- 將進階面板 guidance 文案從「來源證據、五視角回饋、合規紅線與 AI 回覆邊界」改成「來源證據、五視角回饋、合規紅線與舞台脈絡」，避免說明 popover 重複列出邊界名。
- 更新 Route B browser QA：
  - 驗證 context provider guard 為 `single-proof-rail`。
  - 驗證 provider proof popover 未開前，context browser 可見 `AI 回覆邊界` 只剩一個入口標籤。
  - 驗證 guard strip 不再包含 `AI 回覆邊界` / `舞台 AI 回覆邊界` 重複標題。
  - 驗證 advanced info popover 不再包含 `AI 回覆邊界`。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-advanced-info-popover-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-advanced-info-popover-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-provider-proof-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-context-provider-proof-mobile.png`
- Full Route B browser QA also refreshed the existing deterministic evidence screenshots in `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 397.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs && git diff --check`: pass.
- Browser QA command:
  - `ALLOW_DEV_AUTH_HEADER=true NEXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`
  - `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
- Browser QA result: pass, session `route_b_session_4f115a333b6f4c849faa2a31787772ea`.
- Specific new proof checks passed:
  - `desktop/mobile context provider guard collapses duplicate boundary copy into one header label`
  - `desktop/mobile context provider guard strip is a flat rail`
  - `desktop/mobile context provider guard proof is in one icon rail`
  - `desktop/mobile advanced sheet guidance opens from an info popover`
- AiUsageLog proof: `before=6 after=6`, no fake provider usage log.
- Visual QA: inspected `route-b-session-stage-context-provider-proof-desktop.png`, `route-b-session-stage-context-provider-proof-mobile.png`, and `route-b-session-stage-advanced-info-popover-desktop.png`.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/red-line/review proof records through dev API only; no production write, no destructive DB operation.

## NANDA alignment
- No AI module, registry manifest, route contract, or provider adapter changed.
- UI remains least-disclosure: raw booleans/enums remain hidden in data markers, advisor-facing copy is Chinese and scoped, provider body is not stored, no fake `AiUsageLog`, and no confirmed CRM fact write.
- Registry readiness unchanged; this is internal-only UI proof polish, not external registration.

## Remaining blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next recommended entry
- Continue Route B simplification by making the context browser header fully neutral (`脈絡瀏覽` + summary only) and relying on icon tabs / proof rail for active context, or move to adjacent AI workbench command rail polish if the next heartbeat should reduce cross-surface noise.
