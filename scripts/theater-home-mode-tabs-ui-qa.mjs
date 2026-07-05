#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { buildRouteBHandoffFixture } from "./fixtures/route-b-handoff-fixture.mjs";

const require = createRequire(`${process.cwd()}/node_modules/playwright-core/`);
const { chromium } = require("playwright-core");

const baseUrl = process.env.DEMO_QA_BASE_URL ?? process.argv[2] ?? "http://localhost:3000";
const demoMemberEmail = process.env.DEMO_MEMBER_QA_EMAIL ?? "demo.member@asai.local";
const screenshotDir = resolve(
  process.env.DEMO_QA_SCREENSHOT_DIR ?? "docs/06_audits-and-reports/screenshots/modern-ui/theater-home-mode-tabs",
);
const handoff = buildRouteBHandoffFixture("route_b_home_entry_qa");

const checks = [];
const consoleErrors = [];
let createdSessionId = "";

mkdirSync(screenshotDir, { recursive: true });

await ensureEnterableSession();

const browser = await launchBrowser();

try {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 1000, isMobile: false },
    { name: "mobile", width: 390, height: 844, isMobile: true },
  ]) {
    await assertViewport(viewport);
  }
} finally {
  await browser.close();
}

for (const check of checks) {
  const icon = check.status === "pass" ? "PASS" : "FAIL";
  console.log(`${icon} ${check.label}${check.detail ? ` — ${check.detail}` : ""}`);
}

if (consoleErrors.length > 0) {
  console.log(`FAIL Console errors — ${consoleErrors.slice(0, 3).join(" | ")}`);
  process.exitCode = 1;
}

if (checks.some((check) => check.status === "fail")) {
  process.exitCode = 1;
}

async function assertViewport(viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.isMobile,
    extraHTTPHeaders: {
      "x-asai-demo-user-email": demoMemberEmail,
    },
  });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  try {
    await page.goto(`${baseUrl}/theater`, { waitUntil: "networkidle", timeout: 60000 });
    await page.getByRole("heading", { name: "AI 劇場演練" }).waitFor({ timeout: 30000 });

    const entryFlow = page.locator('[data-theater-entry-flow="true"]');
    await entryFlow.waitFor({ state: "visible", timeout: 10000 });
    push(await entryFlow.isVisible(), `${viewport.name} theater home renders one entry flow`);
    await assertHeaderActions(page, viewport.name);
    await assertSurfaceTabs(page, viewport.name);

    const modeTabs = page.locator('[data-theater-build-mode-tabs="true"]');
    await modeTabs.waitFor({ state: "visible", timeout: 10000 });
    push((await modeTabs.getByRole("tab").count()) === 3, `${viewport.name} theater home exposes three build-mode tabs`);
    push(
      (await page.locator('[data-theater-source-dock="true"]').count()) === 1,
      `${viewport.name} theater home uses one source dock`,
    );
    push(!(await hasElementHorizontalOverflow(modeTabs)), `${viewport.name} build-mode tab rail has no internal horizontal overflow`);

    const summary = page.locator("[data-theater-build-mode-summary]");
    await summary.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await summary.getAttribute("data-theater-build-mode-summary")) === "outline",
      `${viewport.name} theater home defaults to outline mode`,
    );
    await assertBuildModeSummary(summary, page, viewport.name, "outline");

    await modeTabs.getByRole("tab", { name: "帶客戶資料建場" }).click();
    push(
      (await summary.getAttribute("data-theater-build-mode-summary")) === "client",
      `${viewport.name} client build tab updates focused summary`,
    );
    push(
      (await summary.getAttribute("data-theater-source-panel")) === "client",
      `${viewport.name} client build tab updates source panel marker`,
    );
    push(
      (await modeTabs.getByRole("tab", { selected: true }).getAttribute("data-theater-build-mode-tab")) === "client",
      `${viewport.name} client build tab becomes selected`,
    );
    await assertBuildModeSummary(summary, page, viewport.name, "client");

    await modeTabs.getByRole("tab", { name: "從既有訪談轉入" }).click();
    push(
      (await summary.getAttribute("data-theater-build-mode-summary")) === "interview",
      `${viewport.name} interview tab updates focused summary`,
    );
    await assertBuildModeSummary(summary, page, viewport.name, "interview");

    await modeTabs.getByRole("tab", { name: "用劇場訪綱建場" }).click();
    push(
      (await summary.getAttribute("data-theater-build-mode-summary")) === "outline",
      `${viewport.name} outline tab restores focused summary`,
    );
    await assertBuildModeSummary(summary, page, viewport.name, "outline", { capture: true });
    await page.screenshot({
      path: resolve(screenshotDir, `theater-home-mode-tabs-${viewport.name}.png`),
      fullPage: true,
    });

    await page.getByRole("button", { name: /下一步：確認素材/ }).click();
    const activePanel = page.locator("[data-theater-source-panel]");
    await activePanel.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await activePanel.getAttribute("data-theater-source-panel")) === "outline",
      `${viewport.name} theater home renders one active setup panel`,
    );
    await assertSetupSurface(page, "outline", viewport.name);
    await assertLaunchDock(page, viewport.name, "outline");
    await assertSetupMode(page, "帶客戶資料建場", "client", viewport.name);
    await assertSetupMode(page, "從既有訪談轉入", "interview", viewport.name);
    await assertSetupMode(page, "用劇場訪綱建場", "outline", viewport.name);
    push(
      (await page.locator('[data-theater-launch-dock="true"]').count()) === 1,
      `${viewport.name} theater home keeps one launch dock`,
    );

    push(!(await hasHorizontalOverflow(page)), `${viewport.name} theater home has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `theater-home-launch-dock-${viewport.name}.png`),
      fullPage: true,
    });

    await page.locator('[data-theater-surface-tab="ENTER"]').click();
    const enterRowList = page.locator('[data-theater-enter-row-list="true"]');
    await enterRowList.waitFor({ state: "visible", timeout: 10000 });
    const enterRows = page.locator('[data-theater-enter-row="true"]');
    push((await enterRows.count()) > 0, `${viewport.name} theater home renders enter row list`);
    push(
      (await page.locator(`a[href="/theater/${createdSessionId}"]`).count()) === 1,
      `${viewport.name} theater home includes newly created Route B row`,
    );
    push(!(await hasElementHorizontalOverflow(enterRowList)), `${viewport.name} enter row list has no internal horizontal overflow`);
    push(!(await hasHorizontalOverflow(page)), `${viewport.name} theater enter surface has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `theater-home-enter-row-list-${viewport.name}.png`),
      fullPage: true,
    });
  } finally {
    await context.close();
  }
}

async function assertBuildModeSummary(summary, page, viewportName, mode, options = {}) {
  await summary.waitFor({ state: "visible", timeout: 10000 });
  const className = (await summary.getAttribute("class")) ?? "";
  push(
    (await summary.getAttribute("data-theater-build-mode-summary-card-free")) === "true" &&
      (await summary.getAttribute("data-theater-build-mode-summary-surface")) === "inline-rail" &&
      className.includes("border-y") &&
      !className.includes("rounded-xl") &&
      (await summary.locator('[data-slot="card"]').count()) === 0,
    `${viewportName} ${mode} build-mode summary is an inline card-free rail`,
    className,
  );

  const trigger = summary.locator('[data-theater-build-mode-summary-trigger="true"]');
  await trigger.waitFor({ state: "visible", timeout: 10000 });
  push(
    (await trigger.getAttribute("aria-label")) === "查看建場方式說明",
    `${viewportName} ${mode} build-mode details are behind an icon label`,
  );
  await trigger.click();

  const popover = page.locator('[data-theater-build-mode-summary-popover="true"]');
  await popover.waitFor({ state: "visible", timeout: 10000 });
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-theater-build-mode-summary-popover="true"]');
    if (!(node instanceof HTMLElement)) return false;
    return Number(getComputedStyle(node).opacity) >= 0.99;
  }, null, { timeout: 10000 });

  const popoverClassName = (await popover.getAttribute("class")) ?? "";
  const popoverShadow = await popover.evaluate((node) => getComputedStyle(node).boxShadow);
  push(
    (await popover.getAttribute("data-theater-build-mode-summary-popover-card-free")) === "true" &&
      popoverClassName.includes("rounded-none") &&
      popoverClassName.includes("shadow-none") &&
      popoverClassName.includes("ring-0") &&
      (await popover.locator('[data-slot="card"]').count()) === 0 &&
      hasOnlyZeroBoxShadow(popoverShadow),
    `${viewportName} ${mode} build-mode summary popover is card-free`,
    `${popoverClassName} shadow=${popoverShadow}`,
  );
  push(
    (await popover.innerText()).length > 20,
    `${viewportName} ${mode} build-mode summary popover keeps explanatory copy`,
  );

  if (options.capture) {
    await page.screenshot({
      path: resolve(screenshotDir, `theater-home-mode-summary-popover-${viewportName}.png`),
      fullPage: true,
    });
  }

  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden", timeout: 10000 });
}

async function assertHeaderActions(page, viewportName) {
  const headerActions = page.locator('[data-theater-header-actions="true"]');
  await headerActions.waitFor({ state: "visible", timeout: 10000 });
  push((await headerActions.locator('[data-theater-utility-rail="true"]').count()) === 1, `${viewportName} header keeps one utility rail`);
  const utilityTriggers = headerActions.locator("[data-theater-utility-trigger]");
  push((await utilityTriggers.count()) === 1, `${viewportName} header consolidates utility actions into one icon trigger`);
  push(
    (await headerActions.locator('[data-theater-utility-trigger="review"], [data-theater-utility-trigger="history"]').count()) === 0,
    `${viewportName} header removes separate review/history triggers`,
  );

  const activityTrigger = headerActions.locator('[data-theater-utility-trigger="activity"]');
  const triggerClass = (await activityTrigger.getAttribute("class")) ?? "";
  const triggerLabel = (await activityTrigger.getAttribute("aria-label")) ?? "";
  push(triggerLabel.startsWith("劇場活動"), `${viewportName} activity trigger has an accessible workbench label`, triggerLabel);
  push(!triggerClass.includes("border-hairline"), `${viewportName} activity trigger removes individual bordered button chrome`);
  push(!triggerClass.includes("bg-paper"), `${viewportName} activity trigger removes individual paper pill`);

  const surfaceTabs = headerActions.locator('[data-theater-surface-tabs="true"]');
  push((await surfaceTabs.count()) === 0, `${viewportName} header actions do not contain surface tabs`);
  push(!(await hasElementHorizontalOverflow(headerActions)), `${viewportName} header actions have no internal horizontal overflow`);

  await activityTrigger.click();
  const activityPopover = page.locator('[data-theater-activity-popover="true"]');
  await activityPopover.waitFor({ state: "visible", timeout: 10000 });
  const activityPopoverClass = (await activityPopover.getAttribute("class")) ?? "";
  const activityPopoverShadow = await activityPopover.evaluate((node) => getComputedStyle(node).boxShadow);
  push(
    (await activityPopover.getAttribute("data-theater-activity-popover-card-free")) === "true" &&
      (await activityPopover.getAttribute("data-theater-activity-popover-surface")) === "icon-tabs" &&
      activityPopoverClass.includes("rounded-none") &&
      activityPopoverClass.includes("shadow-none") &&
      activityPopoverClass.includes("ring-0") &&
      hasOnlyZeroBoxShadow(activityPopoverShadow),
    `${viewportName} activity popover is one card-free tabbed surface`,
    `${activityPopoverClass} shadow=${activityPopoverShadow}`,
  );

  const activityTabs = activityPopover.locator('[data-theater-activity-tabs="true"]');
  push((await activityTabs.count()) === 1, `${viewportName} activity popover contains one icon tab rail`);
  push((await activityTabs.getByRole("tab").count()) === 2, `${viewportName} activity popover exposes review/history tabs`);
  const reviewTab = activityTabs.locator('[data-theater-activity-tab="review"]');
  const historyTab = activityTabs.locator('[data-theater-activity-tab="history"]');
  push(
    (await reviewTab.getAttribute("aria-controls")) === "theater-activity-review-panel" &&
      (await historyTab.getAttribute("aria-controls")) === "theater-activity-history-panel",
    `${viewportName} activity tabs are associated with panels`,
  );

  push((await reviewTab.getAttribute("aria-selected")) === "true", `${viewportName} activity popover defaults to review tab`);
  const reviewPanel = activityPopover.locator('[data-theater-activity-panel="review"]');
  await reviewPanel.waitFor({ state: "visible", timeout: 10000 });
  push((await reviewPanel.locator('[data-theater-review-counts="true"]').count()) === 1, `${viewportName} review panel keeps inline counts`);
  push((await reviewPanel.innerText()).includes("不代表正式法遵處置"), `${viewportName} review panel keeps safety boundary copy`);
  push((await reviewPanel.locator(".rounded-lg").count()) === 0, `${viewportName} review panel has no rounded card rows`);
  push(!(await hasElementHorizontalOverflow(reviewPanel)), `${viewportName} review panel has no internal horizontal overflow`);

  await reviewTab.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => {
    const history = document.querySelector('[data-theater-activity-tab="history"]');
    return history?.getAttribute("aria-selected") === "true" && document.activeElement === history;
  }, null, { timeout: 10000 });
  const historyPanel = activityPopover.locator('[data-theater-activity-panel="history"]');
  await historyPanel.waitFor({ state: "visible", timeout: 10000 });
  push((await historyPanel.locator('[data-theater-history-row-list="true"]').count()) === 1, `${viewportName} history panel keeps recent session links`);
  push((await historyPanel.locator(".rounded-lg").count()) === 0, `${viewportName} history panel has no rounded card rows`);
  push(!(await hasElementHorizontalOverflow(historyPanel)), `${viewportName} history panel has no internal horizontal overflow`);

  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => {
    const review = document.querySelector('[data-theater-activity-tab="review"]');
    return review?.getAttribute("aria-selected") === "true" && document.activeElement === review;
  }, null, { timeout: 10000 });
  await historyTab.focus();
  await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector('[data-theater-activity-tab="history"]')?.getAttribute("aria-selected") === "true", null, {
    timeout: 10000,
  });
  await reviewTab.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('[data-theater-activity-tab="review"]')?.getAttribute("aria-selected") === "true", null, {
    timeout: 10000,
  });

  await page.screenshot({
    path: resolve(screenshotDir, `theater-home-activity-popover-${viewportName}.png`),
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await activityPopover.waitFor({ state: "hidden", timeout: 10000 });
  push(await activityTrigger.evaluate((node) => document.activeElement === node), `${viewportName} activity popover returns focus to trigger after Escape`);
}

async function assertSurfaceTabs(page, viewportName) {
  const surfaceTabs = page.locator('[data-theater-surface-tabs="true"]');
  await surfaceTabs.waitFor({ state: "visible", timeout: 10000 });
  push((await surfaceTabs.count()) === 1, `${viewportName} theater home keeps one surface tablist`);
  push((await surfaceTabs.getByRole("tab").count()) === 2, `${viewportName} surface tablist exposes build and enter tabs`);
  push(
    (await surfaceTabs.getByRole("tab", { selected: true }).getAttribute("data-theater-surface-tab")) === "BUILD",
    `${viewportName} surface tablist defaults to build`,
  );
  push((await page.locator('[data-theater-surface-panel="BUILD"]').count()) === 1, `${viewportName} build surface panel is visible by default`);

  await surfaceTabs.getByRole("tab", { name: "進入" }).click();
  const enterPanel = page.locator('[data-theater-surface-panel="ENTER"]');
  await enterPanel.waitFor({ state: "visible", timeout: 10000 });
  push(
    (await surfaceTabs.getByRole("tab", { selected: true }).getAttribute("data-theater-surface-tab")) === "ENTER",
    `${viewportName} surface tablist switches to enter`,
  );
  push((await enterPanel.locator('[data-theater-enter-row-list="true"]').count()) === 1, `${viewportName} enter surface panel shows row list`);
  push((await page.locator('[data-theater-build-mode-tabs="true"]').count()) === 0, `${viewportName} enter surface hides build-mode tabs`);

  await surfaceTabs.getByRole("tab", { name: "建立" }).click();
  const buildPanel = page.locator('[data-theater-surface-panel="BUILD"]');
  await buildPanel.waitFor({ state: "visible", timeout: 10000 });
  push(
    (await surfaceTabs.getByRole("tab", { selected: true }).getAttribute("data-theater-surface-tab")) === "BUILD",
    `${viewportName} surface tablist returns to build`,
  );
  push((await buildPanel.locator('[data-theater-build-mode-tabs="true"]').count()) === 1, `${viewportName} build surface restores build-mode tabs`);
  push(!(await hasElementHorizontalOverflow(surfaceTabs)), `${viewportName} surface tablist has no internal horizontal overflow`);
}

async function assertSetupMode(page, tabName, mode, viewportName) {
  await page.getByRole("button", { name: /返回選方式/ }).click();
  const modeTabs = page.locator('[data-theater-build-mode-tabs="true"]');
  await modeTabs.waitFor({ state: "visible", timeout: 10000 });
  await modeTabs.getByRole("tab", { name: tabName }).click();
  await page.getByRole("button", { name: /下一步：確認素材/ }).click();
  await assertSetupSurface(page, mode, viewportName);
  await assertLaunchDock(page, viewportName, mode);
}

async function assertSetupSurface(page, mode, viewportName) {
  const activePanel = page.locator("[data-theater-source-panel]");
  await activePanel.waitFor({ state: "visible", timeout: 10000 });
  push(
    (await activePanel.getAttribute("data-theater-source-panel")) === mode,
    `${viewportName} ${mode} setup panel is active`,
  );

  const setupSurface = activePanel.locator(`[data-theater-setup-surface="${mode}"][data-theater-setup-card-free="true"]`);
  await setupSurface.waitFor({ state: "visible", timeout: 10000 });
  push((await setupSurface.count()) === 1, `${viewportName} ${mode} setup panel is card-free`);
  push((await activePanel.locator(".shadow-none").count()) === 0, `${viewportName} ${mode} setup panel has no Card shadow shell`);
  push(!(await hasElementHorizontalOverflow(activePanel)), `${viewportName} ${mode} setup panel has no internal horizontal overflow`);
  await assertSetupInfoPopover(page, activePanel, mode, viewportName);
}

async function assertSetupInfoPopover(page, activePanel, mode, viewportName) {
  const trigger = activePanel.locator(`[data-theater-setup-info-trigger="${mode}"]`);
  await trigger.waitFor({ state: "visible", timeout: 10000 });
  await trigger.click();

  const popover = page.locator(`[data-theater-setup-info-popover="${mode}"]`);
  await popover.waitFor({ state: "visible", timeout: 10000 });
  await page.waitForFunction((activeMode) => {
    const node = document.querySelector(`[data-theater-setup-info-popover="${activeMode}"]`);
    if (!(node instanceof HTMLElement)) return false;
    return Number(getComputedStyle(node).opacity) >= 0.99;
  }, mode, { timeout: 10000 });

  const popoverClassName = (await popover.getAttribute("class")) ?? "";
  const popoverShadow = await popover.evaluate((node) => getComputedStyle(node).boxShadow);
  push(
    (await popover.getAttribute("data-theater-setup-info-popover-card-free")) === "true" &&
      popoverClassName.includes("rounded-none") &&
      popoverClassName.includes("shadow-none") &&
      popoverClassName.includes("ring-0") &&
      (await popover.locator('[data-slot="card"]').count()) === 0 &&
      hasOnlyZeroBoxShadow(popoverShadow),
    `${viewportName} ${mode} setup info popover is card-free`,
    `${popoverClassName} shadow=${popoverShadow}`,
  );
  push(
    (await popover.innerText()).length > 20,
    `${viewportName} ${mode} setup info popover keeps explanatory detail`,
  );
  if (mode === "interview") {
    push(
      (await popover.locator(".rounded-lg").count()) === 0,
      `${viewportName} ${mode} setup persona popover avoids rounded card rows`,
    );
  }

  if (mode === "outline") {
    await page.screenshot({
      path: resolve(screenshotDir, `theater-home-setup-info-popover-${viewportName}.png`),
      fullPage: true,
    });
  }

  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden", timeout: 10000 });
}

async function assertLaunchDock(page, viewportName, mode) {
  const launchDock = page.locator('[data-theater-launch-dock="true"]');
  await launchDock.waitFor({ state: "visible", timeout: 10000 });
  push((await launchDock.getAttribute("data-theater-launch-dock-style")) === "strip", `${viewportName} ${mode} launch dock is a strip`);
  push(
    (await launchDock.getAttribute("data-theater-launch-dock-card-free")) === "true",
    `${viewportName} ${mode} launch dock is card-free`,
  );
  const launchDockClassName = (await launchDock.getAttribute("class")) ?? "";
  push(!launchDockClassName.includes("rounded-2xl"), `${viewportName} ${mode} launch dock removes large rounded card shell`);
  push(!launchDockClassName.includes("bg-ink"), `${viewportName} ${mode} launch dock removes inverted card background`);
  push(!launchDockClassName.includes("text-paper"), `${viewportName} ${mode} launch dock removes inverted text color`);
  push(!launchDockClassName.includes("p-5"), `${viewportName} ${mode} launch dock removes large card padding`);
  push(
    (await launchDock.locator('[data-theater-launch-primary="true"]').count()) === 1,
    `${viewportName} ${mode} launch dock keeps one primary launch button`,
  );
  push(
    (await launchDock.locator('[data-theater-launch-note="true"]').count()) === 1,
    `${viewportName} ${mode} launch dock keeps one concise note`,
  );
  const statCount = await launchDock.locator('[data-theater-launch-stat="true"]').count();
  push(
    statCount === (mode === "interview" ? 4 : 2),
    `${viewportName} ${mode} launch dock keeps expected stat count`,
    `count=${statCount}`,
  );
  const box = await launchDock.boundingBox();
  const maxHeight = viewportName === "mobile" ? 170 : 96;
  push(Boolean(box) && box.height <= maxHeight, `${viewportName} ${mode} launch dock remains compact`, box ? `height=${box.height}` : "");
  push(!(await hasElementHorizontalOverflow(launchDock)), `${viewportName} ${mode} launch dock has no internal horizontal overflow`);
}

async function ensureEnterableSession() {
  const response = await fetch(`${baseUrl}/api/theater/route-b/sessions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-asai-demo-user-email": demoMemberEmail,
    },
    body: JSON.stringify({ handoff, isDemo: true }),
  });
  const body = await response.json().catch(() => null);
  createdSessionId = body?.session?.id ?? "";

  push(
    response.status === 201 && Boolean(createdSessionId),
    "theater home QA creates enterable Route B session",
    `status=${response.status} session=${createdSessionId}`,
  );
  push(body?.session?.provider?.callAttempted === false, "created enterable session remains no-provider");
  push(body?.session?.provider?.usageLogWritten === false, "created enterable session does not fake AiUsageLog");
}

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome" });
  } catch {
    return chromium.launch();
  }
}

async function hasHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

async function hasElementHorizontalOverflow(locator) {
  return locator.evaluate((element) => element.scrollWidth > element.clientWidth + 1);
}

function hasOnlyZeroBoxShadow(value) {
  if (!value || value === "none") return true;
  const normalized = value.replace(/\s+/g, " ").toLowerCase();
  return !/(^|[\s,])-?\d*\.?\d+(?:px|rem|em)/.test(normalized.replace(/0(?:px|rem|em)/g, "0"));
}

function push(condition, label, detail = "") {
  checks.push({
    status: condition ? "pass" : "fail",
    label,
    detail,
  });
}
