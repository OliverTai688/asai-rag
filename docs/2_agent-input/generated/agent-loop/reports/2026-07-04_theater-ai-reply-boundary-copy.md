# 2026-07-04 Theater AI Reply Boundary Copy

## Strategic review

- Primary goal: continue simplifying the Route B theater and adjacent AI workbench so the surface feels like a relationship-stage/chat game interface, not a provider debug console.
- Recent loops removed card-heavy theater panels and hid raw provider state from the stage header. The next visible bottleneck was the remaining `provider`, `Provider Candidate`, `AiUsageLog`, and raw proof labels in the stage header summary, observe strip, context boundary, comment boundary, and next-turn browser.
- This loop is not another checklist/report-only pass: it changed the theater session UI and the browser QA contract, then reran the full desktop/mobile Route B session proof.
- Acceptance target: `ACC-003` minimal UI rules plus Route B session QA for icon rails, popovers, no nested cards, no horizontal overflow, no fake `AiUsageLog`, and least-disclosure proof.

## Subagent

- Popper performed a read-only scan for remaining provider-copy leaks and QA implications.
- It identified the highest-value visible targets: header rail/summary, empty lane copy, disabled composer aria, observe mode metadata, advanced context boundary, next-turn provider/guard copy, and static QA markers.
- Main implementation kept data/proof hooks such as `data-route-b-stage-header-provider="guarded-disabled"` and `data-route-b-composer-action="provider-proof-locked"` intact while changing advisor-facing copy.

## Implementation

- Reframed visible Route B provider wording as advisor-facing AI reply boundary wording:
  - `provider 保護中` -> `AI 回覆保護中`.
  - `Provider Candidate` -> `角色候選`.
  - `provider proof` / `usage log 證明` -> `AI 回覆證明` / `回覆紀錄證明`.
  - visible `Provider call`, `AiUsageLog`, `Raw provider payload`, and `storesRawProviderPayload` labels in the targeted stage/next-turn/comment boundary popovers -> Chinese proof labels such as `AI 呼叫嘗試`, `回覆紀錄`, and `保留原始 AI 內容`.
- Simplified adjacent interaction surfaces without changing contracts:
  - Stage summary and header proof still use one icon popover and inline metric rail.
  - Observe mode shows `AI 回覆保護中` in the metadata rail.
  - Comment mode boundary and settings no longer surface provider wording.
  - Next-turn preview, candidate, and guard proof popovers now read as advisor flow copy while keeping underlying provider/no-CRM/no-private proof values.
- Updated `scripts/theater-route-b-session-ui-qa.mjs` to assert the new advisor-facing labels across desktop/mobile.
- Updated static reconciliation markers in `scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs`.

## Validation

- `node --check scripts/theater-route-b-session-ui-qa.mjs` - passed.
- `node --check scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `node scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs` - passed.
- `pnpm exec tsc --noEmit --pretty false` - blocked before TypeScript by existing `[ERR_PNPM_IGNORED_BUILDS]` for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- `pnpm lint:changed` - blocked by the same existing `[ERR_PNPM_IGNORED_BUILDS]`.
- `./node_modules/.bin/tsc --noEmit --pretty false` - passed.
- `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs` - passed for the 3 changed source/script files.
- `git diff --check` - passed.
- `DEMO_QA_BASE_URL=http://localhost:3100 node scripts/theater-route-b-session-ui-qa.mjs` - passed across desktop and mobile after the QA expectation updates.

## Browser evidence

- Refreshed Route B session QA screenshots under `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/`.
- Key screenshots reviewed:
  - `route-b-session-stage-header-summary-desktop.png`
  - `route-b-session-stage-mode-dock-desktop.png`
  - `route-b-session-stage-next-turn-provider-proof-desktop.png`
  - `route-b-session-stage-next-turn-guard-proof-popover-desktop.png`
  - `route-b-session-stage-context-provider-proof-mobile.png`
- Manual review confirmed the next-turn candidate and guard popovers now show `角色候選`, `AI 呼叫嘗試`, `回覆紀錄`, and `保留原始 AI 內容` instead of provider-centric fallback copy.

## DB and provider boundary

- No schema, Prisma, migration, API route, provider adapter, scoring JSON, SPIN state machine, or persistence contract changes.
- Browser QA created non-destructive Route B demo proof data through existing local/dev API paths.
- Provider/no-provider proof remains intact in data attributes and domain payload checks.
- QA confirmed no fake `AiUsageLog` was written.

## NANDA alignment

- No AgentFacts manifest, registry, or external registration state changed.
- This slice improves least-disclosure for the theater workflow: internal provider proof remains machine-verifiable, while advisor-visible UI uses role/task language instead of raw provider terms.
- Registry readiness remains `internal-only`; future external-ready work still needs a protocol-neutral manifest/export slice.

## Next recommended loop

- Continue the same theater simplification path by localizing the deeper advanced evidence proof popovers that still intentionally expose raw contract labels in red-line/compliance/source evidence. Keep the raw data attributes, but progressively map visible labels to advisor-facing terms.

Push skipped by user instruction.
