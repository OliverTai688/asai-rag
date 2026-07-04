#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

loadEnvFile(".env");

const require = createRequire(`${process.cwd()}/node_modules/playwright-core/`);
const { chromium } = require("playwright-core");

const baseUrl = process.env.DEMO_QA_BASE_URL ?? process.argv[2] ?? "http://localhost:3000";
const demoEmail = process.env.DEMO_QA_EMAIL ?? "demo.member@asai.local";
const screenshotDir = resolve(
  process.env.DEMO_QA_SCREENSHOT_DIR ?? "docs/06_audits-and-reports/screenshots/modern-ui/theater-legacy-side-rail",
);

const checks = [];
const consoleErrors = [];

mkdirSync(screenshotDir, { recursive: true });

assertLegacySourceGuards();
await runLegacySideRailProof();

for (const check of checks) {
  const icon = check.status === "pass" ? "PASS" : "FAIL";
  console.log(`${icon} ${check.label}${check.detail ? ` - ${check.detail}` : ""}`);
}

if (consoleErrors.length > 0) {
  console.log(`FAIL Console errors - ${consoleErrors.slice(0, 3).join(" | ")}`);
  process.exitCode = 1;
}

if (checks.some((check) => check.status === "fail")) {
  process.exitCode = 1;
}

async function runLegacySideRailProof() {
  const browser = await launchBrowser();

  try {
    await assertLegacySideRail(browser, "desktop", { width: 1440, height: 1000 });
    await assertLegacySideRail(browser, "mobile", { width: 390, height: 844 }, true);
  } finally {
    await browser.close();
  }
}

async function assertLegacySideRail(browser, viewportName, viewport, isMobile = false) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile,
    extraHTTPHeaders: {
      "x-asai-demo-user-email": demoEmail,
    },
  });
  const page = await context.newPage();
  bindConsoleErrors(page);
  await mockLegacyProviderRoutes(page);

  try {
    await page.goto(`${baseUrl}/theater?clientId=c_wang&autoCreate=true&demo=legacy-side-rail`, {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    await page.waitForURL(/\/theater\/[^/?]+(?:\?.*)?$/, { timeout: 30000 });
    await page.getByRole("heading", { name: "王大明" }).waitFor({ timeout: 30000 });

    const legacyHeader = page.locator('[data-theater-legacy-header="true"]');
    await legacyHeader.waitFor({ state: "visible", timeout: 10000 });
    const headerMetaTrigger = page.locator('[data-theater-legacy-header-meta-trigger="true"]');
    await headerMetaTrigger.waitFor({ state: "visible", timeout: 10000 });
    push((await headerMetaTrigger.getAttribute("aria-label")) === "演練資訊", `${viewportName} legacy header metadata is collapsed behind an icon label`);
    await headerMetaTrigger.click();
    const headerMetaPopover = page.locator('[data-theater-legacy-header-meta-popover="true"]');
    await headerMetaPopover.waitFor({ state: "visible", timeout: 10000 });
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-theater-legacy-header-meta-popover="true"]');
      if (!(node instanceof HTMLElement)) return false;
      return Number(getComputedStyle(node).opacity) >= 0.99;
    }, null, { timeout: 10000 });
    const headerMetaText = await headerMetaPopover.innerText({ timeout: 10000 });
    const headerMetaClass = (await headerMetaPopover.getAttribute("class")) ?? "";
    const headerMetaShadow = await headerMetaPopover.evaluate((node) => getComputedStyle(node).boxShadow);
    const headerMetaStyle = await headerMetaPopover.evaluate((node) => {
      const style = getComputedStyle(node);
      return { backgroundColor: style.backgroundColor, opacity: style.opacity };
    });
    const headerMetaRows = headerMetaPopover.locator('[data-theater-legacy-header-meta-rows="true"]');
    push(
      (await headerMetaPopover.getAttribute("data-theater-legacy-header-meta-popover-card-free")) === "true" &&
        headerMetaClass.includes("rounded-none") &&
        headerMetaClass.includes("shadow-none") &&
        headerMetaClass.includes("ring-0") &&
        headerMetaClass.includes("[animation:none]") &&
        hasOnlyZeroBoxShadow(headerMetaShadow) &&
        hasOpaqueSurface(headerMetaStyle),
      `${viewportName} header popover shell is card-free and opaque`,
      `${headerMetaClass} shadow=${headerMetaShadow} style=${JSON.stringify(headerMetaStyle)}`,
    );
    push(headerMetaText.includes("角色") && headerMetaText.includes("難度"), `${viewportName} header popover keeps persona and difficulty metadata`);
    push(headerMetaText.includes("邏輯懷疑型") && headerMetaText.includes("MEDIUM"), `${viewportName} header popover keeps actual persona and difficulty values`);
    push(headerMetaText.includes("狀態") && headerMetaText.includes("演練中"), `${viewportName} header popover keeps active status metadata`);
    push(
      (await headerMetaRows.count()) === 1 &&
        (await headerMetaRows.getAttribute("data-theater-legacy-header-meta-rows-surface")) === "row-list",
      `${viewportName} header popover uses one row-list group`,
    );
    push(
      (await headerMetaPopover.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
        !(await hasElementHorizontalOverflow(headerMetaPopover)),
      `${viewportName} header popover avoids nested card chrome and overflow`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `legacy-header-meta-popover-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    const legacyHeaderText = await legacyHeader.innerText({ timeout: 10000 });
    push(legacyHeaderText.includes("緊張度") && legacyHeaderText.includes("%"), `${viewportName} legacy header keeps tension as the visible live signal`);

    const scoreAction = page.locator('[data-theater-legacy-score-action="true"]');
    await scoreAction.waitFor({ state: "visible", timeout: 10000 });
    push((await scoreAction.getAttribute("aria-label")) === "結束並評分", `${viewportName} score action remains accessible as an icon`);
    push((await scoreAction.innerText()) === "", `${viewportName} score action is icon-only in the header`);
    push(await scoreAction.isDisabled(), `${viewportName} score action is disabled before any turn`);

    const chatSurface = page.locator('[data-theater-legacy-chat-surface="true"]');
    await chatSurface.waitFor({ state: "visible", timeout: 10000 });
    const chatSurfaceClass = (await chatSurface.getAttribute("class")) ?? "";
    push(
      (await chatSurface.getAttribute("data-theater-legacy-chat-surface-card-free")) === "true",
      `${viewportName} legacy chat surface declares card-free surface`,
    );
    push(chatSurfaceClass.includes("border-y") && !chatSurfaceClass.includes("rounded-lg"), `${viewportName} chat surface uses a flat rail instead of a card`);

    const emptyChat = page.locator('[data-theater-legacy-empty-chat="true"]');
    await emptyChat.waitFor({ state: "visible", timeout: 10000 });
    const emptyChatText = await emptyChat.innerText({ timeout: 10000 });
    const emptyChatClass = (await emptyChat.getAttribute("class")) ?? "";
    push(
      (await emptyChat.getAttribute("data-theater-legacy-empty-chat-card-free")) === "true",
      `${viewportName} empty chat state declares card-free strip`,
    );
    push(emptyChatClass.includes("border-y") && !emptyChatClass.includes("rounded-lg"), `${viewportName} empty chat state avoids card styling`);
    push(emptyChatText.includes("模擬開始") && emptyChatText.includes("先用一句開場"), `${viewportName} empty chat keeps starter guidance`);

    const composerForm = page.locator('[data-theater-legacy-composer-form="true"]');
    await composerForm.waitFor({ state: "visible", timeout: 10000 });
    const composerFormClass = (await composerForm.getAttribute("class")) ?? "";
    push(
      (await composerForm.getAttribute("data-theater-legacy-composer-form-card-free")) === "true",
      `${viewportName} composer form declares card-free surface`,
    );
    push(!composerFormClass.includes("rounded-lg"), `${viewportName} composer form avoids rounded card styling`);

    const composerDock = page.locator('[data-theater-legacy-composer-dock="true"]');
    await composerDock.waitFor({ state: "visible", timeout: 10000 });
    const composerDockClass = (await composerDock.getAttribute("class")) ?? "";
    push(
      (await composerDock.getAttribute("data-theater-legacy-composer-dock-card-free")) === "true",
      `${viewportName} composer dock declares card-free command strip`,
    );
    push(composerDockClass.includes("border-y") && !composerDockClass.includes("rounded-lg"), `${viewportName} composer dock uses a flat command strip`);

    const composerInput = page.locator('[data-theater-legacy-composer-input="true"]');
    const composerInputClass = (await composerInput.getAttribute("class")) ?? "";
    const composerPlaceholder = (await composerInput.getAttribute("placeholder")) ?? "";
    push((await composerInput.count()) === 1, `${viewportName} composer renders exactly one reply input`);
    push(composerInputClass.includes("rounded-none") && composerInputClass.includes("border-0"), `${viewportName} composer input is unboxed inside the dock`);
    push(composerPlaceholder === "輸入你的回應", `${viewportName} composer placeholder removes visible shortcut instructions`);
    push((await composerInput.getAttribute("aria-describedby")) === "legacy-theater-composer-help", `${viewportName} composer keeps keyboard help for assistive tech`);

    const composerSend = page.locator('[data-theater-legacy-composer-send="true"]');
    await composerSend.waitFor({ state: "visible", timeout: 10000 });
    push((await composerSend.count()) === 1, `${viewportName} composer renders exactly one send control`);
    push((await composerSend.getAttribute("aria-label")) === "送出演練回應", `${viewportName} composer send remains icon-only with aria label`);
    push(await composerSend.isDisabled(), `${viewportName} composer send is disabled before text entry`);

    const sideRail = page.locator('[data-theater-legacy-side-rail="true"]');
    await sideRail.waitFor({ state: "visible", timeout: 10000 });
    const pendingText = await sideRail.innerText({ timeout: 10000 });

    push(
      (await sideRail.getAttribute("data-theater-legacy-side-rail-card-free")) === "true",
      `${viewportName} legacy side rail declares card-free surface`,
    );
    push(
      (await sideRail.getAttribute("data-theater-legacy-side-rail-score")) === "pending",
      `${viewportName} legacy side rail starts with pending feedback state`,
    );
    push(pendingText.includes("演練情境") && pendingText.includes("Persona"), `${viewportName} side rail keeps persona context`);
    push(pendingText.includes("難度") && pendingText.includes("緊張度"), `${viewportName} side rail keeps difficulty and tension`);
    push(pendingText.includes("SPIN 摘要・無摘要"), `${viewportName} side rail keeps SPIN summary fallback`);
    push(pendingText.includes("結束演練後會生成摘要分數"), `${viewportName} side rail keeps pending feedback copy`);
    push((await sideRail.locator('[class*="rounded-lg"][class*="border"]').count()) === 0, `${viewportName} side rail avoids nested card boxes`);
    push((await page.locator('[data-route-b-stage-workspace="single-surface"]').count()) === 0, `${viewportName} legacy proof does not enter Route B surface`);
    push(!pendingText.includes("QUICKSTART THEATER"), `${viewportName} legacy proof does not enter Quickstart surface`);
    push(!(await hasHorizontalOverflow(page)), `${viewportName} legacy side rail pending state has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `legacy-side-rail-pending-${viewportName}.png`),
      fullPage: true,
    });

    await composerInput.fill("我想先確認你最擔心的是預算，還是保障內容不透明。");
    push(!(await composerSend.isDisabled()), `${viewportName} composer send enables after text entry`);
    await composerInput.press("Enter");

    const typingRow = page.locator('[data-theater-legacy-typing-row="true"]');
    const typingStrip = page.locator('[data-theater-legacy-typing-strip="true"]');
    await typingStrip.waitFor({ state: "visible", timeout: 10000 });
    const typingStripClass = (await typingStrip.getAttribute("class")) ?? "";
    push(await typingRow.isVisible(), `${viewportName} typing row appears while provider response is pending`);
    push(
      (await typingStrip.getAttribute("data-theater-legacy-typing-strip-card-free")) === "true",
      `${viewportName} typing state declares card-free strip`,
    );
    push(typingStripClass.includes("border-y") && !typingStripClass.includes("rounded-lg"), `${viewportName} typing state avoids card styling`);
    push((await page.locator('[aria-label="客戶正在回應"]').count()) === 1, `${viewportName} typing state keeps accessible progress label`);

    await page.getByText("我需要先知道你會不會一直推銷。").waitFor({ timeout: 30000 });
    push((await typingRow.count()) === 0, `${viewportName} typing row clears after provider response`);
    push(!(await scoreAction.isDisabled()), `${viewportName} score action enables after at least one turn`);

    await page.getByRole("button", { name: /結束並評分/ }).click();
    await page.waitForFunction(() => {
      const rail = document.querySelector('[data-theater-legacy-side-rail="true"]');
      return rail?.getAttribute("data-theater-legacy-side-rail-score") === "ready";
    }, null, { timeout: 30000 });

    const readyText = await sideRail.innerText({ timeout: 10000 });
    const completionStrip = page.locator('[data-theater-legacy-completion-strip="true"]');
    await completionStrip.waitFor({ state: "visible", timeout: 10000 });
    const completionStripClass = (await completionStrip.getAttribute("class")) ?? "";
    const completionStripText = await completionStrip.innerText({ timeout: 10000 });
    push(
      (await completionStrip.getAttribute("data-theater-legacy-completion-strip-card-free")) === "true",
      `${viewportName} completion state declares card-free strip`,
    );
    push(completionStripClass.includes("border-y") && !completionStripClass.includes("rounded-lg"), `${viewportName} completion state avoids card styling`);
    push(completionStripText.includes("這場演練已完成"), `${viewportName} completion strip keeps finished-state copy`);
    push((await page.getByLabel("輸入演練回應").count()) === 0, `${viewportName} completed session hides the reply input`);
    push((await page.locator('[data-theater-legacy-composer-send="true"]').count()) === 0, `${viewportName} completed session hides the send control`);
    push((await page.locator('[data-theater-legacy-score-action="true"]').count()) === 0, `${viewportName} completed session hides the score action`);
    await headerMetaTrigger.click();
    await headerMetaPopover.waitFor({ state: "visible", timeout: 10000 });
    const completedHeaderMetaText = await headerMetaPopover.innerText({ timeout: 10000 });
    push(completedHeaderMetaText.includes("已完成"), `${viewportName} header popover updates to completed status`);
    await page.keyboard.press("Escape");
    push(readyText.includes("評分摘要") && readyText.includes("8"), `${viewportName} side rail renders score summary`);
    for (const label of ["同理心", "提問力", "清晰度", "異議處理", "締結感"]) {
      push(readyText.includes(label), `${viewportName} side rail keeps score row ${label}`);
    }
    push(readyText.includes("錯失契機・2 項"), `${viewportName} side rail keeps missed-opportunity details summary`);
    push(readyText.includes("建議說法・2 項"), `${viewportName} side rail keeps improved-phrasing details summary`);
    push((await sideRail.locator('[data-theater-legacy-score-row="true"]').count()) === 5, `${viewportName} side rail renders five compact score rows`);
    push(!(await hasHorizontalOverflow(page)), `${viewportName} legacy side rail scored state has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `legacy-side-rail-scored-${viewportName}.png`),
      fullPage: true,
    });
  } finally {
    await context.close();
  }
}

function assertLegacySourceGuards() {
  const pageSource = readFileSync("src/app/(dashboard)/theater/[sessionId]/page.tsx", "utf8");
  const headerMetaBlock = extractSourceRange(
    pageSource,
    "function LegacyHeaderMetaPopover",
    "function TensionPill",
  );

  push(
    headerMetaBlock.includes('data-theater-legacy-header-meta-popover-card-free="true"') &&
      headerMetaBlock.includes('data-theater-legacy-header-meta-rows-surface="row-list"') &&
      headerMetaBlock.includes("rounded-none") &&
      headerMetaBlock.includes("shadow-none") &&
      headerMetaBlock.includes("ring-0") &&
      headerMetaBlock.includes("[animation:none]"),
    "legacy theater header meta source keeps card-free popover markers",
  );
  push(
    !headerMetaBlock.includes("/api/ai/theater/score") &&
      !headerMetaBlock.includes("data-route-b-stage-workspace"),
    "legacy theater header meta source does not depend on scoring or Route B surface",
  );
}

async function mockLegacyProviderRoutes(page) {
  await page.route("**/api/ai/theater", async (route) => {
    await delay(600);
    await route.fulfill({
      status: 200,
      contentType: "text/plain; charset=utf-8",
      body: "我需要先知道你會不會一直推銷。如果只是釐清風險，我可以先聽。",
    });
  });

  await page.route("**/api/ai/theater/score", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        empathy: 8,
        questioning: 8,
        clarity: 9,
        objectionHandling: 7,
        closing: 8,
        missedOpportunities: ["沒有先確認客戶最在意的預算界線。", "可以更早重述客戶的擔心。"],
        improvedPhrasing: ["我先不談商品，只確認你想避免的風險。", "如果今天只做一件事，我們先把保障缺口排順序。"],
      }),
    });
  });
}

async function launchBrowser() {
  const preferredChannel = process.env.PLAYWRIGHT_CHANNEL ?? "msedge";
  try {
    return await chromium.launch({ channel: preferredChannel });
  } catch (error) {
    if (process.env.PLAYWRIGHT_CHANNEL) throw error;
    return chromium.launch({ channel: "chrome" });
  }
}

function bindConsoleErrors(page) {
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
}

async function hasHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

function push(condition, label, detail = "") {
  checks.push({ status: condition ? "pass" : "fail", label, detail });
}

async function hasElementHorizontalOverflow(locator) {
  return locator.evaluate((node) => node.scrollWidth > node.clientWidth + 1);
}

function hasOnlyZeroBoxShadow(value) {
  if (!value || value === "none") return true;
  const lengths = [...value.matchAll(/-?\d*\.?\d+px/g)].map((match) => Number(match[0].replace("px", "")));
  return lengths.length > 0 && lengths.every((length) => Math.abs(length) < 0.001);
}

function hasOpaqueSurface(style) {
  if (Number(style.opacity) < 0.99) return false;
  if (!style.backgroundColor || style.backgroundColor === "transparent") return false;
  const rgbaAlpha = style.backgroundColor.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
  return !rgbaAlpha || Number(rgbaAlpha[1]) >= 0.99;
}

function extractSourceRange(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  if (start === -1) return "";
  const end = source.indexOf(endMarker, start + startMarker.length);
  return source.slice(start, end === -1 ? undefined : end);
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function loadEnvFile(path) {
  if (!existsSync(path)) return;

  const contents = readFileSync(path, "utf8");

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();

    if (!key || process.env[key] !== undefined) continue;

    process.env[key] = rawValue.replace(/^["']|["']$/g, "");
  }
}
