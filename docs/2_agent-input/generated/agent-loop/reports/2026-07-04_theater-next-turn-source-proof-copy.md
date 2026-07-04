# 2026-07-04 — Theater Next-Turn Source Proof Copy

## Strategic review gate

- 主目標：延續 Route B 劇場模式「少卡片、用 icon / popover / tabs 收斂」的 UI 簡化，把低頻 proof popover 裡的 debug-oriented wording 收成顧問可讀語彙。
- 最近完成：provider proof、stage boundary、next-turn boundary、red-line / compliance proof、source / feedback proof 已完成 advisor-facing copy 與 `data-*` raw proof 分離。
- 本輪不是重複任務：這次只處理下一回合來源證明 popover，聚焦 `原始 / ID / 酬載` 等技術詞，不再改 source browser 或 feedback review。
- Acceptance item：Route B session UI QA 的 next-turn runtime source proof popover、card-free row list、no raw visible boolean、no debug boundary terms、no-fake-AiUsageLog。

## Completed

- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
  - 下一回合會議訊號來源邊界：`原始拜訪 ID` / `人物 ID` / `AI 原始酬載` 改為 `拜訪識別` / `人物識別` / `AI 內容保留`。
  - 下一回合關係候選來源邊界：`原始草稿關係` 改為 `草稿關係顯示`。
  - 下一回合人物脈絡來源邊界：`原始中繼資料` / `AI 原始酬載` 改為 `中繼資料顯示` / `AI 內容保留`。
  - Raw proof values 仍保留於 `data-*`，畫面只顯示顧問可讀語彙。
- `scripts/theater-route-b-session-ui-qa.mjs`
  - 新增 next-turn runtime source proof assertion：visible popover 不得出現 `原始`、`酬載`、`raw`、`payload`、`ID` 等 debug boundary terms。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
  - 同步新增 QA marker，讓 acceptance reconcile 覆蓋這個防回歸點。

## Validation

- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs && node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS `DEMO_QA_BASE_URL=http://localhost:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
  - Persisted session: `route_b_session_5b3dae6d8a884b7e87fa3d441af92fbf`
  - No fake AiUsageLog: `before=6 after=6`
  - Desktop/mobile next-turn runtime source proof passed the new no-debug-boundary-terms assertion.
- First browser QA attempt failed before UI assertions because the local dev server hit Prisma `Connection terminated unexpectedly` during long DB calls; the clean-server retry passed.
- Expected environment blocker:
  - `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before running because pnpm blocks ignored build scripts for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
  - Direct `tsc` and `lint-changed.mjs` fallback passed.

## DB / Prisma

- No schema changes; Prisma validate/generate not required.
- Browser QA used approved demo/test Route B writes only.
- No fake `AiUsageLog`, no provider-candidate call requirement, no confirmed CRM fact write.

## NANDA alignment

- No AI route, manifest, adapter, registry readiness state, or external registry behavior changed.
- This is a least-disclosure presenter-layer improvement: visible proof avoids debug/source-payload terminology while internal data markers preserve verifiable capability boundaries.
- Theater capability remains `internal-only`.

## Next suggested entry

- Continue with a narrow scan for remaining Route B debug wording outside proof popovers, especially aria labels or acceptance marker text that still mentions provider/debug terms in user-visible surfaces.
- Push skipped per user instruction.
