# 2026-07-03 Theater Source Boundary Proof Popovers

## Strategic review gate
- Main goal: continue simplifying Route B theater mode and the adjacent AI workbench by removing always-visible proof chrome and keeping source evidence readable as one focused browser.
- Recent loops collapsed selected-rule status proof and red-line workflow proof into icon popovers. This loop picked the next visible proof echo in the source browser: meeting signal, family profile, and relationship edge source boundary rails.
- Acceptance anchor: keep source summaries and compact row lists visible, while moving owner-scope/provider/write boundary proof behind card-free icon popovers.
- A read-only subagent reviewed the source panels and recommended stable `source-boundary-proof` markers, one icon rail per source panel, hidden boundary details before popover open, and preservation of no-provider/no-CRM-write fields inside the popover.

## Scope completed
- Updated `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
  - Moved meeting-signal boundary proof into `data-route-b-meeting-signal-source-boundary-proof-*` icon popover markers.
  - Moved family-profile boundary proof into `data-route-b-family-profile-source-boundary-proof-*` icon popover markers.
  - Moved relationship-edge boundary proof into `data-route-b-edge-shadow-source-boundary-proof-*` icon popover markers.
  - Removed the always-visible bottom boundary metric rails from the three source panels.
  - Kept source summaries, source type rail, row lists, fact/status/source metrics, and narrator questions visible.
- Updated `scripts/theater-route-b-session-ui-qa.mjs`.
  - Verifies each source panel has exactly one source boundary proof icon rail.
  - Verifies boundary fields are hidden until the popover opens.
  - Opens meeting/family/edge boundary popovers and checks card-free shell, no nested card chrome, no horizontal overflow, and no-provider/no-write values.
  - Saves new desktop/mobile source boundary proof screenshots.
- Updated `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.
  - Added required source markers for the three new icon rails and popovers.
  - Replaced stale visible-boundary assertions with hidden-until-popover QA markers.
- Read Next.js 16 local docs for Server/Client Components and `use client`. The route is already a client boundary, and this change only adds client-side popover UI inside that boundary.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` - pass.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - pass.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` plus `rg "FAIL"` check - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, using `next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - pass.
- Covered desktop/mobile Route B session stage, relationship map, group/private chat lanes, comment mode, next-turn workbench, source browser, feedback review, compliance review, and red-line browser.
- Source proof highlights:
  - Meeting signal source hides boundary proof until the icon popover opens.
  - Family profile source keeps only the summary rail visible, with detailed boundary proof in a card-free popover.
  - Relationship edge source keeps only visible row summary rails, with no-provider/write proof in a card-free popover.
  - Mobile checks passed for no pill clusters, no mini-card shells, and no horizontal overflow.
- New screenshots:
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-meeting-boundary-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-meeting-boundary-proof-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-boundary-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-family-boundary-proof-popover-mobile.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-boundary-proof-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-source-edge-boundary-proof-popover-mobile.png`

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: non-destructive demo/test Route B session proof records only, created by the existing QA script.
- Provider calls: none.
- `AiUsageLog`: theater usage log count stayed unchanged during browser QA.
- No theater enum, scoring JSON, store transition, provider contract, `/api/ai/theater`, `/api/theater/route-b/*`, or BFF behavior was changed.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This remains an internal-only presentation slice.
- Least-disclosure improved: source evidence still shows useful summaries and row-level facts, while provider/write/raw boundary proof is hidden until explicitly opened.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended entry: continue scanning the adjacent AI workbench for remaining always-visible proof grids, especially next-turn/provider source echoes, or do a whole source-browser density pass now that source boundary proof is consistently collapsed.
