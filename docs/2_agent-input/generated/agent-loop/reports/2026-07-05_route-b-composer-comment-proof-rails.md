# 2026-07-05 Route B Composer / Comment Proof Rails

## Strategic review
- 主目標：延續劇場 Route B 與相鄰 AI 工作台的簡化方向，將低頻 AI 回覆邊界資訊收進 icon popover，並避免 popover 內再長出多層小卡片標題。
- 最近幾輪已完成 stage provider proof、context provider proof、chat HUD boundary proof 的 flat rail 收斂；本輪接續處理 composer dock 旁的 provider proof 與 comment mode provider guard。
- 本輪是 L2 implementation/proof slice，對應 ACC-003 的 card-free popover、icon-only action、keyboard/focus、mobile overflow 與 browser screenshot evidence。

## Completed
- `RouteBComposerProviderProofPopover`
  - 將原本 grid 內的單行 `AI 回覆邊界` 標題改為 flat proof rail。
  - 新增 `data-route-b-composer-provider-proof-trigger="true"`。
  - 新增 `data-route-b-composer-provider-proof-fields="popover"`。
  - 新增 `data-route-b-composer-provider-proof-header="proof-rail"` 與 `data-route-b-composer-provider-proof-header-card-free="true"`。
  - 新 rail copy：`AI 回覆邊界證明` / `預覽可用・不呼叫 AI・不寫 CRM`。
- `RouteBCommentModeBoundaryPopover`
  - 將原本 metric grid 內的 `注記邊界` 標題改為 flat proof rail。
  - 新增 `data-route-b-comment-provider-guard-trigger="true"`。
  - 新增 `data-route-b-comment-provider-guard-fields="popover"`。
  - 新增 `data-route-b-comment-provider-guard-header="proof-rail"` 與 `data-route-b-comment-provider-guard-header-card-free="true"`。
  - 新 rail copy：`注記邊界證明` / `情境注記・不呼叫 AI・不寫 CRM`。
- QA script 更新：
  - composer provider proof 不再用重複的 `AI 回覆邊界` accessible name 做全域/半全域 lookup，改用 scoped data selector。
  - keyboard proof 移除 `.first()`，改要求 composer provider proof trigger count exactly 1。
  - composer/comment proof header 都驗證 `border-y`、`bg-background`、no rounded/shadow/card classes、no horizontal overflow。
  - comment provider guard shell parity 補強 `ring-0`、zero shadow、no card slot、no `bg-paper/bg-card`、no horizontal overflow。
  - 新增 direct evidence screenshots：
    - `route-b-session-stage-composer-provider-proof-desktop.png`
    - `route-b-session-stage-composer-provider-proof-mobile.png`
    - `route-b-session-stage-comment-provider-guard-desktop.png`
    - `route-b-session-stage-comment-provider-guard-mobile.png`

## SubAgent
- Spawned read-only subAgent `Jason` for the composer/comment proof surfaces.
- Findings integrated:
  - avoid duplicate accessible-name lookup for `AI 回覆邊界`;
  - add dedicated trigger/fields/header data attributes;
  - replace `.first()` keyboard proof with exact scoped selector;
  - keep proof rails inside popovers, not on the comment composer shell.
- Jason also identified saved comment boundary popover as a separate adjacent candidate; left out of this commit to keep scope narrow.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 393.
- Expected blocked baseline: `pnpm exec tsc --noEmit --pretty false` failed before running due existing pnpm wrapper `[ERR_PNPM_IGNORED_BUILDS]` for Prisma/MSW/sharp/unrs.
- Expected blocked baseline: `pnpm lint:changed` failed before running with the same pnpm wrapper issue.
- PASS fallback `./node_modules/.bin/tsc --noEmit --pretty false`.
- PASS fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`.
- PASS targeted fallback ESLint: `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`.
- PASS `node --check scripts/theater-route-b-session-ui-qa.mjs && git diff --check`.
- Browser skill documentation read; Route B browser QA run through local dev server:
  - `ALLOW_DEV_AUTH_HEADER=true NEXT_TELEMETRY_DISABLED=1 ./node_modules/.bin/next dev --hostname 127.0.0.1 --port 3100`
  - `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`
- Browser QA passed with session `route_b_session_220a13fb88cf43bebd67804d205674da`.
- New proof assertions passed:
  - `desktop composer provider proof header is a flat rail`
  - `mobile composer provider proof header is a flat rail`
  - `desktop comment provider guard header is a flat rail`
  - `mobile comment provider guard header is a flat rail`
  - keyboard provider proof trigger is focusable and unique.
- AiUsageLog proof: `before=6 after=6`; no fake provider usage log.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created only approved demo/test Route B session/turn/comment/red-line/review proof records through the dev API; no production write, no destructive operation, no provider call.

## NANDA alignment
- No AgentFacts manifest, registry status, provider adapter, or AI route changed.
- This UI-only change strengthens least-disclosure proof: provider/no-write state remains visible as advisor copy, raw booleans remain hidden in data attributes, and no private sentinel/provider payload is exposed.
- Theater capability remains internal-only; no external registry publication.

## Remaining blockers
- Official pnpm wrapper remains blocked by dependency build approval metadata. Direct binary fallbacks pass.
- Push skipped by standing user instruction.

## Next recommended entry
- Continue with the adjacent saved comment boundary popover: add a card-free content marker and a flat proof rail, then update the saved-comment boundary QA and screenshots.
