# 2026-07-04 Theater Source Boundary Advisor Proof Copy

## Strategic review

- Primary goal: continue simplifying Route B theater and adjacent AI workbench surfaces so relationship evidence, chat, and proof details stay in icon/popover flows instead of multiple card regions.
- Recent loops localized provider/AI reply boundary copy and source browser summary copy. The next visible bottleneck in this slice was the three source evidence boundary popovers for meeting signals, family profile, and relationship edges.
- This loop is an implementation/proof slice, not a checklist-only pass: it changed the theater session UI labels, updated the browser QA contract, reran desktop/mobile Playwright proof, and refreshed screenshots.
- Acceptance target: `ACC-003` minimal UI rules plus Route B session QA for icon-only proof triggers, card-free popovers, no hidden proof leakage before open, no horizontal overflow, and no fake `AiUsageLog`.

## Subagent

- Linnaeus performed a read-only scan of remaining proof-label leaks.
- It recommended the next larger cluster as red-line/review/compliance proof localization, and identified source/runtime proof labels as an adjacent follow-up.
- Main implementation finished the already-started source boundary cluster and kept the red-line/review/compliance recommendation as the next loop entry.

## Implementation

- Localized the three Route B source boundary proof popovers in `src/app/(dashboard)/theater/[sessionId]/page.tsx`:
  - Meeting signal proof now uses `來源邊界`, `拜訪範圍`, `瀏覽器工作階段`, `AI 呼叫嘗試`, `寫入 CRM 事實`.
  - Family profile proof now uses `關係圖範圍`, `瀏覽器人物識別`, `原始中繼資料`, `來源參照`, `資料庫寫入`, `關係圖寫入`, `拜訪規劃寫入`.
  - Relationship edge proof now uses `草稿關係回傳`, `正式格式核可`, and the same advisor-facing write/provider labels.
- Kept all internal data/proof hooks unchanged, including `data-route-b-*-source-boundary-proof-*` attributes and provider/write boundary booleans.
- Updated `scripts/theater-route-b-session-ui-qa.mjs` so hidden-proof and opened-popover assertions match the advisor-facing labels.

## Validation

- `node --check scripts/theater-route-b-session-ui-qa.mjs` - passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `rg` for old source-boundary labels such as `Owner graph scope`, `Browser session id`, `Source reference ids`, `Draft edges returned`, `Formal schema approved`, `DB 寫入`, and `正式 schema 核可` in the changed UI/QA files - no matches.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - passed across desktop and mobile.
- `pnpm exec tsc --noEmit --pretty false` - blocked before TypeScript by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` - blocked by the same existing `[ERR_PNPM_IGNORED_BUILDS]`.
- `./node_modules/.bin/tsc --noEmit --pretty false` - passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - passed for the 2 changed source/script files.
- `git diff --check` - passed.

## Browser evidence

- Refreshed Route B session QA screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.
- Key source proof screenshots:
  - `route-b-session-stage-source-meeting-boundary-proof-popover-desktop.png`
  - `route-b-session-stage-source-meeting-boundary-proof-popover-mobile.png`
  - `route-b-session-stage-source-family-boundary-proof-popover-desktop.png`
  - `route-b-session-stage-source-family-boundary-proof-popover-mobile.png`
  - `route-b-session-stage-source-edge-boundary-proof-popover-desktop.png`
  - `route-b-session-stage-source-edge-boundary-proof-popover-mobile.png`
- Full QA also refreshed adjacent red-line/compliance proof screenshots because the existing script captures the complete theater session proof pack.
- Manual image review confirmed the final mobile family profile proof popover uses `瀏覽器工作階段`, `瀏覽器人物識別`, `原始中繼資料`, and `資料庫寫入` without overflow or card nesting.

## DB and provider boundary

- No schema, Prisma, migration, API route, provider adapter, scoring JSON, SPIN state machine, or persistence contract changes.
- Browser QA created non-destructive Route B demo proof data through existing local/dev API paths.
- Provider/no-provider proof remains intact in data attributes and domain payload checks.
- QA confirmed no fake `AiUsageLog` was written.

## NANDA alignment

- No AgentFacts manifest, registry, or external registration state changed.
- This improves least-disclosure for the theater source evidence workflow: internal proof remains machine-verifiable, while advisor-visible proof labels describe scope, source, and write boundaries in product language.
- Registry readiness remains `internal-only`; external registration still requires explicit operator approval and a separate manifest/export slice.

## Issue-question

- No new operator decision, environment action, or production approval needed.

## Next recommended loop

- Follow Linnaeus' scan: localize and simplify the red-line/review/compliance proof popovers that still expose `Provider call`, `AiUsageLog`, `Formal finding`, `Real notification`, `Writes CRM fact`, and raw disabled/no-provider copy.

Push skipped by user instruction.
