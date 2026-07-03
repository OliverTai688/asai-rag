# 2026-07-03 Login Email Code Tab Click

## Strategic Review Gate
- 主目標：處理使用者回報 `/login` 的「Email 驗證碼」點選後沒有切換反應；這是 auth/onboarding blocker，不是延續劇場 UI chrome cleanup。
- 最近幾輪主要在 Route B 劇場頁做 flat rail / popover UI polish；本輪避免重複該工作，改修登入入口的可用性問題。
- Acceptance anchor：`PLN-022` Level 3 auth surface 已列 Email 驗證碼登入；本輪只修登入 method tab interaction，不啟用真實寄信 provider、不改 Auth.js provider、不碰 DB/schema。

## Completed Slice
- `/login` 登入 method switch 從手刻 `button role="tab"` 改為 repo 既有 Base UI `Tabs/TabsList/TabsTrigger/TabsContent` primitive。
- 保留 `password | code` controlled state 與原有 password / email-code sign-in behavior。
- 新增穩定 QA selectors：`data-testid="login-method-tabs"`、`login-method-password`、`login-method-code`、`login-code-panel`。
- 新增 `scripts/login-email-code-tab-ui-qa.mjs`，以真瀏覽器點 `Email 驗證碼`，驗證 selected state、驗證碼欄位、Email 驗證碼登入按鈕、Email 填入後寄送按鈕啟用與無水平 overflow。腳本不點寄送、不呼叫 email-code API、無寄信/DB side effect。

## Validation
- PASS: `node scripts/login-email-code-tab-ui-qa.mjs`
  - login method rail exposes two tabs.
  - `Email 驗證碼` tab click selects the tab.
  - code input and `Email 驗證碼登入` submit appear.
  - `寄送` button enables after email is filled.
  - login page has no horizontal overflow.
- PASS: `node --check scripts/login-email-code-tab-ui-qa.mjs`
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" node scripts/lint-changed.mjs`
- PASS: `node_modules/.bin/eslint 'src/app/(auth)/login/login-auth-form.tsx' scripts/login-email-code-tab-ui-qa.mjs`
- EXPECTED TOOL BLOCKER: `pnpm exec tsc --noEmit --pretty false` stops before TypeScript execution on pnpm ignored-builds guard for `@prisma/engines`, `msw`, `prisma`, `sharp`, `unrs-resolver`.
- TS BLOCKED BY UNRELATED DIRTY FILES: direct fallback `node_modules/.bin/tsc --noEmit --pretty false` executed but failed in existing billing/subscription dirty files outside this slice:
  - `src/components/subscription/PurchaseModal.tsx`
  - `src/lib/billing/checkout-repository.ts`
  These files were already dirty / unrelated to the login tab fix, so this loop did not change them.

## Browser Evidence
- Existing local dev server at `http://localhost:3000` was used for Playwright QA.
- In-app browser manual recheck was attempted after the automated proof, but the browser runtime timed out on reload; the dedicated Playwright QA above passed and is the recorded proof.

## DB / Prisma / Provider Boundary
- No schema changes, no Prisma generate/validate/db push.
- No email provider call, no email-code request POST, no Auth.js provider changes.
- No AI route/provider usage and no `AiUsageLog` impact.

## NANDA Alignment
- No AI module, manifest, adapter, registry endpoint, or external discovery changed.
- This is auth UI interaction only; AgentFacts/NANDA readiness is unchanged.

## Git
- Push skipped by user instruction; local commit required after validation.
- Stage only this loop's login UI, login QA script, and report. Do not stage unrelated billing/theater/manual-setting dirty files.

## Issue Question
- No new operator decision needed.
- Existing local pnpm ignored-builds approval remains a tool blocker for direct `pnpm exec ...` commands.

## Next Recommended Entry
- If the user still sees no response after this fix, inspect the deployed/staging console for hydration or blocked JS errors; the local UI click path is now covered by `node scripts/login-email-code-tab-ui-qa.mjs`.
