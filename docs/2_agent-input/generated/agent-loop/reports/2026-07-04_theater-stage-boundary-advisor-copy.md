# 2026-07-04 — Theater Stage Boundary Advisor Copy Loop

## Strategic Review Gate
- 主目標：延續劇場模式 UI 簡化，將主舞台與注記／觀察邊界中的 raw boolean proof 收進 data markers，讓顧問只看到可讀、可行動的邊界文案。
- 最近完成：provider proof、review/compliance proof、composer/private cue copy 已轉為 advisor-facing copy。
- 本輪不是重複任務：這次集中在第一層 stage boundary surfaces（game chat HUD、observe strip、advisor/comment settings、comment saved row、empty lane），不是 review/compliance 深層 proof。
- 對應 acceptance：Route B session UI 必須 card-free、popover-driven、no fake provider/AiUsageLog，且 raw proof 只能作為內部 data markers。

## Scope
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - `RouteBGameChatHud` 聊天邊界 popover 改成 `未嘗試`、`未寫入`、`不寫入`。
  - 觀察模式、發話設定、注記設定、注記邊界、已保存注記列、空群聊 lane 的 proof 文案從 `true/false` 改為 `需要`、`不寫入`、`未嘗試`、`未寫入`。
  - 每個 touched proof container 保留 raw values in `data-*` attributes（例如 `data-provider-call-attempted="false"`、`data-requires-confirmation="true"`）。
- `scripts/theater-route-b-session-ui-qa.mjs`
  - 更新 stage boundary QA 斷言，確認 visible copy 不含 raw `true/false`。
  - 同時檢查 raw values 仍保留在 data markers，避免把 proof 移除。
- Screenshots refreshed under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`; targeted HUD proof added:
  - `route-b-session-stage-game-chat-hud-advisor-copy-desktop.png`.

## Validation
- `pnpm exec tsc --noEmit --pretty false`：未通過，仍卡既有 `[ERR_PNPM_IGNORED_BUILDS]` (`@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`)。
- `pnpm lint:changed`：未通過，同上。
- `./node_modules/.bin/tsc --noEmit --pretty false`：PASS。
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`：PASS，linted 2 changed files。
- `node --check scripts/theater-route-b-session-ui-qa.mjs`：PASS。
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs | tail -n 24`：PASS。
- Targeted browser proof (`localhost:3100`)：PASS，HUD popover visible text has no raw booleans and data markers keep raw proof.
- Full Route B session UI QA: `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`：PASS (`exit=0`), final usage check `before=6 after=6`.

## DB / Prisma
- No schema change; Prisma validate/generate not required.
- Browser QA created demo/test Route B sessions and test turns/reviews as authorized; no provider candidate call, no confirmed CRM fact write, no fake `AiUsageLog`.

## NANDA Alignment
- No AI module, AI route, manifest, registry status, provider adapter, or external registration changed.
- This loop strengthens least-disclosure presentation: verification values remain internal data markers while advisor-facing UI avoids raw provider/proof booleans.
- Theater capability remains `internal-only`.

## Next Suggested Slice
- Continue the same presenter-only pattern in deeper source/next-turn/compliance/red-line proof popovers that still intentionally show boolean values, one proof family at a time.
- Push skipped per user instruction.
