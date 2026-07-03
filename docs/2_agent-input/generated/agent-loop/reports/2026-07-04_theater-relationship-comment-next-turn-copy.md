# 2026-07-04 Theater Relationship / Comment / Next-turn Copy Loop

## Strategic review

- 主目標：延續劇場 Route B 與相鄰 AI 工作台的介面簡化，讓關係圖、聊天室、comment mode 的可見語言都像顧問工作台，而不是工程 proof console。
- 最近脈絡：前幾輪已收斂 source browser、review / compliance proof、stage header provider copy；本輪接著處理同一 session 內仍殘留的 relationship evidence、comment boundary、source/context/next-turn browser 英文與 raw field labels。
- 本輪不是文件整理：實作修改 `src/app/(dashboard)/theater/[sessionId]/page.tsx` 與 Route B session QA script，並新增 targeted mobile browser screenshots。
- Acceptance anchor：ACC-003 modern minimal page acceptance + Route B session UI proof script，聚焦「icon popover、card-free browser surface、comment mode 可注記情境、visible copy least-disclosure」。

## Subagent

- Tesla performed a read-only scan and found remaining visible copy risks in source/context/next-turn browsers plus already-started relationship evidence labels.
- This loop integrated the scan by completing relationship evidence / comment boundary copy and also localizing the nearby source/context/next-turn browser labels.

## Implementation

- `關係證據` popover:
  - `Relationship Evidence`, `factStatus`, `visibilityScope`, `sources`, `mode=stage` no longer render as visible copy.
  - Added advisor-facing labels: `關係佐證`, `確認狀態`, `可見範圍`, `來源`, `模式`, `舞台`.
- Chat/comment proof popovers:
  - Empty group lane, saved comment row, advisor settings, and comment settings now show `AI 呼叫嘗試`, `回覆紀錄`, `需顧問確認`, `寫入 CRM 事實` instead of raw camelCase fields.
  - Comment settings visible and aria copy changed from `Comment Settings / Comment mode / Route B comment` to zh-TW advisor copy.
- Source/context/next-turn browser copy:
  - `Source Browser`, `Context Browser`, `Next-turn Browser`, `Preview Boundary`, `Status`, `Scope`, `present`, `none`, `補問 preview`, and `scope rule` were localized in the touched Route B surfaces.
  - Existing data attributes and provider/visibility fields remain unchanged for QA and contract proof.
- QA script now asserts the localized labels and adds negative assertions against the old raw strings.

## Validation

- `node --check scripts/theater-route-b-session-ui-qa.mjs` - passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `git diff --check` - passed.
- `pnpm exec tsc --noEmit --pretty false` - blocked by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` - blocked by the same existing `[ERR_PNPM_IGNORED_BUILDS]`.
- `./node_modules/.bin/tsc --noEmit --pretty false` - passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - passed for 2 changed files.
- Targeted mobile browser proof - passed with demo header on the seeded Route B session.

## Browser evidence

- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-stage-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-relationship-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-next-turn-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-comment-settings-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-comment-boundary-mobile.png`

## DB / provider boundary

- No schema, migration, API route, provider, scoring, or Theater enum changes.
- Targeted browser proof only read the seeded demo Route B session and opened existing UI popovers; next-turn preview used the existing guarded preview route and did not fake provider success.
- No fake `AiUsageLog` was written or claimed.

## NANDA alignment

- This slice improves least-disclosure by moving raw proof identifiers out of visible advisor UI while preserving stable protocol-neutral data markers for internal verification.
- AgentFacts / registry state remains internal-only; no discovery endpoint, external registry, provider adapter, or cross-org agent access changed.
- Next useful slice: continue converting remaining Route B review/red-line raw enum values that are still intentionally covered by existing negative-regex tests into advisor labels where they are visible.

## Issue question

- 無新增人工決策問題。

## Git / push

- 本輪預計本地 commit；依 2026-06-20 使用者指示，push skipped。
