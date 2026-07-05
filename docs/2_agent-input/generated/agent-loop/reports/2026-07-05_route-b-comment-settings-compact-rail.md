# 2026-07-05 Route B Comment Settings Compact Rail

## Strategic review
- 主目標：延續使用者「不要多個卡片區域，改用 icon / popover / sheet / tabs / 體驗流程收斂 UI」的方向，聚焦劇場 Route B session 與相鄰 AI 工作台。
- 最近幾輪已將 provider proof、composer proof、saved comment boundary proof 收斂成 card-free flat rail；本輪不是重複 proof，而是處理 comment mode 設定 popover 內仍可見的重複 `注記設定` 標題。
- 本輪對應 acceptance：ACC-003 modern minimal card-free popover / mobile overflow / focused proof evidence，以及 Route B comment mode no-provider / no confirmed CRM write proof。

## Completed
- 將 `src/app/(dashboard)/theater/[sessionId]/page.tsx` 的 `RouteBCommentComposerSettingsPopover` header 從 eyebrow `注記設定` + h3 `注記設定` 改為單一 compact summary rail。
- 新增穩定標記：
  - `data-route-b-comment-settings-header="compact-rail"`
  - `data-route-b-comment-settings-header-card-free="true"`
- 保留原本的 scope tabs、character row selector、confirmation/write boundary data markers 與 handlers；不改 Theater enum、AI route、session contract 或 scoring JSON。
- 更新 `scripts/theater-route-b-session-ui-qa.mjs`：
  - 驗證 comment settings visible title line 只出現一次。
  - 驗證 header 是 `border-y` / `bg-background` 的 card-free compact summary rail。
  - 驗證 popover shell 為 card-free：`rounded-none`、`shadow-none`、`ring-0`、zero box-shadow、無 `data-slot="card"`、無 horizontal overflow。
  - 刷新 comment settings desktop/mobile evidence screenshots。
- 使用 subagent 做只讀 audit，確認本輪 scope 不碰 advisor settings、comment provider guard 或 saved comment boundary。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-comment-settings-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-comment-settings-mobile.png`
- QA rerun also refreshed existing Route B evidence screenshots whose pixels changed during the deterministic browser pass.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 395.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs && git diff --check`: pass.
- Browser QA command:
  - `ALLOW_DEV_AUTH_HEADER=true NEXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`
  - `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
- Browser QA note: first run failed before this slice at the existing feedback review browser wait after a Prisma `P2028` transaction timeout on feedback-review seed. Reran the same full QA after the transient timeout.
- Browser QA result: second full run passed, session `route_b_session_8dfc0f775e61448daae5f3dac41e0e7a`.
- Specific new proof checks passed:
  - `desktop comment settings header is one compact summary rail`
  - `mobile comment settings header is one compact summary rail`
  - `desktop/mobile comment settings uses advisor-facing labels`
  - `desktop/mobile comment settings popover shell is card-free`
- AiUsageLog proof: `before=6 after=6`, no fake provider usage log.
- Visual QA: inspected `route-b-session-stage-comment-settings-desktop.png`; the settings popover now has a single `注記設定` title inside one hairline summary rail.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/red-line/review proof records through dev API only; no production write, no destructive DB operation.

## NANDA alignment
- No AI module, registry manifest, route contract, or provider adapter changed.
- The UI continues least-disclosure proof behavior: advisor-facing labels, raw booleans only in hidden data markers, no private sentinel text, no fake `AiUsageLog`, and no confirmed CRM fact write.
- Registry readiness unchanged; this remains internal-only UI proof polish.

## Remaining blockers
- Official pnpm wrapper still cannot execute because dependency builds are not approved in this environment. Direct binary fallbacks remain green.
- Browser QA has a known transient feedback-review seed risk when Prisma interactive transactions exceed 5000 ms; rerun passed without code changes.
- Push skipped by standing user instruction.

## Next recommended entry
- Apply the same single-title compact rail pattern to the adjacent advisor settings popover, which still has duplicated visible `發話設定` copy in its own separate scope.
