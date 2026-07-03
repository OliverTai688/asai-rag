# 2026-07-03 — Assistant mobile focus return

## Scope
- Automation heartbeat `10`; user direction remains: simplify theater and adjacent AI workbench surfaces, avoid multiple card regions, and use icons / popovers / sheets / tabs / flow structure.
- Selected slice: adjacent AI workbench mobile overlay keyboard/focus behavior.
- Strategic gate: continue the previous assistant mobile overlay slice by making the overlay keyboard-operable and focus-safe without adding a second Sheet/dialog implementation.

## SubAgent / Design Input
- Used read-only subAgent `Zeno` to inspect the focus and trigger boundary.
- Recommendation used: keep the implementation local to `GlobalAssistant`, add focus refs and Escape behavior, and add a tiny marker to the top-bar mobile menu trigger for reliable focus return.
- SubAgent made no file edits.

## Changes
- Added assistant focus management:
  - mobile overlay opening moves focus to the assistant close icon;
  - closing returns focus to the top-bar mobile menu trigger when the original sidebar drawer item is no longer usable;
  - desktop still prefers the original opener when available.
- Added Escape handling for mobile overlay:
  - Escape closes the assistant only when no assistant popover is open;
  - Escape still closes history/info/suggestion popovers without closing the whole workbench.
- Added markers:
  - `data-global-assistant-focus-managed="true"`;
  - `data-global-assistant-close="true"`;
  - `data-global-assistant-close-button="true"`;
  - `data-top-bar-mobile-menu-trigger="true"`.
- Extended `scripts/assistant-workbench-entry-qa.mjs` to prove:
  - mobile focus enters the assistant close icon after opening;
  - popover Escape keeps the workbench open;
  - final mobile Escape closes the overlay and returns focus to the top-bar menu trigger;
  - no `/api/ai/chat` request is made.

## Validation
- Official `pnpm exec tsc --noEmit --pretty false` attempted and blocked before tsc by `ERR_PNPM_IGNORED_BUILDS` for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- Official `pnpm lint:changed` attempted and blocked by the same pnpm ignored-builds gate.
- Fallback TypeScript passed: `./node_modules/.bin/tsc --noEmit --pretty false`.
- Fallback changed lint passed: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`.
- `node --check scripts/assistant-workbench-entry-qa.mjs` passed.
- `git diff --check` passed.
- Browser proof passed:
  - `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/assistant-workbench-entry-qa.mjs`
  - desktop assistant rail and popovers remained green.
  - mobile overlay fixed/right/full-height checks remained green.
  - mobile focus moved to close icon after open.
  - mobile Escape closed a popover without closing the workbench.
  - mobile Escape close returned focus to top-bar menu trigger.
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
- If continuing adjacent AI workbench polish, inspect whether the assistant overlay should trap Tab focus on mobile or whether current close/input flow is sufficient for this product surface.
- If returning to theater, use the existing Route B session QA to polish one narrow chrome/control surface at a time.

## Git
- Start status: branch `codex/asai-lv3-automation`, clean and ahead of origin by 296.
- Local commit will be created after this report; push remains skipped.
