# 2026-07-03 — Route B composer command row

## Scope
- Automation heartbeat `10`; user direction remains: simplify theater and adjacent AI workbench surfaces, avoid multiple card regions, and use icons / popovers / sheets / tabs / flow structure.
- Selected slice: Route B theater session bottom composer in `src/app/(dashboard)/theater/[sessionId]/page.tsx`.
- Strategic gate: return from meeting workspace to the user-requested theater surface and implement a narrow UI slice with browser proof.

## SubAgent / Design Input
- Used read-only subAgent `Goodall` to inspect theater session contracts and find the safest next UI simplification.
- Recommendation used: do not touch `RouteBStageGraph` nodes/canvas first because stage-map acceptance depends on it; flatten the Route B composer dock instead.
- SubAgent made no file edits and was closed.

## Changes
- Flattened `data-route-b-composer-dock` from a `bg-paper p-3` footer panel into a card-free command surface:
  - `data-route-b-composer-dock-card-free="true"`
  - `border-t border-hairline bg-background px-3 py-2`
- Rebuilt `RouteBAdvisorComposer` as an inline command row:
  - `data-route-b-advisor-composer-card-free="true"`
  - icon + metadata rail + transparent textarea + existing settings popover + send icon.
- Moved visibility/state-target metadata into the composer row so it reads like a single flow, not a second note panel.
- Added `dark:bg-transparent` / `dark:disabled:bg-transparent` to the advisor textarea so dark mode does not reintroduce an input card background.
- Extended `scripts/theater-route-b-session-ui-qa.mjs` to assert:
  - composer dock shell is card-free;
  - advisor composer is a card-free command row;
  - input, metadata, settings, and send controls stay in one row;
  - no nested rounded card controls appear inside the advisor composer.

## Validation
- Official `pnpm exec tsc --noEmit --pretty false` attempted and blocked before tsc by `ERR_PNPM_IGNORED_BUILDS` for `@prisma/engines`, `msw`, `prisma`, `sharp`, and `unrs-resolver`; pnpm also emitted a transient `.bin/eslint` symlink warning once.
- Official `pnpm lint:changed` attempted and blocked by the same pnpm ignored-builds gate.
- Fallback TypeScript passed: `./node_modules/.bin/tsc --noEmit --pretty false`.
- Fallback changed lint passed: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`.
- `node --check scripts/theater-route-b-session-ui-qa.mjs` passed.
- `git diff --check` passed.
- Browser/API/DB proof passed twice after implementation and final dark-mode textarea polish:
  - `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs`
  - desktop/mobile composer dock shell card-free: pass.
  - desktop/mobile advisor composer command row card-free: pass.
  - desktop/mobile advisor composer avoids nested card-like controls: pass.
  - Route B stage workspace, lane switcher, advanced sheet, source/review/risk/context browsers, next-turn popover, comment mode, and private lane checks remained green.
  - manager cannot read member-owned Route B session: 404.
  - no private sentinel surfaced.
  - `AiUsageLog` unchanged: `before=6 after=6`.

## Evidence
- Main desktop screenshot: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-desktop.png`
- Main mobile screenshot: `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/route-b-session-stage-mode-dock-mobile.png`
- Full Route B session proof screenshots were refreshed under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.
- Dev server used for proof: `http://localhost:3100`, stopped after QA.

## DB / Prisma / Provider
- No Prisma schema changes.
- No `prisma db push`, migration, or generated client edits.
- Browser QA performed approved demo/test writes for Route B sessions and turns.
- No provider call was triggered by this proof; no fake `AiUsageLog` was written.
- No confirmed CRM fact writes.

## NANDA Alignment
- No external registry publication.
- No AgentFacts manifest or protocol boundary changed.
- This UI slice keeps Route B internal-only and least-disclosure: owner-scoped session read, no raw provider payload rendering, no private sentinel echo, no provider call without proof.

## Blockers
- Official pnpm commands remain blocked by the `pnpm approve-builds` requirement.
- Push skipped by user instruction from 2026-06-20.

## Next Recommended Loop
- Continue within theater but avoid the higher-risk stage graph canvas first. Safer next slice: flatten the remaining `RouteBGameChatHud` paper strip into the same command-row language, or simplify the role-aware AI workbench nav/assistant entry rail if the user wants adjacent AI workbench polish.

## Git
- Start status: branch `codex/asai-lv3-automation`, clean and ahead of origin by 292.
- Local commit will be created after this report; push remains skipped.
