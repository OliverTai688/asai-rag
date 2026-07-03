# 2026-07-03 — Assistant mobile overlay

## Scope
- Automation heartbeat `10`; user direction remains: simplify theater and adjacent AI workbench surfaces, avoid multiple card regions, and use icons / popovers / sheets / tabs / flow structure.
- Selected slice: adjacent AI workbench mobile behavior in `src/components/assistant/global-assistant.tsx`.
- Strategic gate: continue the previous assistant history-popover slice by turning the mobile assistant from a normal-flow rail into an overlay sheet, so dashboard content is not squeezed on narrow viewports.

## SubAgent / Design Input
- Used read-only subAgent `Nietzsche` to inspect the assistant mobile layout risk and recommend a bounded implementation.
- Recommendation used: keep `<GlobalAssistant />` in the dashboard shell, avoid duplicating state with a second Sheet component, and make the root responsive via CSS/markers only.
- SubAgent made no file edits and advised preserving assistant store/API, sidebar trigger markers, and all existing assistant QA markers.
- Browser skill instructions were read before browser QA work; repo browser proof used the existing Playwright QA script.

## Changes
- Converted the assistant panel to a responsive surface:
  - desktop remains the existing left `lg:w-80` rail;
  - mobile becomes a fixed right-side overlay with `max-lg:right-0`, `max-lg:h-[100dvh]`, and `max-lg:w-[min(100vw,22rem)]`.
- Added a flat mobile backdrop for click-to-close:
  - `data-global-assistant-mobile-backdrop="true"`;
  - `data-global-assistant-mobile-backdrop-card-free="true"`.
- Added explicit responsive markers:
  - `data-global-assistant-panel-state={isPanelOpen ? "open" : "closed"}`;
  - `data-global-assistant-responsive-surface="mobile-overlay desktop-rail"`;
  - retained `data-global-assistant-mobile-surface="overlay"`.
- Changed the assistant inner wrapper from a fixed mobile minimum width to `min-w-0 w-full lg:min-w-[20rem]`, preventing mobile overflow/compression.
- Extended `scripts/assistant-workbench-entry-qa.mjs` to assert:
  - mobile assistant opens as a fixed overlay sheet after transition completes;
  - dashboard `main` width stays unchanged behind the overlay;
  - mobile backdrop is card-free;
  - desktop does not show the mobile backdrop;
  - existing popover, command dock, no-overflow, and no `/api/ai/chat` proof remain green.

## Validation
- Official `pnpm exec tsc --noEmit --pretty false` attempted and blocked before tsc by `ERR_PNPM_IGNORED_BUILDS` for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- Official `pnpm lint:changed` attempted and blocked by the same pnpm ignored-builds gate.
- Fallback TypeScript passed: `./node_modules/.bin/tsc --noEmit --pretty false`.
- Fallback changed lint passed: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`.
- `node --check scripts/assistant-workbench-entry-qa.mjs` passed.
- `git diff --check` passed.
- Browser proof passed:
  - `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/assistant-workbench-entry-qa.mjs`
  - desktop assistant rail/card-free checks: pass.
  - mobile overlay computed style: fixed, full-height, right-aligned, within viewport: pass.
  - mobile dashboard main width unchanged before/after assistant open: pass.
  - mobile backdrop card-free: pass.
  - desktop/mobile popovers, command dock, input, no-overflow: pass.
  - proof did not call `/api/ai/chat`.

## Evidence
- Desktop screenshot: `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-entry-desktop.png`
- Mobile screenshot: `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-entry-mobile.png`
- Dev server used for proof: `http://localhost:3100`, stopped after QA.

## DB / Prisma / Provider
- No Prisma schema changes.
- No `prisma db push`, migration, or generated client edits.
- No DB writes in this proof.
- No provider call was triggered; `/api/ai/chat` request count stayed `0`.
- `AiUsageLog` unchanged by design because this was a no-provider UI/browser proof.

## NANDA Alignment
- No external registry publication.
- No AgentFacts manifest or protocol boundary changed.
- This UI slice preserves least disclosure and internal-only assistant behavior: no raw provider payloads, no private transcript export, no cross-org access, and no provider call without usage logging.

## Blockers
- Official pnpm commands remain blocked by the `pnpm approve-builds` requirement.
- Push skipped by user instruction from 2026-06-20.

## Next Recommended Loop
- If continuing adjacent AI workbench polish, the next safe slice is keyboard/focus polish for the mobile overlay: focus return to the sidebar/FAB trigger after close, without changing assistant state or routes.
- If returning to theater, keep polishing a narrow Route B chrome element with existing session QA rather than touching provider/runtime logic.

## Git
- Start status: branch `codex/asai-lv3-automation`, clean and ahead of origin by 295.
- Local commit will be created after this report; push remains skipped.
