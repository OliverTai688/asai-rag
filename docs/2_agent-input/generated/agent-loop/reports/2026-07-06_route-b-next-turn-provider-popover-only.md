# 2026-07-06 Route B Next-Turn Provider Popover-Only Copy

## Strategic review
- 主目標：延續使用者「不要有多個卡片區域，盡量用 icon、popover、sheet、tabs 或體驗流程收斂 UI」的方向，聚焦劇場 Route B 與相鄰 AI 工作台。
- 最近幾輪已處理 context provider guard、stage header、observe rail 與 feedback-review QA blocker；本輪不是重複這些區域，而是處理 `下一回合瀏覽 > 候選` tab 的 visible write-boundary sentence。
- 選定 slice：next-turn provider command rail 已是 icon actions，但左側仍顯示 `完成回覆紀錄證明後才可寫入舞台；寫入本身不呼叫外部 AI。`。這句屬於 proof/boundary copy，應進 `角色候選證明` popover。
- Acceptance anchor：ACC-003 icon rail / popover / card-free / no horizontal overflow，以及 Route B no-provider / no fake `AiUsageLog` / no confirmed CRM write proof。

## Completed
- 使用只讀 subagent `Einstein` 掃描 next-turn/comment/composer 區域；確認 next-turn provider 是本輪已處理的低風險切片，comment settings 可留下一輪。
- `RouteBNextTurnPreviewPanel` 的 provider command rail 現在只保留 `角色候選` label 與 generate / append / proof icon rail。
- `完成回覆紀錄證明後才可寫入舞台；寫入本身不呼叫外部 AI。` 移入 `角色候選證明` popover。
- 新增 safe marker：
  - `data-route-b-next-turn-provider-copy="popover-only"`
  - `data-route-b-next-turn-provider-summary="icon-label"`
- QA 更新為要求 visible provider tab 不含 write-boundary sentence，並在 proof popover 開啟後驗證該 copy 與 no-provider / no fake usage / no CRM-write markers。
- 首次完整 browser QA 發現 assertion 只讀 metrics body、讀不到 popover 說明句；修正為使用 full popover text 驗說明句、metrics body 繼續驗 proof fields，第二輪完整 QA 通過。

## Files changed
- `src/app/(dashboard)/theater/[sessionId]/page.tsx`
- `scripts/theater-route-b-session-ui-qa.mjs`
- `docs/2_agent-input/generated/agent-loop/issue-question.md`
- `docs/2_agent-input/generated/agent-loop/reports/2026-07-06_route-b-next-turn-provider-popover-only.md`
- `docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage/*.png` refreshed by full Route B browser QA.

## Validation
- Start git status: clean worktree on `codex/asai-lv3-automation`, ahead of origin by 405.
- `pnpm exec tsc --noEmit --pretty false`: blocked by existing pnpm wrapper baseline `ERR_PNPM_IGNORED_BUILDS` for Prisma/MSW/sharp/unrs.
- `pnpm lint:changed`: blocked by the same pnpm wrapper baseline.
- Fallback `./node_modules/.bin/tsc --noEmit --pretty false`: pass.
- Fallback `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`: pass, 2 changed source/script files.
- `./node_modules/.bin/eslint 'src/app/(dashboard)/theater/[sessionId]/page.tsx' scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `node --check scripts/theater-route-b-session-ui-qa.mjs`: pass.
- `git diff --check`: pass.
- Full Route B browser QA:
  - Final command target: `DEMO_QA_BASE_URL=http://127.0.0.1:3100 DEMO_QA_SCREENSHOT_DIR=docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage node scripts/theater-route-b-session-ui-qa.mjs`.
  - First full QA run exposed a QA assertion scope mismatch only; second full QA run passed with exit code 0.
  - Final QA log length: 2939 lines.
  - No `FAIL` / `P2028` in the final QA log.
  - New desktop/mobile checks passed:
    - `next-turn provider command rail keeps write boundary copy in popover only`
    - `next-turn provider proof popover exposes guarded append boundary as advisor copy`
  - Final proof passed: `PASS Route B session UI proof writes no fake AiUsageLog -- before=6 after=6`.
- Visual QA: inspected `route-b-session-stage-next-turn-provider-proof-desktop.png`; visible provider rail is concise and write-boundary copy is inside the popover.
- Dev server cleanup: port `3100` has no listener after QA.

## DB / Prisma
- No schema change.
- No Prisma generate / validate / db push needed.
- Browser QA created demo Route B session/turn/comment/review records through dev API only; no production write and no destructive DB operation.

## NANDA alignment
- No AI route, provider adapter, manifest, registry endpoint, or external discovery contract changed.
- Least-disclosure boundary improved in the UI: next-turn provider write-boundary copy is no longer displayed as rail text, while popover and data markers preserve verifiable no-provider / no fake usage / no CRM-write evidence.
- Registry readiness unchanged: internal-only Route B UI simplification, not external registration.

## Remaining blockers
- Official pnpm wrapper still cannot execute until dependency builds are approved with `pnpm approve-builds` for Prisma/MSW/sharp/unrs. Direct binary fallbacks remain green.
- Push skipped by standing user instruction.

## Next recommended entry
- Use the subagent finding as the next non-overlapping slice: `comment settings header + boundary copy` still visibly shows `注記模式只保存情境與待確認狀態，不觸發外部 AI、不寫 CRM 確認事實。`; move that proof copy into the existing comment provider guard popover and keep settings controls compact.
