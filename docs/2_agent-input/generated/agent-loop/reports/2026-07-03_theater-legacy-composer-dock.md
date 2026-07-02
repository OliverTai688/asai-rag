# 2026-07-03 Theater Legacy Composer Dock Simplification

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by removing stacked card regions and replacing them with icon-led, low-noise experience structures.
- Recent loops simplified the legacy side rail and chat chrome. This loop moves to the adjacent composer/footer so the playable theater conversation feels more like a compact game chat workspace instead of another form card.
- Acceptance anchor: legacy theater still supports textarea input, Enter submit, Shift+Enter line breaks, disabled empty-send state, typing state, scoring, and completed-session hiding, while the composer becomes a card-free command dock.

## Scope completed
- Used a read-only subAgent to inspect the legacy composer contract, required ARIA labels, submit semantics, Enter/Shift+Enter behavior, disabled guards, and QA gaps.
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Replaced the thick `bg-paper p-3` composer footer with a card-free `bg-background` form surface.
  - Replaced the boxed rounded textarea with an unboxed input inside a flat `border-y` command dock.
  - Removed visible keyboard shortcut copy from the placeholder and moved it into `sr-only` assistive text.
  - Kept the send affordance icon-only with a tooltip and true native disabled submit semantics via Base UI `render`.
  - Added stable `data-theater-legacy-composer-*` markers for the form, dock, input, and send control.
- Updated `scripts/theater-legacy-side-rail-qa.mjs`.
  - Added composer card-free marker checks.
  - Added input/send count checks.
  - Added empty-send disabled and filled-send enabled checks.
  - Switched the turn submission proof from click to Enter key submission.
  - Added completed-session proof that the send control disappears with the reply input.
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
  - legacy chat surface, empty state, side rail, typing state, completion state, and composer dock all declare card-free structure;
  - composer form avoids rounded card styling;
  - composer dock uses a flat `border-y` command strip;
  - composer input is unboxed and keeps hidden keyboard help for assistive tech;
  - composer placeholder no longer exposes visible shortcut instructions;
  - icon-only send control keeps `aria-label`, is disabled before text entry, enables after text entry, and submits by Enter;
  - typing row appears during provider delay and clears after the mocked response;
  - completion strip appears after scoring, hides the reply input and send control, and the scored side rail still has no horizontal overflow.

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
- Next UI entry: continue reducing theater/action affordances that still read as standalone panels, or shift to the adjacent AI workbench composer/settings popovers for the same icon-first simplification pattern.
