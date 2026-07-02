# 2026-07-03 Assistant popover and tab rails

## Strategic review gate

- Main goal: continue the operator direction to remove stacked card regions and prefer icon, popover, tabs, sheet, and direct experience structures.
- Recent loops already simplified assistant command dock, assistant inner content, theater build rails, and Route B session wrappers. This loop avoids repeating those slices by tightening the still-card-like popover shells and tab rail inside the existing AI workbench.
- Acceptance anchor: `問誠問 AI` sidebar entry opens the assistant workbench without calling `/api/ai/chat`; info/suggestion context remains in icon popovers; assistant tabs stay keyboard/browser safe; desktop/mobile no horizontal overflow.
- This is an L2 UI/proof slice: code, browser proof, screenshots, report, and local commit.

## Completed

- Updated `src/components/assistant/global-assistant.tsx`.
  - Info popover now declares `data-global-assistant-info-popover-card-free="true"` and uses `rounded-none`, `shadow-none`, `ring-0`, and `[animation:none]`.
  - Suggestions popover now declares `data-global-assistant-suggestions-popover-card-free="true"` with the same card-free shell.
  - Assistant tab switcher now uses `TabsList variant="line"` with `data-global-assistant-tab-rail-card-free="true"`.
- Updated `scripts/assistant-workbench-entry-qa.mjs`.
  - Added source guard for assistant popover/tab card-free markers.
  - Added desktop/mobile browser checks for info popover shell, suggestions popover shell, tab rail class, nested Card absence, and zero-effective box shadow.

## SubAgent use

- Used read-only subAgent `019f24fb-18fa-7ee0-b573-7e5443b6cf5a` to inspect adjacent AI/theater workbench candidates.
- SubAgent recommended the next larger slice: merge AI Meeting Route B red-line / feedback / state-proposal panels into one tabbed theater context dock. This was recorded as next entry rather than mixed into this assistant popover slice.

## Validation

- `node --check scripts/assistant-workbench-entry-qa.mjs` passed.
- Browser QA passed: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 node scripts/assistant-workbench-entry-qa.mjs`.
  - desktop/mobile assistant info popover shell is card-free.
  - desktop/mobile assistant suggestions popover shell is card-free.
  - desktop/mobile assistant tab rail is card-free.
  - desktop/mobile no horizontal overflow.
  - proof does not call `/api/ai/chat`.
- Required `pnpm exec tsc --noEmit --pretty false` and `pnpm lint:changed` still fail before execution with `ERR_PNPM_IGNORED_BUILDS` for approved dependency build scripts (`@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`).
- Fallback gates passed: `./node_modules/.bin/tsc --noEmit --pretty false`, `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`, direct ESLint on touched files, and `git diff --check`.

## DB / provider boundary

- No schema or Prisma change.
- No DB writes.
- No provider call was attempted; browser QA intentionally stops before chat submission.
- No fake `AiUsageLog` and no confirmed CRM fact write path changed.

## NANDA alignment

- No AgentFacts manifest, registry state, provider adapter, or public discovery surface changed.
- Assistant remains `internal-only`; this loop strengthens least-disclosure UI proof around assistant workbench entry controls without changing capability claims.

## Evidence files

- Updated `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-entry-desktop.png`.
- Updated `docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry/assistant-workbench-entry-mobile.png`.

## Next recommended entry

- Implement the SubAgent-recommended AI Meeting Route B context dock: merge red-line, feedback advisor, and state proposal context panels into one tabbed card-free dock while preserving existing `data-testid` markers and the current source-boundary QA scripts.

## Git

- Push skipped by prior operator instruction.
