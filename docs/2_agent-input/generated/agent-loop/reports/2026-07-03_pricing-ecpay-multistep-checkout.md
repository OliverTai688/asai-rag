# 2026-07-03 Pricing ECPay Multistep Checkout

## Scope
- User request: turn `/pricing` into a multistep purchase experience and wire checkout to ECPay through env parameters.
- Selected slice: pricing UI + server-owned `/api/billing/checkout` ECPay AIO signed form generation.
- Out of scope: production payment approval, refund/void, real ECPay provider submission proof, confirmed plan activation, and notify/query status mutation.

## Strategic Review Gate
- Main goal: reduce launch blocker around public pricing and billing by moving from disabled checkout skeleton to an env-gated, server-signed ECPay checkout flow.
- Recent reports were theater UI simplification loops; this is not another UI-only theater polish loop. It is a billing implementation/proof slice anchored in PSA-008 / LCH-009 ECPay blockers.
- Acceptance anchor: checkout must be server-owned, must not expose HashKey/HashIV/raw provider payload, must not activate plan from browser redirect, and must remain fail-closed without env.

## Changes
- `/pricing` now passes pricing/status DTOs into `PurchaseModal`.
- `PurchaseModal` now implements a 3-step shopping flow:
  1. confirm plan,
  2. collect buyer/contact details and choose ECPay,
  3. submit a server-signed ECPay form.
- `POST /api/billing/checkout` now returns either:
  - disabled 503 with safe readiness labels, or
  - ready 200 with `SubscriptionOrder`, `PaymentTransaction`, and signed ECPay form fields.
- Added env-gated ECPay config:
  - `ECPAY_CHECKOUT_ENABLED`
  - `ECPAY_ENVIRONMENT`
  - `ECPAY_PRODUCTION_PAYMENT_ENABLED`
  - `ECPAY_MERCHANT_ID`
  - `ECPAY_HASH_KEY`
  - `ECPAY_HASH_IV`
  - `ECPAY_RETURN_URL`
  - `ECPAY_ORDER_RESULT_URL`
  - `ECPAY_CLIENT_BACK_URL`
  - `ECPAY_CHOOSE_PAYMENT`
- Updated `.env.example`, `manual-setting.md`, and `ACC-008` with guarded setup and remaining production blockers.

## Validation
- BLOCKED as expected: `pnpm exec tsc --noEmit --pretty false` stops on pnpm ignored-builds guard.
- PASS: `./node_modules/.bin/tsc --noEmit --pretty false`
- BLOCKED as expected: `pnpm lint:changed` stops on pnpm ignored-builds guard.
- PASS: `PATH="$PWD/node_modules/.bin:$PATH" BASE=HEAD node scripts/lint-changed.mjs`
- PASS: `git diff --check`
- PASS: `BILLING_CHECKOUT_QA_BASE_URL=http://localhost:3000 node scripts/billing-checkout-qa.mjs`
- PASS: `PUBLIC_PRICING_QA_BASE_URL=http://localhost:3000 node scripts/public-pricing-qa.mjs`
- PASS: `node scripts/billing-ecpay-checkmac-qa.mjs`
- PASS: `node --check scripts/billing-checkout-qa.mjs`
- PASS: `node --check scripts/public-pricing-qa.mjs`

## Browser Evidence
- In-app browser could not reach shell localhost (`ERR_CONNECTION_REFUSED`), so proof used repo Playwright-core fallback.
- PASS: headless Playwright `/pricing` desktop/mobile:
  - HTTP 200
  - console error 0
  - horizontal overflow false
  - checkout status `disabled`
  - CTA mode `private_beta_lead_capture`
  - 2 self-serve plan cards
- Screenshots:
  - `docs/06_audits-and-reports/screenshots/billing-pricing/pricing-checkout-desktop.png`
  - `docs/06_audits-and-reports/screenshots/billing-pricing/pricing-checkout-mobile.png`

## DB / Prisma
- No Prisma schema change.
- No Prisma generate/validate/db push needed.
- Default-disabled checkout QA confirmed `subscription_orders` and `payment_transactions` remained unchanged (`0->0` in the proof DB).
- Ready path source creates only pending checkout drafts; it does not mutate `Organization.plan` or activate capabilities.

## ECPay Boundary
- Server creates MerchantTradeNo, MerchantTradeDate, TotalAmount, ReturnURL, and CheckMacValue.
- Browser receives signed form fields only after authenticated checkout creation.
- HashKey/HashIV are never returned and are not stored in order metadata.
- Runtime disabled response uses safe readiness labels instead of raw env variable names for hash material.
- Plan activation remains blocked until server notification or provider query confirmation.

## NANDA Alignment
- No AI module, route, manifest, adapter, registry endpoint, provider call, or `AiUsageLog` policy changed.
- No external NANDA / AgentFacts registry publication.

## Git
- Push skipped by user instruction from loop-state.
- Local commit required after final staging.

## Blockers
- Real ECPay sandbox/provider proof still needs operator-provided MerchantID/HashKey/HashIV and public HTTPS callback URLs.
- Notify/query persistence and confirmed activation remain blocked.
- Production payment still requires explicit operator approval plus `ECPAY_PRODUCTION_PAYMENT_ENABLED=true`.
- Refund/void/manual adjustment runbook remains manual/provider work.

## Next Recommended Loop
- Implement ECPay notify/query persistence: verify callback CheckMacValue, idempotently upsert `PaymentTransaction`, update `SubscriptionOrder`, and activate plan only after confirmed paid/query status.
