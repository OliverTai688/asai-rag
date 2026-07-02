# 2026-07-03 Theater Legacy Header Controls Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by reducing visible card/chip clusters into icon-led controls, popovers, and focused work surfaces.
- Recent loops simplified the legacy side rail, chat chrome, and composer dock. This loop moves to the legacy session header, so it is not another composer/footer pass.
- Acceptance anchor: legacy theater keeps the client name, tension live signal, persona/difficulty/status metadata, disabled score guard, score action, completed state, and desktop/mobile no-overflow proof while reducing header badges and text CTA.

## Scope completed
- Used a read-only subAgent to inspect the legacy header contract, score action disabled rules, tooltip/popover expectations, and QA gaps.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced visible difficulty/status badges and persona line with one `LegacyHeaderMetaPopover`.
  - Kept safe header metadata in the popover: persona label/style, difficulty, and active/completed status.
  - Kept tension as the only visible live header signal.
  - Replaced the text `結束並評分` button with an icon-only trophy action using the same `handleEndSimulation` handler.
  - Preserved native disabled semantics for score action: disabled before any turn, disabled during typing/scoring, hidden after completion.
  - Added stable `data-theater-legacy-header*` and `data-theater-legacy-score-action` markers.
- Updated `scripts/theater-legacy-side-rail-qa.mjs`.
  - Added header metadata popover checks.
  - Added actual persona/difficulty value checks for the legacy demo fixture.
  - Added score action icon-only, disabled-before-turn, enabled-after-turn, completed-hidden, and completed-status checks.
  - Kept existing chat, composer, side rail, typing, completion, and no-overflow proof.
- Updated desktop/mobile screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail/`.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for Prisma/sharp/msw/unrs-resolver.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `./node_modules/.bin/eslint scripts/theater-legacy-side-rail-qa.mjs` - pass.
- `node --check scripts/theater-legacy-side-rail-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser proof
- Local server: `http://127.0.0.1:3100`, launched with `./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`.
- `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/theater-legacy-side-rail-qa.mjs` - pass.
- Covered desktop and mobile:
  - header metadata is collapsed behind an icon with `aria-label="演練資訊"`;
  - header popover keeps persona, actual persona value, difficulty value, active status, and completed status after scoring;
  - header keeps tension as visible live signal;
  - score action is icon-only, accessible as `結束並評分`, disabled before any turn, enabled after one turn, and hidden after completion;
  - proof stays out of Route B and Quickstart surfaces;
  - existing chat surface, empty state, composer dock, side rail, typing state, completion strip, score rows, and no-horizontal-overflow checks still pass.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none.
- Provider calls: none; QA intercepts `/api/ai/theater` and `/api/ai/theater/score` with deterministic browser-local responses.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is UI-only legacy theater session simplification plus internal proof harness expansion.
- Theater remains internal-only for this work; no external registry claim or public discovery endpoint was added.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Local pnpm commands still fail before execution due the ignored-builds dependency-status guard; local binary fallbacks remain required.
- Next UI entry: continue reducing adjacent AI workbench settings/action clusters, or consolidate any remaining Route B/legacy transition controls into popovers/sheets with browser proof.
