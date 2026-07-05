# 2026-07-05 Route B Saved Comment Boundary Proof Rail

## Strategic review
- 主目標：延續使用者「不要多個卡片區域，改用 icon / popover / sheet / tabs / 體驗流程收斂 UI」的方向，聚焦劇場 Route B session 與相鄰 AI 工作台。
- 最近三輪已將 stage provider proof、composer provider proof、composer proof rails 收斂成 card-free flat rail；本輪不是文件整理，而是處理已存情境注記列的 boundary popover，讓 comment mode 的保存後證明也符合相同體驗結構。
- 本輪對應 acceptance：ACC-003 modern minimal card-free popover / mobile overflow / focused proof evidence，以及 Route B no-provider / no fake AiUsageLog / no confirmed CRM write proof。

## Completed
- 將 `src/app/(dashboard)/theater/[sessionId]/page.tsx` 的已存情境注記 boundary popover 明確標成 card-free shell：
  - `rounded-none`
  - `shadow-none`
  - `ring-0`
  - `data-route-b-comment-boundary-popover-content-card-free="true"`
- 在 popover 內新增單一 `border-y` / `bg-background` flat proof rail：
  - `data-route-b-comment-boundary-header="proof-rail"`
  - `data-route-b-comment-boundary-header-card-free="true"`
  - copy 收斂為 `注記邊界證明`、`已存注記・不呼叫 AI・不寫 CRM`
- 將 proof 欄位 marker 收斂在 `data-route-b-comment-boundary-fields="popover"`，保留 no-provider / no-fake-usage / requires-confirmation / no-confirmed-CRM-write data markers。
- 更新 `scripts/theater-route-b-session-ui-qa.mjs`：
  - 驗證已存注記 boundary popover 是 card-free shell，沒有 `data-slot="card"`、rounded card、shadow、ring 或 horizontal overflow。
  - 驗證 proof rail 只有一個，且不含舊式重複標題序列。
  - 驗證 visible copy 不洩漏 raw boolean / provider key。
  - 新增直接 evidence 截圖：`route-b-session-stage-saved-comment-boundary-desktop.png`、`route-b-session-stage-saved-comment-boundary-mobile.png`。
- 使用 subagent 做只讀檢查，確認這次 scope 鎖在已存 comment annotation boundary popover，而不是 composer comment guard 或 general provider proof。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-saved-comment-boundary-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-saved-comment-boundary-mobile.png`
- QA rerun also refreshed existing Route B evidence screenshots whose pixels changed during the deterministic browser pass.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 394.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs && git diff --check`: pass.
- Browser QA command:
  - Existing local dev server on `127.0.0.1:3100` was reused, then stopped after proof.
  - `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
- Browser QA result: pass, session `route_b_session_460947d816f543febae8c4a199fa41b0`.
- Specific new proof checks passed:
  - `desktop saved comment boundary popover is card-free`
  - `desktop saved comment boundary header is a flat rail`
  - `mobile saved comment boundary popover is card-free`
  - `mobile saved comment boundary header is a flat rail`
- AiUsageLog proof: `before=6 after=6`, no fake provider usage log.
- Visual QA: inspected `route-b-session-stage-saved-comment-boundary-desktop.png`; the shield popover is focused on the saved情境注記 row and renders as a flat hairline proof surface.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/red-line/review proof records through dev API only; no production write, no destructive DB operation.

## NANDA alignment
- No AI module, registry manifest, route contract, or provider adapter changed.
- The UI keeps least-disclosure proof behavior: advisor-facing labels in visible copy, raw booleans only in hidden data markers, no private sentinel text, no fake `AiUsageLog`, and no confirmed CRM fact write.
- Registry readiness unchanged; this remains internal-only UI proof polish.

## Remaining blockers
- Official pnpm wrapper still cannot execute because dependency builds are not approved in this environment. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next recommended entry
- Continue comment-mode simplification by removing the duplicated `注記設定` title inside the comment settings popover, or flatten the advanced context browser’s duplicated `AI 回覆邊界` copy into one proof rail.
