# 2026-07-03 — Meeting capture dock simplification

## Scope
- Automation heartbeat `10`; user direction remains: reduce multi-card UI, prefer icons / popovers / sheets / tabs / flow structure, focus theater mode and adjacent AI workbench.
- Selected slice: the left-side capture mode in `src/components/meeting/meeting-workspace.tsx`.
- Strategic gate: implementation + browser proof. This continues the previous meeting action dock and writeback candidate row simplification.

## SubAgent / Design Input
- Spawned read-only subAgent `Kant` to inspect the capture area and QA contracts.
- Recommendation used: keep `會議` / `隨筆` tabs and BFF actions unchanged, flatten only the capture shell, preserve test IDs/copy, leave `KeepNoteCard` pin/edit/delete interaction for a later focused slice.
- SubAgent made no file edits and was closed.

## Changes
- Replaced the three `rounded-2xl bg-card` panels in the meeting capture tab with one card-free hairline flow:
  - `data-testid="meeting-capture-dock"`
  - `data-meeting-capture-dock-card-free="true"`
  - section markers for audio, transcript input, and transcript list.
- Replaced the note input outer card with one note dock:
  - `data-testid="meeting-note-dock"`
  - `data-meeting-note-dock-card-free="true"`
- Flattened `CaptureLane` so transcript/note inputs are no longer wrapped in a rounded card shell.
- Flattened transcript `TurnCard` into card-free rows while preserving transcript/note icons, timestamps, memory badges, and content.
- Flattened `meeting-memory-rail` from a rounded card into a hairline rail and added `data-meeting-memory-rail-card-free="true"`.
- Updated `scripts/meeting-workspace-ui-qa.mjs` to assert the capture dock, note dock, memory rail, capture lane, and turn row card-free markers.

## Validation
- Official `pnpm exec tsc --noEmit --pretty false` attempted and blocked before tsc by `ERR_PNPM_IGNORED_BUILDS`; pnpm also emitted transient bin creation warnings for local `.bin` links.
- Official `pnpm lint:changed` attempted and blocked by the same pnpm ignored-builds gate.
- Fallback TypeScript passed: `./node_modules/.bin/tsc --noEmit --pretty false`.
- Fallback changed lint passed: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`.
- `node --check scripts/meeting-workspace-ui-qa.mjs` passed.
- `git diff --check` passed.
- Browser/API/DB proof passed:
  - `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/meeting-workspace-ui-qa.mjs`
  - Capture dock card-free: pass.
  - Capture lane card-free: pass.
  - Memory rail card-free: pass.
  - Note dock card-free: pass.
  - Turn rows card-free: pass.
  - Desktop/mobile no horizontal overflow.
  - Desktop/mobile console error count zero.
  - Refresh/new browser context persisted summary.
  - Manager private session/summary read blocked 404.
  - Raw provider/audio payload blocked 409.
  - `AiUsageLog` unchanged: `31 -> 31`.
- Additional attempted proof:
  - `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/meeting-cross-state-qa.mjs` passed meeting/note/summary/writeback UI phases but failed later at a pre-existing environment/auth-sensitive manager org overview check: `manager org overview returns aggregate response — status=401`. This was not used as pass evidence; generated cross-state screenshots were discarded.

## Evidence
- Desktop screenshot: `docs/06_audits-and-reports/screenshots/ai-meeting/amm-005a-workspace/amm-005a-meeting-desktop.png`
- Mobile screenshot: `docs/06_audits-and-reports/screenshots/ai-meeting/amm-005a-workspace/amm-005a-meeting-mobile.png`
- Dev server used for proof: `http://localhost:3100`, stopped after QA.

## DB / Prisma / Provider
- No Prisma schema changes.
- No `prisma db push`, migration, or generated client edits.
- Browser QA performed approved demo/test writes for client, visit, meeting turns, and deterministic summary.
- No provider call in the main capture proof; no fake `AiUsageLog`.

## NANDA Alignment
- No external registry publication.
- The meeting workspace remains no-provider for this slice; the UI proof strengthens internal capability evidence for the meeting capture and summary workflow.
- Least-disclosure boundary preserved: no raw audio storage, no raw provider payload storage, no private sentinel echo, and no manager access to member-private meeting session/summary.

## Blockers
- Official pnpm commands remain blocked by `pnpm approve-builds` requirement.
- Full `meeting-cross-state-qa` currently has an unrelated manager org overview 401 in this environment.
- Push skipped by user instruction from 2026-06-20.

## Next Recommended Loop
- Continue with the riskiest remaining visual card stack only if bounded: `KeepNoteCard` display/edit/delete state can be turned into a card-free note list or row + action popovers, but should preserve pin/edit/delete controls and be validated with notes compatibility/browser proof.

## Git
- Start status: clean branch `codex/asai-lv3-automation`, ahead of origin by 290.
- Local commit will be created after this report; push remains skipped.
