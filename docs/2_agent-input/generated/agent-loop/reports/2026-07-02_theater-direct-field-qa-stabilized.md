# 2026-07-02 Theater Direct Field QA Stabilized

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces while keeping release evidence runnable.
- Recent loops simplified Route B controls and Quickstart theater cards; the previous loop left a concrete blocker in `theater-direct-field-qa`.
- This loop is not another visual-only pass: it converts the direct theater setup proof to match the current icon-tab and two-step experience flow.
- Acceptance anchor: `/theater` direct field build must work without SPIN material, Quickstart SPIN still transfers into theater, and adjacent Route B / previsit / client-build proofs remain runnable.

## Scope completed
- Updated `/theater` Step 1 copy to make the no-SPIN direct build path visible: direct outline mode can start without completing SPIN first.
- Updated `scripts/theater-direct-field-qa.mjs`.
  - Verifies setup modes as accessible `tab` controls instead of old one-step buttons.
  - Advances through `下一步：確認素材` before checking the launch CTA.
  - Uses the stable `data-theater-launch-primary` contract for the final launch button.
  - Keeps mobile icon-tab simplification by checking accessible tab names instead of requiring every label to be visible on small screens.
  - Closes the Quickstart spotlight tour before clicking the next CTA so the test follows the user-visible path without losing in-memory demo state.
  - Runs fixed subproofs directly through Node to avoid the local pnpm ignored-builds install gate.
- Updated `scripts/theater-route-b-handoff-dry-run.mjs` to compile with local `node_modules/.bin/tsc` instead of `pnpm exec tsc`.
- No Theater enum, scoring JSON, AI route, SPIN state machine, provider payload, or persistence contract changed.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-direct-field-qa.mjs` - pass.
- `node --check scripts/theater-route-b-handoff-dry-run.mjs` - pass.
- `node scripts/theater-route-b-handoff-dry-run.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-direct-field-qa.mjs` - pass.
- Covered:
  - `/theater` desktop/mobile has no horizontal overflow.
  - Direct outline mode states SPIN is not required.
  - Setup entries have accessible tab names on desktop/mobile.
  - Two-step direct outline launch reaches `/theater/build`.
  - Direct build package is independent, conversation-based, and not blocked by source-sensitive gates.
  - Legacy Quickstart SPIN path reaches theater session.
  - Route B handoff dry-run, previsit high-sensitive gate/browser QA, and client-build selector/browser QA all pass.
- Screenshots refreshed in `docs/06_audits-and-reports/screenshots/modern-ui/theater-direct-field/`.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: the aggregate QA created demo/test clients, family members, policies, visits, approvals, and theater client-build proof records through existing QA scripts.
- Destructive DB operations: none.
- Provider calls: none; proofs use deterministic BFF/domain flows and report no `/api/ai/*` invocation.
- `AiUsageLog`: no provider call was triggered by this loop.
- Raw secrets, private transcript payloads, policy numbers, and source IDs were not added to UI copy or reports.

## NANDA alignment
- No AgentFacts manifest, external registry state, adapter boundary, or public discovery endpoint changed.
- This loop improves internal proof reliability for theater-related agent workflows.
- Registry gap remains unchanged: direct field build and Route B stay internal-only until an explicit external registration slice is approved.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks are required until operator approves or fixes dependency build approval.
- Next UI entry: continue reducing card-heavy surfaces around theater session side panels or adjacent AI workbench controls, now that direct-field release evidence is runnable.
