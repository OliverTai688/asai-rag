# 2026-07-03 Dashboard AI Insight Rail

## Strategic review gate
- Main goal: continue simplifying theater mode and adjacent AI workbench surfaces by replacing persistent card clusters with icon-led rails, popovers, sheets, tabs, or focused workflows.
- Recent loops collapsed assistant heat insights and assistant workbench switching into card-free popovers. This loop applied the same pattern to the member dashboard's adjacent AI summary surface, which still sat as a visible right-column card.
- Acceptance anchor: the dashboard AI advisor summary should not be another card region; it should expose one primary signal inline and move the full signal list behind an icon popover, with DB-backed browser QA.

## Scope completed
- Updated `src/app/(dashboard)/dashboard/dashboard-page-client.tsx`.
  - Replaced the right-column `AI 顧問摘要` card with a flat `border-y` rail.
  - Kept one visible primary AI signal inline.
  - Moved the complete AI signal list into an icon-only `查看 AI 顧問摘要` popover.
  - Added stable markers: `data-dashboard-ai-insight-rail`, `data-dashboard-ai-insight-rail-card-free`, `data-dashboard-ai-insight-trigger`, `data-dashboard-ai-insight-popover`, `data-dashboard-ai-insight-popover-card-free`, `data-dashboard-ai-insight-list`, and `data-dashboard-ai-insight-row`.
- Updated `scripts/bff-dashboard-qa.mjs`.
  - Asserts the dashboard AI insight surface is a card-free rail.
  - Opens the AI insight popover on desktop and mobile.
  - Asserts the popover is card-free, non-rounded, non-shadow, and preserves route rows.
  - Saves dedicated desktop/mobile popover screenshots.
- Used read-only subAgent Noether for theater/assistant UI simplification scouting. It did not modify files. Its next recommended slice is `/theater` home build-mode summary mini-card -> inline rail + info popover.

## Validation
- `pnpm exec tsc --noEmit --pretty false` attempted, but blocked before TypeScript by pnpm ignored-builds for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`.
- `pnpm lint:changed` attempted, but blocked by the same pnpm ignored-builds guard; this run also emitted a Prisma bin creation warning before stopping.
- `./node_modules/.bin/tsc --noEmit --pretty false` - pass.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - pass.
- `node --check scripts/bff-dashboard-qa.mjs` - pass.
- `git diff --check` - pass.

## Browser / DB proof
- Local server: `http://localhost:3100`, launched with `PATH="$PWD/node_modules/.bin:$PATH" next dev --port 3100`.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/bff-dashboard-qa.mjs` - pass.
- Covered:
  - demo member and manager account preflight;
  - `GET /api/member/dashboard` unauth/member/manager checks;
  - dashboard API remains database-backed, member-scoped, no-store, request-id backed, and private-sentinel clean;
  - desktop/mobile `/dashboard` render with no horizontal overflow;
  - AI insight summary is a card-free rail;
  - AI insight details are behind an icon label;
  - AI insight popover is card-free and keeps route rows;
  - no provider route invoked.
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/lv3-member-dashboard-bff/2026-07-03-dashboard-ai-insight-popover-desktop.png`
  - `docs/06_audits-and-reports/screenshots/lv3-member-dashboard-bff/2026-07-03-dashboard-ai-insight-popover-mobile.png`
  - existing `2026-06-20-dashboard-bff-desktop.png` and `2026-06-20-dashboard-bff-mobile.png` refreshed by the full proof.

## DB / Prisma / provider boundary
- Prisma schema changes: none.
- DB writes: none; QA only read demo account/dashboard data.
- Provider calls: none.
- `AiUsageLog`: no provider call was triggered and no fake usage log was written.

## NANDA alignment
- No AgentFacts manifest or AI route changed.
- This is an internal-only AI workbench presentation slice. It improves least-noise discovery of advisor signals without exposing prompts, raw provider payloads, private transcripts, policy numbers, or external registry details.

## Git
- Push remains skipped by operator instruction.

## Remaining blockers / next entry
- Official pnpm commands still require operator dependency build approval before they can run directly.
- No new issue-question was added this loop.
- Next recommended UI entry from Noether: in `/theater` home, collapse the build-mode summary mini-card under the mode tabs into a flat inline rail plus icon info popover. Candidate files: `src/app/(dashboard)/theater/page.tsx` and `scripts/theater-home-mode-tabs-ui-qa.mjs`.
