# 2026-07-02 Theater Composer Mode Dock

## Strategic review gate
- Main goal: continue simplifying Route B theater mode into one playable workspace, following the user direction to avoid multiple card regions and prefer icon controls, popovers, sheets, tabs, and flow structure.
- Recent loops collapsed source/review/red-line/context panels, runtime metrics, character/evidence popovers, family/edge source rows, and the group/private chat area.
- This loop is not another source-browser pass: it moves the theater mode switch from the page header into the composer dock, so conversation, observe, comment, next-turn preview, and provider-guard actions sit beside the actual writing workflow.
- Acceptance anchor: Route B session browser QA and ACC-006 reconciliation markers in `scripts/theater-route-b-session-ui-qa.mjs` and `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Removed the header-level `劇場模式` segmented control.
  - Added `data-route-b-composer-dock`, `data-route-b-mode-dock`, `data-route-b-mode-tabs`, and `data-route-b-composer-actions` markers.
  - Moved `對話模式`, `觀察模式`, and `Comment` into the composer dock as icon tabs.
  - Kept next-turn preview and disabled provider proof actions beside the mode tabs, rather than as another page-level action row.
  - Restored the Route B game-chat HUD as a compact inline metric rail inside the single lane browser, preserving the low-noise proof surface without reintroducing card stacks.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Added desktop/mobile proof that the composer renders a mode dock with three icon tabs.
  - Added proof that the dock keeps next-turn preview and provider proof as icon actions.
  - Added observe-mode and return-to-advisor-composer interaction proof.
  - Added mode-dock screenshots.
- Updated `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.
  - Added source and browser-QA reconciliation markers for the composer dock and mode tabs.

## SubAgent review
- Sartre reviewed the scoped diff read-only.
- It found the UI direction sound: mode tabs moved into the composer dock and next-turn/provider actions stayed in the same workflow area.
- It flagged two risks before final validation: action QA only checked button count, and stale HUD assertions would fail if the HUD stayed removed.
- Follow-up fixes: action QA now checks the real `下一回合預覽` and `待 provider proof` aria labels; the HUD was restored as a single inline metric rail.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but local pnpm dependency-status install is still blocked by ignored build scripts for Prisma/sharp/msw.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - pass.
- `DEMO_QA_BASE_URL=http://localhost:3000 node scripts/theater-route-b-session-ui-qa.mjs` - first run hit a transient session read timeout during page load; second run passed fully across desktop and mobile.
- `git diff --check` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- Diagnostic only: `DEMO_QA_BASE_URL=http://localhost:3000 node scripts/theater-route-b-persistence-qa.mjs` confirmed Route B create/read owner scope, but still has an unrelated red-line sentinel failure in the wider persistence suite.

## Browser proof
- Existing local server: `http://localhost:3000`.
- Browser QA created disposable Route B demo sessions and verified desktop/mobile views.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-mobile.png`
- Visual inspection confirmed the composer dock keeps the mode switch and workflow actions beside the input area, with no mobile horizontal overflow.

## DB / Prisma / provider boundary
- Prisma/schema changes: none.
- DB writes: disposable Route B demo sessions from browser QA only.
- Provider calls: none.
- `AiUsageLog`: unchanged during browser proof, `before=0 after=0`.
- CRM confirmed-fact writes: none.

## NANDA alignment
- No AgentFacts manifest, provider adapter, registry endpoint, or external access changed.
- This loop is an internal UI/control-flow simplification. Route B remains internal-only and guarded-disabled for provider actions in this proof.
- No raw provider payload, private transcript, source reference id, policy number, or external registry claim is exposed.

## Git / worktree note
- Start status showed unrelated meeting workspace/repository/API changes plus this theater slice.
- While finalizing, the worktree was already committed externally as `c9c9823 feat(theater): icon-toggle stage lanes and meeting workspace updates`, mixing the theater slice with meeting changes.
- I did not rewrite or revert that commit. This report is added separately so the loop still has a clean handoff artifact.

## Remaining blockers / next entry
- No blocker for this UI slice.
- Push remains skipped by operator instruction.
- Next suggested entry: continue collapsing any remaining secondary stage controls into icon popovers or the advanced sheet, while keeping the composer as the single action dock.
