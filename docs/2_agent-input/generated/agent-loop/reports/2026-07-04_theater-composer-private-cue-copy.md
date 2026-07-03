# 2026-07-04 Theater Composer / Private Cue Copy Loop

## Strategic review

- 主目標：延續劇場 Route B 與相鄰 AI 工作台的介面簡化，讓劇場模式更像關係圖加聊天室的操作介面，並讓 comment mode 明確成為可注記情境的流程。
- 最近脈絡：前幾輪已收斂 stage header、relationship evidence、source/context/next-turn browser 與 comment boundary 的 raw proof copy；本輪處理同一 Route B session 中仍殘留的 composer、private lane、character popover、HUD boundary 與 advisor settings 英文。
- 本輪不是重複文件整理：實作修改 Route B session UI 與 browser QA script，並新增 targeted mobile screenshots 驗證 visible copy 不再暴露舊英文標籤。
- Acceptance anchor：ACC-003 modern minimal page acceptance + Route B session UI proof script，聚焦 icon/popover/sheet/tabs 收斂、card-free surface、comment mode 情境注記、visible copy least-disclosure。

## Subagent

- Euclid performed a read-only scan of the Route B session surface and QA coverage.
- It identified the highest-signal safe slice as composer/private cue microcopy: `Comment`, `Comment 注記`, `Private cue`, `Speak Settings`, `Characters`, `Chat Boundary`, and the raw HUD proof label.
- This loop implemented that slice and left the larger review/compliance raw enum cleanup as a next candidate.

## Implementation

- Composer / comment mode:
  - `Comment` and `Comment 注記` are no longer used as visible mode labels.
  - The composer mode now uses `情境注記`, matching the requested comment-mode mental model.
- HUD boundary popover:
  - Replaced `Route B game chat HUD boundary proof` with `Route B 聊天邊界證明`.
  - Replaced `Chat Boundary` with `聊天邊界`.
- Character and private-lane popovers:
  - Replaced `Characters` with `角色清單`.
  - Replaced `Private cue` with `私聊提示`.
- Advisor composer settings:
  - Replaced `Speak Settings` with `發話設定`.
- QA script now asserts the localized labels and adds negative assertions against the old English or hybrid labels.

## Validation

- `pnpm exec tsc --noEmit --pretty false` - blocked by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` - blocked by the same existing `[ERR_PNPM_IGNORED_BUILDS]`.
- `./node_modules/.bin/tsc --noEmit --pretty false` - passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - passed for 2 changed files.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `git diff --check` - passed.
- Targeted mobile browser proof - passed with demo auth header on the seeded Route B session.

## Browser evidence

- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-hud-boundary-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-private-cue-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-character-popover-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-advisor-settings-mobile.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-comment-tab-mobile.png`

## DB / provider boundary

- No schema, Prisma, migration, API route, provider, scoring, Theater enum, or persistence contract changes.
- Browser proof only read the seeded demo Route B session and opened existing UI popovers/tabs.
- No provider success was faked, and no fake `AiUsageLog` was written or claimed.

## NANDA alignment

- This slice improves least-disclosure by moving raw or English proof labels out of the visible advisor UI while preserving internal QA coverage.
- AgentFacts / registry state remains internal-only; no discovery endpoint, external registry, provider adapter, or cross-org agent access changed.
- Next useful slice: review/compliance proof copy can continue converting visible raw enum values into advisor labels while keeping protocol-neutral data markers intact.

## Issue question

- 無新增人工決策問題。

## Git / push

- 本輪預計本地 commit；依 2026-06-20 使用者指示，push skipped。
