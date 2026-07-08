# Current UI/UX Audit — 誠問 AI

> Re-run via `/uiux-audit`. Findings are ranked by impact. Update each iteration.
> **This pass (2026-07-08): focused specifically on marking components that violate the product's minimalism direction (ARC-003 / design-reference.md), to build an actionable punch list for the next optimization iteration.**

## Method

- Read `docs/uiux/design-reference.md`, `docs/uiux/user-stories.md`, `docs/uiux/acceptance-checklist.md`, `docs/02_architecture-and-rules/ARC-003_elevenlabs-design-direction-v1.0.md`.
- Dev server was reachable on `:3000`. Captured **authenticated** Playwright screenshots (Chrome channel, `playwright-core`) using the existing `ALLOW_DEV_AUTH_HEADER=true` dev bypass + `x-asai-demo-user-email: demo.member@asai.local` header — dark + light, desktop (1440×1000) + mobile (390×844) — across: landing, pricing, login, dashboard, CRM list, AI 了解客戶 (SPIN), AI 劇場演練, 訪前規劃, 分析報告, 議題工作台, 個人設定.
- Every finding below is corroborated by an actual screenshot **and** a source-line grep/read — not inferred from memory. Findings without a screenshot are explicitly marked "source-only, not visually re-verified this pass."
- **Two things observed but excluded as non-findings:**
  - A black circular "N" badge in the bottom-left corner of every authenticated screenshot is Next.js 16's built-in dev-mode indicator (no `devIndicators` override in `next.config.ts`). It does not render in production builds — not a product defect.
  - The demo/seed database contains QA test-fixture client rows (e.g. `AMM-005a UI 客戶 mr45lw0b`, `高敏感劇場 QA 1782982675311`) mixed into `/crm` and `/pre-visit` lists. This is seed-data hygiene, not a UI component defect — discount those specific row *contents* (not the row *component*) when judging visual density.

---

## 組件簡約度標記表（Component Minimalism Tag Registry）

The list the next optimization pass should work from, most severe first. "Surface" = where a user encounters it; "Component/File" = where to fix it.

| # | Severity | Component / File | Surface | Violation (why it breaks 簡約/克制) |
| --- | --- | --- | --- | --- |
| 1 | **P0** | `AuthSurfaceShell` + per-page props — `src/app/(auth)/login/page.tsx:11-22`, `signup/page.tsx:7-13`, `src/app/(client-auth)/client-login/page.tsx:19-25`, `src/app/(super-admin)/super-admin/login/page.tsx:10-28` | `/login`, `/signup`, `/client-login`, `/super-admin/login` (public, pre-auth) | Raw English RBAC jargon printed in zh-TW public copy: eyebrows `"App session"` / `"Client session"` / `"Platform session"` / `"Workspace selection"`, and body text like `"MEMBER / COLLABORATOR 進入 member admin。"`, `"ORG_OWNER / ORG_ADMIN / MANAGER 可進入 org admin。"`. This is the single most visible instance of the "developer jargon leaking into UI" anti-pattern already logged in this file — except it's on the **first screen every visitor sees**, before login. |
| 2 | **P0** | `src/app/(dashboard)/spin/page.tsx`, `src/app/(dashboard)/spin/[sessionId]/page.tsx` | `/spin`, `/spin/[sessionId]` ("AI 了解客戶" — **Story 1**, the primary advisor workflow) | Entire surface missed the ARC-003 / Modern-Minimal redesign: hardcoded legacy blue hex (`#EBF3FB`, `#1565C0`, `#1A3A6B`, `#2196F3` at lines 179, 206-207, 224-225, 237, 608-628), `rounded-3xl`/`rounded-2xl`, `shadow-lg`/`hover:shadow-md` (drop shadow, not hairline), raw `zinc-*` Tailwind grays instead of semantic tokens (`text-zinc-500`, `border-zinc-200 dark:border-zinc-800`, `bg-zinc-100 dark:bg-zinc-800`). `#EBF3FB` is literally the exact color AGENTS.md's hard rule names as forbidden ("不要重新引入藍味滿版底（如 `#F7FAFF`、`#EBF3FB` 當頁底）"). |
| 3 | **P0** | `QuickstartGuide` (`src/components/demo/quickstart-guide.tsx`) rendered **ungated** at `spin/page.tsx:220` and `spin/[sessionId]/page.tsx:586` | `/spin`, `/spin/[sessionId]` | Every sibling page that uses this component gates it behind `isQuickstart` / `demoParam === "quickstart"` (`theater/page.tsx:434`, `reports/page.tsx:349`, `pre-visit/[planId]/page.tsx:901-904`) — SPIN's two pages forgot the gate, so **every real advisor, every session** sees a permanent onboarding-tour banner: solid-fill blue "Step 4/6" pill, a 6-node numbered stepper, an English `"QUICKSTART"` caption, and (on mobile) a `fixed inset-x-0 bottom-0` bar that can collide with the composer. The component itself also hardcodes the pre-redesign palette (`#F7FAFF`, `#D7DFE7`, `#0A2342`, `#546E7A`, `#90CAF9`, `#1565C0` — `quickstart-guide.tsx:44-130`). |
| 4 | **P0** | `SidebarSubscriptionBoundary` — `src/components/layout/role-aware-sidebar.tsx:418-486` | Every authenticated page (persistent sidebar footer, both nav states) | Renders a raw internal type name straight into the advisor UI: `<p ...>{sourceLabel}</p>` where `sourceLabel` is literally the string `"server subscription DTO"` (line 429-431, 484), shown uppercase as `SERVER SUBSCRIPTION DTO`. This is the worst instance of the jargon-leak pattern because it's not confined to one flow — it's always-on chrome, visible on literally every screen of the app. |
| 5 | **P1** | (FIXED) Pricing "Checkout disabled" banner — reason string sourced from `src/lib/billing/ecpay-checkout-config.ts:94` | `/pricing` (public) | Public pricing page surfaces a raw operator/env diagnostic: *"綠界 checkout 尚未由 env 啟用；設定 `ECPAY_CHECKOUT_ENABLED=true` 與必要 Merchant/Hash/Callback 參數後才會開啟。"* Env var names and internal integration terms should never reach a pre-auth marketing surface; this belongs in an internal readiness panel (already exists at `/super-admin` release-readiness), not `/pricing`. |
| 6 | **P1** | `src/app/(dashboard)/settings/*` (個人設定) | `/settings` | Eyebrow label `"Member preferences"` (English) above a zh-TW `h1`; body copy mixes a raw English term into a Traditional-Chinese sentence: *"組織品牌、帳務、單位與合規政策會在 **org settings** 管理。"* Same pattern as #1/#4, smaller surface. |
| 7 | **P2** | Landing hero copy — `src/app/page.tsx` | `/` (public) | Italic poetic tagline *"如深海浮月，以誠意為底色，以智慧為光澤。"* sits directly under the SPIN-methodology subhead. design-reference.md explicitly says do **not** borrow "consumer / playful styling" from the Plasma reference and to keep an editorial, restrained B2B tone; this line reads as decorative/soft rather than "cool, professional, senior." Not wrong content, but tonally inconsistent with the rest of the (well-executed) hairline/mono hero around it. |
| 8 | **P2** | Status/compliance `Badge` variants — `src/components/ui/badge.tsx:20-32` (consumed on `/crm`, `/pre-visit`, `/reports`) | `/crm` list, `/pre-visit` list, report share badges | Badge primitives centralize five hues beyond navy+neutral: light-blue (`#F3F7FB`/`#1565C0`), amber/warning (`#FBF4DA`/`#8B6B10`, `#FFF3E0`/`#E65100`), green/success (`#E8F5E9`/`#1B5E20`), red/destructive (`#FFEBEE`/`#B71C1C`). ARC-003's acceptance line reads "colors are controlled (navy anchor, rare gold, neutral base)." Architecturally this is done *right* (one centralized file, not scattered ad hoc hex like #2), and semantic status color is a defensible, common pattern for compliance states — but it's worth an explicit design decision (keep as an intentional exception, or fold amber/green into a single neutral "attention" treatment) rather than leaving it implicit. |
| 9 | **P3** | `Button` `default`/`destructive`/`gold` variants (`src/components/ui/button.tsx:19,31,34`) and `Card` gold accent bar (`src/components/ui/card.tsx:114`) | Global primitives | Hardcoded hex (`#173762`, `#FFEBEE`, `#F6E8B8`, `#C9A227`, …) instead of referencing the CSS custom properties already defined in `globals.css` (`--primary`, `--destructive`, `--color-gold`). Low severity because it's centralized in the primitive (single source of truth, not duplicated per-page like #2), but it means these variants won't automatically track future token changes and should be migrated to `var(--token)` for consistency with the rest of the system. |
| 10 | **P3, source-only** | Relationship graph workspace chrome — `/crm/[clientId]/relationships` (React Flow) | Not re-screenshotted this pass (requires a specific `clientId` deep link) | Carried forward from the prior audit: still the product's true "node workspace" surface but lacks a consistent canvas toolbar / right-inspector pattern. Not independently re-verified this pass — treat as unresolved, not confirmed-worse. |
| 11 | **P3, source-only** | Theater Route B stage immersion — `/theater/[sessionId]` | Not re-screenshotted this pass (requires a live session id) | Carried forward from the prior audit. The `/theater` entry flow itself (screenshotted this pass, both themes + mobile) is clean and on-brand — no new issues found there. The in-session stage graph was not re-verified. |

---

## Findings detail (ranked by impact)

### P0 — Public auth pages print raw RBAC enum names before login *(new this pass)*

- **Hurts:** every persona's first impression; directly contradicts design-reference.md's "professional, senior, cool" tone requirement and the acceptance checklist's "Interface does not feel childish" / professional-UI bar — raw enum soup reads as *unfinished*, not senior.
- **Fix direction:** rewrite all four `AuthSurfaceShell` call-sites in plain zh-TW ("一般業務員與通訊處主管由此登入" instead of "member 與 org admin"), move the `MEMBER/ORG_OWNER/...` routing rules out of user-facing copy entirely (they're for engineers, not visitors) or reduce to one plain sentence: "登入後系統會依你的身分導向對應的工作台。"

### P0 — `/spin` and `/spin/[sessionId]` are the one surface that never got redesigned

- **Hurts:** Story 1 ("Understand a client") is the flagship advisor workflow (`design-reference.md` calls the closest analog "AI 了解客戶"); landing on a page with heavy shadows, oversized radii, and legacy blue right after using a crisp `/dashboard` and `/crm` is the most jarring inconsistency in the product.
- **Fix direction:** run these two files through the same token pass every other advisor surface already got (replace `bg-[#...]`/`text-zinc-*` with `bg-muted`/`text-muted-foreground`/`border-hairline`, drop `rounded-3xl`→`rounded-lg`, drop `shadow-lg`/`hover:shadow-md`), and add a zh-TW label map for `SITUATION/PROBLEM/IMPLICATION/NEED_PAYOFF/COMPLETE` instead of printing the enum. **Do not touch the SPIN state machine itself (protected by CLAUDE.md/AGENTS.md hard rule #2) — this is presentation-layer only.**

### P0 — `QuickstartGuide` missing its `isQuickstart` gate on both SPIN pages

- **Hurts:** every advisor, every session — not a demo-only cosmetic issue. It's also a straightforward bug (inconsistent with every sibling page's gating), so it's cheap to fix and high-leverage.
- **Fix direction:** wrap both call-sites in the same `isQuickstart ? <QuickstartGuide .../> : null` (or the `demoParam === "quickstart"` form used in `theater/page.tsx`) that every other page already uses.

### P0 — Sidebar footer exposes an internal DTO name on every screen

- **Hurts:** persistent chrome — the acceptance checklist's "Professional UI" and "Interface does not feel childish" bars fail on literally every page while this renders, since it reads as leaked debug output.
- **Fix direction:** in `role-aware-sidebar.tsx:428-431`, replace the `sourceLabel` display string with either nothing (drop the line — advisors don't need to know the data source) or a genuinely user-facing phrase if the intent was "已同步" / "即時" status.

### P1 — Pricing page leaks an env-var name to anonymous visitors

- **Fix direction:** `ecpay-checkout-config.ts:94`'s message is fine for an internal readiness panel; the public `/pricing` component should render a generic "團隊方案購買由專人協助開通，請洽詢報價" style message instead of the raw operator string, or hide the banner entirely for `checkoutEnabled=false` and rely on the existing "洽詢報價"/"私測體驗名單" CTAs.

### P1 — `/settings` mixes English admin terms into zh-TW body copy

- **Fix direction:** "org settings" → "通訊處設定" (matches the sidebar's own `/team/settings` label already in the nav); "Member preferences" eyebrow → "個人偏好" or similar.

### P2 — Landing hero tagline tonally off-brand *(subjective, lowest-confidence P-tier finding here)*

- **Fix direction:** either drop the italic tagline or replace with a plain-register line consistent with the rest of the hero (no serif/italic treatment is used anywhere else in the redesigned system).

### P2 — Status badge palette breadth vs. the "navy + rare gold + neutral" rule

- **Fix direction:** this is a judgment call, not an obvious bug — flagging for an explicit decision rather than prescribing a fix. If kept, document it as an intentional "semantic status" exception in ARC-003 so future audits don't re-flag it.

## Carried forward from prior iterations

> Not re-verified this pass — see prior entries in `iteration-log.md` for UIX-001…011 history.

- Dashboard "first screen" decision-center polish (screenshotted this pass — reads cleanly now; no new issues found, prior note may be resolved but not formally closed).
- Relationship graph workspace chrome (row #10 above).
- Theater Route B in-session stage immersion (row #11 above).
- Empty/loading/error state consistency across CRM subpages and meeting/theater panels — not independently re-audited this pass.

## Priority ranking for next iteration

1. **Fix the SPIN `QuickstartGuide` gating bug** (row 3) — smallest change, removes the most visually loud defect from every real advisor session.
2. **Token-pass `/spin` + `/spin/[sessionId]`** (row 2) — largest visual-consistency win; presentation-only, does not touch the protected state machine.
3. **Rewrite the four public auth pages' copy** (row 1) — highest visibility (pre-login), smallest technical risk (copy-only change).
4. **Drop/replace the sidebar `SERVER SUBSCRIPTION DTO` string** (row 4) — one line, affects every screen.
5. **Pricing checkout-disabled message + `/settings` copy** (rows 5, 6) — quick copy fixes.
6. Landing tagline + badge-palette decision (rows 7, 8) — lower confidence / judgment calls, revisit after the above are shipped.
7. Re-screenshot the relationship graph and Theater Route B stage (rows 10, 11) with an authenticated deep link to confirm current status before prioritizing further work there.
