# 2026-07-03 Route B Next-Turn Source Rails

## Strategic Review Gate
- 主目標：延續使用者要求的劇場模式 UI 簡化，避免多卡片區域，讓 Route B session 的 next-turn source 與來源證據改用 icon tab、popover/sheet 內 rail/list 結構。
- 最近三輪已完成 theater build workspace rail、source-review bands、package sheet rails；本輪不重做 build flow，而是回到 `/theater/[sessionId]` 的 session runtime，處理 next-turn 來源與相鄰 source browser 的剩餘 card shell。
- Acceptance anchor：`/theater/[sessionId]` next-turn 來源 view、source evidence browser、meeting/family/edge source rails 必須保留 no-provider / no fake AiUsageLog / no confirmed CRM write 邊界，且桌機/手機 browser proof 無水平 overflow。

## Completed Slice
- `RouteBNextTurnMeetingSignalRuntimeGroundingPanel`、`RouteBNextTurnRelationshipEdgeShadowRuntimeGroundingPanel`、`RouteBNextTurnFamilyProfileRuntimeGroundingPanel` 從 rounded bordered mini-card 改成 `border-y` / `divide-y` rails。
- next-turn source 的 no-draft、empty runtime grounding、error fallback 都改成 card-free rail，新增 `data-route-b-next-turn-runtime-grounding-empty-card-free` marker。
- `RouteBSourceEvidenceBrowser` 外殼由 rounded card 改成 `border-y` band，新增 `data-route-b-source-browser-card-free` marker。
- `scripts/theater-route-b-next-turn-ui-contract-qa.mjs` 新增 source-slice strict guard，拒絕 runtime grounding panel 內的 `rounded-*`、`shadow-*`、`bg-paper/bg-card` mini-card fragments。
- `scripts/theater-route-b-session-ui-qa.mjs` 新增 desktop/mobile browser checks：next-turn source rail、runtime row markers、source browser card-free band、meeting/family/edge mini-card shell absence。
- `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` 同步新的 proof labels，並對齊既有 comment/observe wording。

## SubAgent
- Read-only subAgent `019f24d8-0130-7631-96ed-9c21e64536d1` 建議本輪聚焦 `RouteBSourceEvidenceBrowser` shell 與 next-turn runtime grounding panels，不碰 Route B store、API、scoring JSON 或 provider append contract。
- 採納：本輪只改 session UI 與 QA proof，保留 `/api/ai/theater`、Route B session creation、provider candidate append 行為不動。

## Validation
- PASS: `node --check scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node --check scripts/theater-route-b-session-ui-qa.mjs`
- PASS: `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `node scripts/theater-route-b-next-turn-ui-contract-qa.mjs`
- PASS: `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile next-turn source view renders runtime grounding rail.
  - desktop/mobile next-turn runtime source view avoids mini-card shells and horizontal overflow.
  - desktop/mobile source browser shell is a card-free `border-y` band.
  - desktop/mobile meeting signal, family profile, and edge shadow source views avoid pill clusters and mini-card shells.
  - no fake `AiUsageLog`: before=6, after=6.
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-next-turn-ui-contract-qa.mjs scripts/theater-route-b-session-ui-qa.mjs scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`
- PASS: `git diff --check`
- EXPECTED BLOCKER: `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still stop before execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`. Direct binary fallback gates above passed.

## Screenshots
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-signal-rows-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-signal-rows-mobile.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-rows-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-rows-mobile.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-rails-desktop.png`
- Updated: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-rails-mobile.png`

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate needed.
- Browser proof creates demo/test Route B sessions and seeds group/private comment turns through existing QA setup only.
- No provider calls and no fake `AiUsageLog`; session create remains no-provider and proof confirms `AiUsageLog` count unchanged.
- No confirmed CRM fact write and no raw provider payload rendering added.

## NANDA Alignment
- No AI route, manifest, adapter, registry endpoint, or external access changed.
- This is UI-only internal Route B session simplification; registry readiness remains internal-only and unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.

## Issue Question
- No new operator decision needed. Existing pnpm ignored-builds approval remains the only recurring local tool blocker.

## Next Recommended Entry
- Continue the same card-free language into the next remaining Route B session shell: the next-turn browser outer frame or provider candidate controls, while preserving `AiUsageLog` proof and manual confirmation gates.
