# 2026-07-04 Theater Review / Compliance Advisor Copy Loop

## Strategic review

- 主目標：延續劇場 Route B 與相鄰 AI 工作台的介面簡化，讓進階 sheet 裡的質化回顧、紅線與候選 proof 像顧問工作台，而不是 raw contract console。
- 最近脈絡：前輪已收斂 composer/private cue；Hypatia read-only scan 指出下一個安全切片是 review/compliance presenter copy，尤其 `Review Browser`、`Session Review`、`Perspective Proof`、`move/risk`、`sceneState/sourceGrounding` 與候選 enum/source labels。
- 本輪不是文件整理：實作修改 Route B session presenter 與 session UI QA script，並新增 targeted desktop browser screenshots。
- Acceptance anchor：ACC-003 modern minimal page acceptance + Route B session UI proof script，聚焦 icon popover、sheet/tabs 收斂、visible copy least-disclosure、raw proof only in data markers。

## Subagent

- Hypatia performed a read-only inspection of Route B review/compliance surfaces and QA coverage.
- It recommended a presenter-only slice: localize review headings, perspective labels, feedback source values, red-line proof enum values, compliance candidate values, and evidence row labels while leaving API payloads/data attributes intact.
- This loop integrated that recommendation without changing domain builders, API routes, provider/scoring logic, Theater enums, or AiUsageLog policy.

## Implementation

- Review browser copy:
  - `Review Browser` -> `回顧工作台`.
  - `Session Review` -> `演練回顧`.
  - `CRM confirmed fact` wording -> `CRM 確認事實`.
  - `Perspective Proof` -> `視角佐證`.
  - `move` / `risk` labels -> `顧問下一步` / `風險與未知`.
- Feedback boundary proof:
  - Visible values now show `已採用` / `未採用` instead of `sceneState.redLineActionState`, `scene.sourceGrounding.relationshipEdgeShadow`, or `scene.sourceGrounding.familyProfiles`.
  - Raw source paths remain in `data-route-b-feedback-*` attributes for internal proof.
- Red-line and compliance candidate proof:
  - Added presenter helpers for red-line action state, status, severity, detection mode, evidence policy, reason code, compliance rule, source surface, and candidate summary.
  - Visible enum/rule/reason values now read as `觀察清單`, `嚴重`, `即時提示`, `升級審閱`, `已要求升級審閱`, `保費代墊`, etc.
  - Raw enum/source values remain in scoped `data-*` markers.
- Compliance evidence rows:
  - `red-line-finding`, `advisor-action-context`, `safe-evidence-basis` are now visible as `紅線項目`, `顧問處置`, `安全佐證`.
  - Raw evidence kind/source remains in `data-route-b-compliance-candidate-evidence-*` attributes.
- QA script now asserts localized visible copy and raw proof retention in data attributes only.

## Validation

- `pnpm exec tsc --noEmit --pretty false` - blocked by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` - blocked by the same existing `[ERR_PNPM_IGNORED_BUILDS]`.
- `./node_modules/.bin/tsc --noEmit --pretty false` - passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - passed for 2 changed files.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `git diff --check` - passed.
- Targeted desktop browser proof - passed using system Chrome with the existing dev auth header, after opening the Route B `進階` sheet.

## Browser evidence

- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-feedback-boundary-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-feedback-perspective-desktop.png`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-copy-proof-compliance-candidate-desktop.png`

## DB / provider boundary

- No schema, Prisma, migration, API route, provider, scoring, Theater enum, or persistence contract changes.
- Browser proof created non-destructive demo Route B sessions and read/wrote only existing dev/test Route B proof endpoints.
- No provider success was faked, and no fake `AiUsageLog` was written or claimed.

## NANDA alignment

- This slice improves least-disclosure by keeping raw contract IDs, enum values, and source paths out of visible advisor UI while preserving machine-verifiable markers for internal QA.
- AgentFacts / registry state remains internal-only; no discovery endpoint, external registry, provider adapter, or cross-org agent access changed.
- Next useful slice: continue on the same presenter-only path for any remaining advanced provider/context proof labels, or add a shorter reusable targeted QA command for review/compliance copy.

## Issue question

- 無新增人工決策問題。

## Git / push

- 本輪預計本地 commit；依 2026-06-20 使用者指示，push skipped。
