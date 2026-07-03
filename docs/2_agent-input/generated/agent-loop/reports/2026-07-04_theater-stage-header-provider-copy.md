# 2026-07-04 Theater Stage Header Provider Copy

## Strategic review

- Primary goal: keep simplifying the Route B theater and adjacent AI workbench so the default view reads as an advisor game/chat workspace, not a debug console.
- Recent loops removed visible engineering/status copy from red-line selectors, feedback status rails, and source browser evidence.
- This loop used Carver/Lagrange subagent review to target the next small visible leak: the Route B stage header rail and summary title still exposed the raw provider state `guarded-disabled`.
- Acceptance target: `ACC-003` minimal UI rules and Route B session QA for card-free header, icon popover summary, no horizontal overflow, no fake `AiUsageLog`, and least-disclosure provider proof.

## Subagent

- Lagrange performed a read-only verification pass.
- It confirmed the correct scope: keep `data-route-b-stage-header-provider="guarded-disabled"` as proof, but remove raw `guarded-disabled` from visible header rail and summary title.
- It also recommended adding static reconcile coverage for the raw provider data marker and advisor-copy markers.

## Implementation

- Replaced visible stage header provider copy:
  - `guarded-disabled` -> `provider 保護中`.
  - `Route B guarded-disabled` -> `Route B provider 保護中`.
- Added stable advisor-copy markers:
  - `data-route-b-stage-header-provider-copy="advisor"`.
  - `data-route-b-stage-header-summary-title-copy="advisor"`.
- Kept raw provider state only in `data-route-b-stage-header-provider="guarded-disabled"` for QA/provider proof.
- Reworded the advanced provider guard strip from `Provider 仍維持 guarded-disabled` to `Provider 仍在保護模式`.
- Replaced the stage summary metric label `edge` with `線索`.
- Updated browser QA to assert:
  - raw provider state remains in data proof,
  - default visible text does not include `guarded-disabled`,
  - header rail and summary popover use advisor-facing copy,
  - summary popover no longer shows raw provider state.
- Updated static reconciliation to require the new markers and QA labels.

## Validation

- `node --check scripts/theater-route-b-session-ui-qa.mjs` - passed.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `pnpm exec tsc --noEmit --pretty false` - blocked by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` - blocked by the same existing `[ERR_PNPM_IGNORED_BUILDS]`.
- `./node_modules/.bin/tsc --noEmit --pretty false` - passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - passed for 3 changed source/script files.
- `git diff --check` - passed.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - passed across desktop and mobile.

## Browser evidence

- Refreshed Route B session QA screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.
- Key screenshots:
  - `route-b-session-stage-header-summary-desktop.png`
  - `route-b-session-stage-header-summary-mobile.png`
- Manual screenshot review confirmed the header rail and summary popover show `provider 保護中`, not raw `guarded-disabled`.

## DB and provider boundary

- No schema, Prisma, migration, API route, provider, scoring, state machine, or persistence contract changes.
- Browser QA created non-destructive Route B demo proof data through existing local/dev API paths.
- Provider remained guarded-disabled, and QA confirmed no fake `AiUsageLog` was written.

## NANDA alignment

- No AgentFacts manifest, registry, or provider adapter changed.
- This slice improves least-disclosure: the raw provider state remains available to internal proof markers, while visible advisor UI uses human-facing copy.
- Registry readiness remains internal-only for this theater workflow.

## Next recommended loop

- Continue the same theater simplification path by scanning adjacent provider/next-turn visible copy for English fallback labels such as `provider locked`, while preserving raw proof in data attributes or popovers.

Push skipped by user instruction.
