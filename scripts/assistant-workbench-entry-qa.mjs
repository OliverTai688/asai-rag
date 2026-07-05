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
  process.env.DEMO_QA_SCREENSHOT_DIR ?? "docs/06_audits-and-reports/screenshots/modern-ui/assistant-workbench-entry",
);

const checks = [];
const consoleErrors = [];
const forbiddenAssistantClassFragments = [
  "bg-[#F7FAFF]",
  "bg-[#EBF3FB]",
  "bg-red",
  "bg-orange",
  "bg-blue",
  "text-red",
  "text-orange",
  "shadow-sm",
  "rounded-2xl",
  "rounded-xl",
];

mkdirSync(screenshotDir, { recursive: true });

assertAssistantSourceGuards();
await runAssistantWorkbenchProof();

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

async function runAssistantWorkbenchProof() {
  const browser = await launchBrowser();

  try {
    await assertAssistantWorkbench(browser, "desktop", { width: 1440, height: 1000 });
    await assertAssistantWorkbench(browser, "mobile", { width: 390, height: 844 }, true);
  } finally {
    await browser.close();
  }
}

async function assertAssistantWorkbench(browser, viewportName, viewport, isMobile = false) {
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
  let assistantChatRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/ai/chat")) assistantChatRequests += 1;
  });

  try {
    await page.goto(`${baseUrl}/dashboard`, {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    await page.addStyleTag({
      content: "nextjs-portal { pointer-events: none !important; }",
    });

    if (isMobile) {
      await page.getByLabel("開啟導覽選單").click();
    }

    const assistantEntry = await firstVisible(page.locator('[data-sidebar-item="ask-asai"]'), 30000);
    push(
      (await assistantEntry.getAttribute("data-assistant-scope")) === "member-own-assigned",
      `${viewportName} assistant entry keeps member-owned assistant scope`,
    );
    push(
      Boolean(await assistantEntry.getAttribute("data-sidebar-boundary")),
      `${viewportName} assistant entry keeps sidebar data boundary marker`,
    );
    const mainBoxBeforeAssistant = await page.locator("main").first().boundingBox();
    await assistantEntry.click();

    const panel = page.locator('[data-global-assistant-panel="true"]');
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-global-assistant-panel="true"]');
      return node?.getAttribute("data-global-assistant-panel-state") === "open" &&
        node?.getAttribute("data-global-assistant-panel-card-free") === "true";
    }, null, { timeout: 30000 });
    if (isMobile) {
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-global-assistant-panel="true"]');
        if (!(node instanceof HTMLElement)) return false;
        const rect = node.getBoundingClientRect();
        return Math.abs(window.innerWidth - rect.right) < 2;
      }, null, { timeout: 10000 });
    }
    const panelClass = (await panel.getAttribute("class")) ?? "";
    push(panelClass.includes("border-hairline") && !panelClass.includes("shadow-xl"), `${viewportName} assistant panel is a card-free rail`);
    const panelStyle = await panel.evaluate((node) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return {
        left: rect.left,
        position: style.position,
        right: window.innerWidth - rect.right,
        height: rect.height,
        width: rect.width,
      };
    });
    const mobileBackdrop = page.locator('[data-global-assistant-mobile-backdrop="true"]');
    if (isMobile) {
      const mainBox = await page.locator("main").first().boundingBox();
      await mobileBackdrop.waitFor({ state: "visible", timeout: 10000 });
      const mobileBackdropClass = (await mobileBackdrop.getAttribute("class")) ?? "";
      const closeButton = page.locator('[data-global-assistant-close="true"]');
      const closeButtonFocused = await closeButton.evaluate((node) => node === document.activeElement);
      push(
        (await panel.getAttribute("data-global-assistant-mobile-surface")) === "overlay" &&
          (await panel.getAttribute("data-global-assistant-responsive-surface")) === "mobile-overlay desktop-rail" &&
          (await panel.getAttribute("data-global-assistant-focus-managed")) === "true" &&
          panelStyle.position === "fixed" &&
          Math.abs(panelStyle.right) < 1 &&
          panelStyle.width <= viewport.width &&
          panelStyle.width >= Math.min(320, viewport.width - 40) &&
          panelStyle.height >= viewport.height - 2,
        `${viewportName} assistant opens as a mobile overlay sheet`,
        JSON.stringify(panelStyle),
      );
      push(
        (mainBox?.width ?? 0) >= viewport.width - 4 &&
          Math.abs((mainBox?.width ?? 0) - (mainBoxBeforeAssistant?.width ?? 0)) < 2,
        `${viewportName} dashboard keeps full width behind assistant overlay`,
        JSON.stringify({ before: mainBoxBeforeAssistant, after: mainBox }),
      );
      push(
        (await mobileBackdrop.getAttribute("data-global-assistant-mobile-backdrop-card-free")) === "true" &&
          mobileBackdropClass.includes("bg-background/60") &&
          !mobileBackdropClass.includes("shadow"),
        `${viewportName} assistant mobile backdrop is card-free`,
      );
      push(closeButtonFocused, `${viewportName} assistant mobile overlay moves focus to the close icon`);
    } else {
      push(
        !(await mobileBackdrop.isVisible().catch(() => false)),
        `${viewportName} assistant mobile backdrop stays hidden on desktop`,
      );
    }

    const header = page.locator('[data-global-assistant-header="true"]');
    await header.waitFor({ state: "visible", timeout: 10000 });
    const headerClass = (await header.getAttribute("class")) ?? "";
    push(headerClass.includes("border-hairline") && headerClass.includes("bg-background"), `${viewportName} assistant header uses semantic flat styling`);
    push((await header.innerText()).includes("誠問 AI"), `${viewportName} assistant header keeps brand label`);

    const infoTrigger = page.locator('[data-global-assistant-info-trigger="true"]');
    await infoTrigger.waitFor({ state: "visible", timeout: 10000 });
    push((await infoTrigger.getAttribute("aria-label")) === "誠問 AI 工作台資訊", `${viewportName} assistant info is behind an icon label`);
    await infoTrigger.click();
    const infoPopover = page.locator('[data-global-assistant-info-popover="true"]');
    await infoPopover.waitFor({ state: "visible", timeout: 10000 });
    const infoPopoverClass = (await infoPopover.getAttribute("class")) ?? "";
    const infoPopoverShadow = await infoPopover.evaluate((node) => getComputedStyle(node).boxShadow);
    const infoPopoverText = (await infoPopover.textContent({ timeout: 10000 })) ?? "";
    push(
      infoPopoverText.includes("Sincere Question Copilot") ||
        infoPopoverText.includes("下一步建議") ||
        infoPopoverText.includes("目前聚焦"),
      `${viewportName} assistant info popover keeps workbench context`,
    );
    push(
      (await infoPopover.getAttribute("data-global-assistant-info-popover-card-free")) === "true" &&
        infoPopoverClass.includes("rounded-none") &&
        infoPopoverClass.includes("shadow-none") &&
        infoPopoverClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(infoPopoverShadow),
      `${viewportName} assistant info popover shell is card-free`,
      `${infoPopoverClass} shadow=${infoPopoverShadow}`,
    );
    push(
      (await infoPopover.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} assistant info popover avoids nested card surfaces`,
    );
    await page.keyboard.press("Escape");

    const workbenchSwitchTrigger = page.locator('[data-global-assistant-workbench-switch-trigger="true"]');
    await workbenchSwitchTrigger.waitFor({ state: "visible", timeout: 10000 });
    push((await workbenchSwitchTrigger.getAttribute("aria-label")) === "切換 AI 工作台", `${viewportName} assistant workbench switch is behind an icon label`);
    await workbenchSwitchTrigger.click();
    const workbenchSwitchPopover = page.locator('[data-global-assistant-workbench-switch-popover="true"]');
    await workbenchSwitchPopover.waitFor({ state: "visible", timeout: 10000 });
    await page.mouse.move(4, 4);
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-global-assistant-workbench-switch-popover="true"]');
      if (!(node instanceof HTMLElement)) return false;
      return Number(getComputedStyle(node).opacity) >= 0.99;
    }, null, { timeout: 10000 });
    const workbenchSwitchPopoverClass = (await workbenchSwitchPopover.getAttribute("class")) ?? "";
    const workbenchSwitchPopoverShadow = await workbenchSwitchPopover.evaluate((node) => getComputedStyle(node).boxShadow);
    const workbenchSwitchPopoverStyle = await workbenchSwitchPopover.evaluate((node) => {
      const style = getComputedStyle(node);
      return { backgroundColor: style.backgroundColor, opacity: style.opacity };
    });
    const workbenchTabs = workbenchSwitchPopover.locator('[data-global-assistant-workbench-tabs="true"]');
    const workbenchTabTriggers = workbenchTabs.locator("[data-global-assistant-workbench-tab]");
    const assistantWorkbenchTab = workbenchSwitchPopover.locator('[data-global-assistant-workbench-tab="assistant"]');
    const interviewWorkbenchTab = workbenchSwitchPopover.locator('[data-global-assistant-workbench-tab="interview"]');
    const theaterWorkbenchTab = workbenchSwitchPopover.locator('[data-global-assistant-workbench-tab="theater"]');
    push(
      (await workbenchSwitchPopover.getAttribute("data-global-assistant-workbench-switch-popover-card-free")) === "true" &&
        (await workbenchSwitchPopover.getAttribute("data-global-assistant-workbench-switch-surface")) === "icon-tabs-focused-panel" &&
        workbenchSwitchPopoverClass.includes("rounded-none") &&
        workbenchSwitchPopoverClass.includes("shadow-none") &&
        workbenchSwitchPopoverClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(workbenchSwitchPopoverShadow),
      `${viewportName} assistant workbench switch opens as a card-free popover`,
      `${workbenchSwitchPopoverClass} shadow=${workbenchSwitchPopoverShadow}`,
    );
    push(
      hasOpaqueSurface(workbenchSwitchPopoverStyle),
      `${viewportName} assistant workbench switch popover has an opaque reading surface`,
      JSON.stringify(workbenchSwitchPopoverStyle),
    );
    push(
      (await workbenchSwitchPopover.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} assistant workbench switch popover avoids nested card surfaces`,
    );
    push(
      (await workbenchTabs.count()) === 1 &&
        (await workbenchTabs.getAttribute("role")) === "tablist" &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-switch-list="true"]').getAttribute("role")) === "tablist" &&
        (await workbenchTabTriggers.count()) === 3 &&
        (await workbenchTabTriggers.locator("svg").count()) === 3 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-tab-icon-only="true"]').count()) === 3 &&
        (await assistantWorkbenchTab.getAttribute("aria-label")) === "問誠問 AI" &&
        (await interviewWorkbenchTab.getAttribute("aria-label")) === "AI 了解客戶" &&
        (await theaterWorkbenchTab.getAttribute("aria-label")) === "AI 劇場演練",
      `${viewportName} assistant workbench switch renders labeled icon tabs`,
    );
    const assistantWorkbenchCurrent = workbenchSwitchPopover.locator('[data-global-assistant-workbench-current="assistant"]');
    const assistantWorkbenchText = await assistantWorkbenchCurrent.innerText({ timeout: 10000 });
    push(
      (await assistantWorkbenchTab.getAttribute("aria-selected")) === "true" &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-panel="assistant"]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-panel]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-row]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-link]').count()) === 0 &&
      (await assistantWorkbenchCurrent.getAttribute("aria-current")) === "true" &&
        assistantWorkbenchText.includes("問誠問 AI") &&
        assistantWorkbenchText.includes("目前") &&
        (await assistantWorkbenchCurrent.locator("a,button,[tabindex]").count()) === 0,
      `${viewportName} assistant workbench switch starts on one current assistant panel without fake disabled control`,
      assistantWorkbenchText,
    );
    await assistantWorkbenchTab.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-global-assistant-workbench-tab") === "interview";
    }, null, { timeout: 10000 });
    const interviewWorkbenchLink = workbenchSwitchPopover.locator('[data-global-assistant-workbench-link="interview"]');
    push(
      (await interviewWorkbenchTab.getAttribute("aria-selected")) === "true" &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-panel="interview"]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-panel]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-row]').count()) === 1 &&
        (await interviewWorkbenchLink.count()) === 1 &&
        ((await interviewWorkbenchLink.getAttribute("href")) ?? "").endsWith("/interview"),
      `${viewportName} assistant workbench switch keyboard-selects interview route panel`,
    );
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-global-assistant-workbench-tab") === "theater";
    }, null, { timeout: 10000 });
    const theaterWorkbenchLink = workbenchSwitchPopover.locator('[data-global-assistant-workbench-link="theater"]');
    push(
      (await theaterWorkbenchTab.getAttribute("aria-selected")) === "true" &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-panel="theater"]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-panel]').count()) === 1 &&
        (await workbenchSwitchPopover.locator('[data-global-assistant-workbench-row]').count()) === 1 &&
        (await theaterWorkbenchLink.count()) === 1 &&
        ((await theaterWorkbenchLink.getAttribute("href")) ?? "").endsWith("/theater"),
      `${viewportName} assistant workbench switch keyboard-selects theater route panel`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `assistant-workbench-switch-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    if (await workbenchSwitchPopover.isVisible()) {
      await page.keyboard.press("Escape");
    }
    await workbenchSwitchPopover.waitFor({ state: "hidden", timeout: 10000 });
    push(
      (await panel.getAttribute("data-global-assistant-panel-state")) === "open",
      `${viewportName} assistant workbench switch escape keeps the workbench open`,
    );

    const tabRail = page.locator('[data-global-assistant-tab-rail-card-free="true"]');
    await tabRail.waitFor({ state: "visible", timeout: 10000 });
    const tabRailClass = (await tabRail.getAttribute("class")) ?? "";
    const tabTriggers = tabRail.locator("[data-global-assistant-tab-trigger]");
    push(
      tabRailClass.includes("border-y") &&
        tabRailClass.includes("rounded-none") &&
        (await tabRail.getAttribute("data-global-assistant-tab-rail-surface")) === "icon-tabs" &&
        !/rounded-(lg|xl|2xl)|shadow-/.test(tabRailClass),
      `${viewportName} assistant tab rail is card-free icon tabs`,
      tabRailClass,
    );
    push(
      (await tabTriggers.count()) === 2 &&
        (await tabTriggers.locator("svg").count()) === 2 &&
        (await tabTriggers.filter({ hasText: "AI 洞察" }).getAttribute("aria-label")) === "AI 洞察" &&
        (await tabTriggers.filter({ hasText: "智能對話" }).getAttribute("aria-label")) === "智能對話" &&
        (await page.locator('[data-global-assistant-tab-trigger-icon-only="true"]').count()) === 2,
      `${viewportName} assistant tab rail uses labeled icon-only triggers`,
    );
    const insightsTab = panel.getByRole("tab", { name: "AI 洞察" });
    const chatTab = panel.getByRole("tab", { name: "智能對話" });
    await insightsTab.waitFor({ state: "visible", timeout: 10000 });
    await chatTab.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await insightsTab.count()) === 1 &&
        (await chatTab.count()) === 1 &&
        (await insightsTab.getAttribute("data-active")) !== null,
      `${viewportName} assistant icon tabs expose named tab roles and active state`,
    );
    await insightsTab.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-global-assistant-tab-trigger") === "chat";
    }, null, { timeout: 10000 });
    if ((await chatTab.getAttribute("data-active")) === null) {
      await page.keyboard.press("Enter");
    }
    await page.locator('[data-global-assistant-chat="true"]').waitFor({ state: "visible", timeout: 10000 });
    push(
      (await chatTab.getAttribute("data-active")) !== null &&
        (await page.locator('[data-global-assistant-chat="true"]').isVisible()),
      `${viewportName} assistant icon tabs move to chat by keyboard`,
    );
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-global-assistant-tab-trigger") === "insights";
    }, null, { timeout: 10000 });
    if ((await insightsTab.getAttribute("data-active")) === null) {
      await page.keyboard.press("Enter");
    }
    await page.locator('[data-global-assistant-insights="true"]').waitFor({ state: "visible", timeout: 10000 });
    push(
      (await insightsTab.getAttribute("data-active")) !== null &&
        (await page.locator('[data-global-assistant-insights="true"]').isVisible()),
      `${viewportName} assistant icon tabs return to insights by keyboard`,
    );

    const insights = page.locator('[data-global-assistant-insights="true"]');
    await insights.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await insights.getAttribute("data-global-assistant-insights-card-free")) === "true",
      `${viewportName} assistant insights declare card-free surface`,
    );
    const signalRail = page.locator('[data-global-assistant-signal-rail="true"]');
    const signalRailClass = (await signalRail.getAttribute("class")) ?? "";
    push(
      (await signalRail.getAttribute("data-global-assistant-signal-rail-card-free")) === "true" &&
        signalRailClass.includes("border-y") &&
        !signalRailClass.includes("rounded-"),
      `${viewportName} assistant risk signals render as a flat rail`,
    );
    push((await page.locator('[data-global-assistant-signal-row="true"]').count()) >= 2, `${viewportName} assistant risk rail keeps signal rows`);
    push(
      !(await hasForbiddenClassFragment(insights, forbiddenAssistantClassFragments)),
      `${viewportName} assistant insights avoid old card/color class fragments`,
    );
    const heatTrigger = page.locator('[data-global-assistant-heat-trigger="true"]');
    await heatTrigger.waitFor({ state: "visible", timeout: 10000 });
    push((await heatTrigger.getAttribute("aria-label")) === "查看客戶互動熱度", `${viewportName} assistant heat signal is collapsed behind an icon`);
    await heatTrigger.click();
    const heatPopover = page.locator('[data-global-assistant-heat-popover="true"]');
    await heatPopover.waitFor({ state: "visible", timeout: 10000 });
    await page.mouse.move(4, 4);
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-global-assistant-heat-popover="true"]');
      if (!(node instanceof HTMLElement)) return false;
      return Number(getComputedStyle(node).opacity) >= 0.99;
    }, null, { timeout: 10000 });
    const heatPopoverClass = (await heatPopover.getAttribute("class")) ?? "";
    const heatPopoverShadow = await heatPopover.evaluate((node) => getComputedStyle(node).boxShadow);
    const heatPopoverStyle = await heatPopover.evaluate((node) => {
      const style = getComputedStyle(node);
      return { backgroundColor: style.backgroundColor, opacity: style.opacity };
    });
    const heatRail = page.locator('[data-global-assistant-heat-rail="true"]');
    const heatRailClass = (await heatRail.getAttribute("class")) ?? "";
    push(
      (await heatPopover.getAttribute("data-global-assistant-heat-popover-card-free")) === "true" &&
        heatPopoverClass.includes("rounded-none") &&
        heatPopoverClass.includes("shadow-none") &&
        heatPopoverClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(heatPopoverShadow),
      `${viewportName} assistant heat opens as a card-free popover`,
      `${heatPopoverClass} shadow=${heatPopoverShadow}`,
    );
    push(
      hasOpaqueSurface(heatPopoverStyle),
      `${viewportName} assistant heat popover has an opaque reading surface`,
      JSON.stringify(heatPopoverStyle),
    );
    push(
      (await heatRail.getAttribute("data-global-assistant-heat-rail-card-free")) === "true" &&
        heatRailClass.includes("border-y") &&
        !heatRailClass.includes("rounded-"),
      `${viewportName} assistant heat rail stays flat inside the popover`,
      heatRailClass,
    );
    push((await page.locator('[data-global-assistant-heat-row="true"]').count()) >= 3, `${viewportName} assistant heat popover keeps top clients`);
    push(
      (await heatPopover.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} assistant heat popover avoids nested card surfaces`,
    );
    push(
      !(await hasForbiddenClassFragment(heatPopover, forbiddenAssistantClassFragments)),
      `${viewportName} assistant heat popover avoids old card/color class fragments`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `assistant-workbench-heat-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await heatPopover.waitFor({ state: "hidden", timeout: 10000 });
    push(
      (await panel.getAttribute("data-global-assistant-panel-state")) === "open",
      `${viewportName} assistant heat popover escape keeps the workbench open`,
    );

    await page.getByRole("tab", { name: "智能對話" }).click();
    const chat = page.locator('[data-global-assistant-chat="true"]');
    await chat.waitFor({ state: "visible", timeout: 10000 });
    const emptyState = page.locator('[data-global-assistant-chat-empty="true"]');
    await emptyState.waitFor({ state: "visible", timeout: 10000 });
    const emptyStateClass = (await emptyState.getAttribute("class")) ?? "";
    push(
      (await emptyState.getAttribute("data-global-assistant-empty-state-card-free")) === "true" &&
        emptyStateClass.includes("border-y") &&
        !emptyStateClass.includes("rounded-"),
      `${viewportName} assistant chat empty state is a flat strip`,
    );
    push(
      !(await hasForbiddenClassFragment(chat, forbiddenAssistantClassFragments)),
      `${viewportName} assistant chat empty state avoids old card/color class fragments`,
    );

    await page.getByLabel("開始新對話").click();
    await page.getByLabel("開啟對話歷史").click();
    const history = page.locator('[data-global-assistant-history="true"]');
    await history.waitFor({ state: "visible", timeout: 10000 });
    await page.mouse.move(4, 4);
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-global-assistant-history="true"]');
      if (!(node instanceof HTMLElement)) return false;
      return Number(getComputedStyle(node).opacity) >= 0.99;
    }, null, { timeout: 10000 });
    const historyClass = (await history.getAttribute("class")) ?? "";
    const historyShadow = await history.evaluate((node) => getComputedStyle(node).boxShadow);
    const historyStyle = await history.evaluate((node) => {
      const style = getComputedStyle(node);
      return { backgroundColor: style.backgroundColor, opacity: style.opacity };
    });
    const historyRail = history.locator('[data-global-assistant-history-rail="true"]');
    const historyRows = history.locator('[data-global-assistant-history-row="true"]');
    const historySwitches = history.locator('[data-global-assistant-history-switch="true"]');
    const historyDeletes = history.locator('[data-global-assistant-history-delete="true"]');
    const historyRowCount = await historyRows.count();
    const historyRowsUseListItemSemantics = await historyRows.evaluateAll((nodes) =>
      nodes.every((node) => node.getAttribute("role") === "listitem" && !node.hasAttribute("tabindex")),
    );
    const historySwitchLabelsAreAccessible = await historySwitches.evaluateAll((nodes) =>
      nodes.every((node) => node instanceof HTMLButtonElement && (node.getAttribute("aria-label") ?? "").trim().length > 0),
    );
    const historyDeleteLabelsAreAccessible = await historyDeletes.evaluateAll((nodes) =>
      nodes.every((node) => node instanceof HTMLButtonElement && (node.getAttribute("aria-label") ?? "").trim().length > 0),
    );
    push(
      (await history.getAttribute("data-global-assistant-history-popover-card-free")) === "true" &&
        historyClass.includes("rounded-none") &&
        historyClass.includes("shadow-none") &&
        historyClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(historyShadow),
      `${viewportName} assistant history opens as a card-free popover`,
      `${historyClass} shadow=${historyShadow}`,
    );
    push(
      (await history.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} assistant history popover avoids nested card surfaces`,
    );
    push(
      hasOpaqueSurface(historyStyle),
      `${viewportName} assistant history popover has an opaque reading surface`,
      JSON.stringify(historyStyle),
    );
    push(await emptyState.isVisible(), `${viewportName} assistant chat body stays stable behind history popover`);
    const firstHistoryRow = historyRows.first();
    const firstHistorySwitch = historySwitches.first();
    const firstHistoryRowClass = historyRowCount > 0 ? ((await firstHistoryRow.getAttribute("class")) ?? "") : "";
    const firstHistoryRowCardFree =
      historyRowCount > 0 && (await firstHistoryRow.getAttribute("data-global-assistant-history-row-card-free")) === "true";
    const activeHistorySwitchMarked =
      historyRowCount > 0 && (await firstHistorySwitch.getAttribute("aria-current")) === "true";
    push(
      (await historyRail.getAttribute("role")) === "list" &&
        (await historyRail.getAttribute("data-global-assistant-history-rail-surface")) === "list-actions" &&
        historyRowCount >= 1 &&
        historyRowsUseListItemSemantics &&
        (await historySwitches.count()) === historyRowCount &&
        (await historyDeletes.count()) === historyRowCount &&
        historySwitchLabelsAreAccessible &&
        historyDeleteLabelsAreAccessible &&
        (await history.locator("button button").count()) === 0,
      `${viewportName} assistant history renders a list with sibling icon actions`,
    );
    push(
      firstHistoryRowCardFree && !firstHistoryRowClass.includes("rounded-") && !firstHistoryRowClass.includes("shadow"),
      `${viewportName} assistant history rows are flat list items`,
    );
    push(
      activeHistorySwitchMarked,
      `${viewportName} assistant history marks the active conversation on the switch action`,
    );
    push(
      !(await hasForbiddenClassFragment(history, forbiddenAssistantClassFragments)),
      `${viewportName} assistant history avoids old card/color class fragments`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `assistant-workbench-history-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await history.waitFor({ state: "hidden", timeout: 10000 });
    push(
      (await panel.getAttribute("data-global-assistant-panel-state")) === "open",
      `${viewportName} assistant popover escape keeps the workbench open`,
    );

    const composer = page.locator('[data-global-assistant-composer="true"]');
    await composer.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await composer.getAttribute("data-global-assistant-composer-card-free")) === "true",
      `${viewportName} assistant composer declares card-free surface`,
    );
    const commandDock = page.locator('[data-global-assistant-command-dock="true"]');
    const commandDockClass = (await commandDock.getAttribute("class")) ?? "";
    push(
      (await commandDock.getAttribute("data-global-assistant-command-dock-card-free")) === "true" &&
        (await commandDock.getAttribute("data-global-assistant-command-dock-surface")) === "rail" &&
        commandDockClass.includes("border-y") &&
        commandDockClass.includes("bg-background") &&
        !commandDockClass.includes("bg-paper") &&
        !commandDockClass.includes("rounded-"),
      `${viewportName} assistant command dock is a flat command strip`,
    );

    const suggestionsTrigger = page.locator('[data-global-assistant-suggestions-trigger="true"]');
    await suggestionsTrigger.waitFor({ state: "visible", timeout: 10000 });
    push((await suggestionsTrigger.getAttribute("aria-label")) === "開啟建議提示", `${viewportName} assistant suggestions are collapsed behind an icon`);
    await suggestionsTrigger.click();
    const suggestionsPopover = page.locator('[data-global-assistant-suggestions-popover="true"]');
    await suggestionsPopover.waitFor({ state: "visible", timeout: 10000 });
    const suggestionsPopoverClass = (await suggestionsPopover.getAttribute("class")) ?? "";
    const suggestionsPopoverShadow = await suggestionsPopover.evaluate((node) => getComputedStyle(node).boxShadow);
    const suggestionsList = suggestionsPopover.locator('[data-global-assistant-suggestions-list="true"]');
    const suggestionRows = suggestionsPopover.locator('[data-global-assistant-suggestion-row="true"]');
    const suggestionRoleRows = suggestionsPopover.locator('[data-global-assistant-suggestion-row="true"][role="listitem"]');
    const suggestionActions = suggestionsPopover.locator('[data-global-assistant-suggestion-action="true"]');
    const suggestionIcons = suggestionsPopover.locator('[data-global-assistant-suggestion-icon]');
    const suggestionActionNamesAreVisible = await suggestionActions.evaluateAll((nodes) =>
      nodes.every((node) => node instanceof HTMLButtonElement && node.innerText.trim().length > 0),
    );
    push(
      (await suggestionsPopover.getAttribute("data-global-assistant-suggestions-surface")) === "icon-command-list" &&
        (await suggestionsList.getAttribute("data-global-assistant-suggestions-list-surface")) === "icon-command-list" &&
        (await suggestionsList.getAttribute("role")) === "list" &&
        (await suggestionRows.count()) >= 3 &&
        (await suggestionRoleRows.count()) === (await suggestionRows.count()) &&
        (await suggestionActions.count()) === (await suggestionRows.count()) &&
        (await suggestionIcons.count()) === (await suggestionRows.count()) &&
        suggestionActionNamesAreVisible &&
        (await suggestionsPopover.locator('[role="menu"], [role="menuitem"]').count()) === 0,
      `${viewportName} assistant suggestions popover renders an icon command list`,
    );
    push(
      (await suggestionsPopover.locator('[data-global-assistant-suggestion-type="ACTION"]').count()) > 0 &&
        (await suggestionsPopover.locator('[data-global-assistant-suggestion-type="ALERT"]').count()) > 0 &&
        (await suggestionsPopover.locator('[data-global-assistant-suggestion-type="INFO"]').count()) > 0 &&
        (await suggestionsPopover.locator('[data-global-assistant-suggestion-icon="ACTION"]').count()) > 0 &&
        (await suggestionsPopover.locator('[data-global-assistant-suggestion-icon="ALERT"]').count()) > 0 &&
        (await suggestionsPopover.locator('[data-global-assistant-suggestion-icon="INFO"]').count()) > 0,
      `${viewportName} assistant suggestions keep safe type markers`,
    );
    push(
      (await suggestionsPopover.getAttribute("data-global-assistant-suggestions-popover-card-free")) === "true" &&
        suggestionsPopoverClass.includes("rounded-none") &&
        suggestionsPopoverClass.includes("shadow-none") &&
        suggestionsPopoverClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(suggestionsPopoverShadow),
      `${viewportName} assistant suggestions popover shell is card-free`,
      `${suggestionsPopoverClass} shadow=${suggestionsPopoverShadow}`,
    );
    push(
      (await suggestionsPopover.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} assistant suggestions popover avoids nested card surfaces`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `assistant-workbench-suggestions-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await suggestionsPopover.waitFor({ state: "hidden", timeout: 10000 });

    const input = page.locator('[data-global-assistant-input="true"]');
    const inputClass = (await input.getAttribute("class")) ?? "";
    const placeholder = (await input.getAttribute("placeholder")) ?? "";
    push(inputClass.includes("rounded-none") && inputClass.includes("border-0"), `${viewportName} assistant input is unboxed inside the dock`);
    push(placeholder === "輸入指令或問題", `${viewportName} assistant input removes extra visible punctuation`);

    const send = page.locator('[data-global-assistant-send="true"]');
    await send.waitFor({ state: "visible", timeout: 10000 });
    push((await send.getAttribute("aria-label")) === "送出誠問 AI 助手訊息", `${viewportName} assistant send remains icon-only with aria label`);
    push(await send.isDisabled(), `${viewportName} assistant send is disabled before text entry`);
    await input.fill("整理這頁的下一步");
    push(!(await send.isDisabled()), `${viewportName} assistant send enables after text entry`);
    await input.fill("");
    push(assistantChatRequests === 0, `${viewportName} assistant entry proof does not call /api/ai/chat`);
    push(!(await hasHorizontalOverflow(page)), `${viewportName} assistant workbench entry has no horizontal overflow`);
    await page.mouse.move(Math.max(1, viewport.width - 2), Math.max(1, viewport.height - 2));
    await page.waitForTimeout(150);

    await page.screenshot({
      path: resolve(screenshotDir, `assistant-workbench-entry-${viewportName}.png`),
      fullPage: true,
    });

    if (isMobile) {
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-global-assistant-panel="true"]');
        return node?.getAttribute("data-global-assistant-panel-state") === "closed";
      }, null, { timeout: 10000 });
      await page.waitForFunction(() => {
        const trigger = document.querySelector('[data-top-bar-mobile-menu-trigger="true"]');
        return trigger === document.activeElement;
      }, null, { timeout: 10000 });
      const mobileMenuTriggerFocused = await page
        .locator('[data-top-bar-mobile-menu-trigger="true"]')
        .evaluate((node) => node === document.activeElement);
      push(mobileMenuTriggerFocused, `${viewportName} assistant escape close returns focus to the mobile menu trigger`);
    }
  } finally {
    await context.close();
  }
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

async function hasForbiddenClassFragment(locator, fragments) {
  return locator.evaluate(
    (root, blockedFragments) => {
      const nodes = [root, ...root.querySelectorAll("*")];
      return nodes.some((node) => {
        const className = node.getAttribute("class") ?? "";
        return blockedFragments.some((fragment) => className.includes(fragment));
      });
    },
    fragments,
  );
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

async function firstVisible(locator, timeout) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    const count = await locator.count();
    for (let index = 0; index < count; index += 1) {
      const candidate = locator.nth(index);
      if (await candidate.isVisible()) return candidate;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
  }

  throw new Error("No visible locator candidate found.");
}

function push(condition, label, detail = "") {
  checks.push({ status: condition ? "pass" : "fail", label, detail });
}

function assertAssistantSourceGuards() {
  const guardedFiles = [
    "src/components/assistant/global-assistant.tsx",
    "src/components/assistant/assistant-insights.tsx",
    "src/components/assistant/assistant-artifacts.tsx",
    "src/components/ai-assistant/fab.tsx",
  ];

  for (const file of guardedFiles) {
    const source = readFileSync(file, "utf8");
    const forbidden = forbiddenAssistantClassFragments.filter((fragment) => source.includes(fragment));
    push(forbidden.length === 0, `${file} avoids old assistant card/color class fragments`, forbidden.join(", "));
  }

  const globalAssistantSource = readFileSync("src/components/assistant/global-assistant.tsx", "utf8");
  push(
    globalAssistantSource.includes('data-global-assistant-info-popover-card-free="true"') &&
      globalAssistantSource.includes('data-global-assistant-mobile-surface="overlay"') &&
      globalAssistantSource.includes('data-global-assistant-responsive-surface="mobile-overlay desktop-rail"') &&
      globalAssistantSource.includes('data-global-assistant-panel-state={isPanelOpen ? "open" : "closed"}') &&
      globalAssistantSource.includes('data-global-assistant-focus-managed="true"') &&
      globalAssistantSource.includes('data-global-assistant-close="true"') &&
      globalAssistantSource.includes('data-global-assistant-mobile-backdrop-card-free="true"') &&
      globalAssistantSource.includes('data-global-assistant-history-popover-card-free="true"') &&
      globalAssistantSource.includes('data-global-assistant-history-rail-surface="list-actions"') &&
      globalAssistantSource.includes('data-global-assistant-history-switch="true"') &&
      globalAssistantSource.includes('data-global-assistant-history-delete="true"') &&
      globalAssistantSource.includes('data-global-assistant-suggestions-popover-card-free="true"') &&
      globalAssistantSource.includes('data-global-assistant-suggestions-surface="icon-command-list"') &&
      globalAssistantSource.includes('data-global-assistant-suggestions-list-surface="icon-command-list"') &&
      globalAssistantSource.includes('data-global-assistant-suggestion-row="true"') &&
      globalAssistantSource.includes('data-global-assistant-suggestion-action="true"') &&
      globalAssistantSource.includes('data-global-assistant-suggestion-icon={suggestion.type}') &&
      globalAssistantSource.includes('data-global-assistant-suggestion-type={suggestion.type}') &&
      globalAssistantSource.includes('data-global-assistant-workbench-switch-popover-card-free="true"') &&
      globalAssistantSource.includes('data-global-assistant-tab-rail-card-free="true"') &&
      globalAssistantSource.includes('data-global-assistant-tab-rail-surface="icon-tabs"') &&
      globalAssistantSource.includes('data-global-assistant-tab-trigger="insights"') &&
      globalAssistantSource.includes('data-global-assistant-tab-trigger="chat"') &&
      globalAssistantSource.includes('data-global-assistant-tab-trigger-icon-only="true"') &&
      globalAssistantSource.includes("data-active:bg-ink") &&
      globalAssistantSource.includes('[data-global-assistant-heat-popover="true"]') &&
      globalAssistantSource.includes('[data-global-assistant-workbench-switch-popover="true"]'),
    "global assistant keeps card-free overlay, history action list, suggestion command list, and icon tab rail markers",
  );

  push(
    globalAssistantSource.includes('data-global-assistant-workbench-switch-trigger="true"') &&
      globalAssistantSource.includes('data-global-assistant-workbench-tabs="true"') &&
      globalAssistantSource.includes('data-global-assistant-workbench-switch-list="true"') &&
      globalAssistantSource.includes('data-global-assistant-workbench-switch-surface="icon-tabs-focused-panel"') &&
      globalAssistantSource.includes('role="tablist"') &&
      globalAssistantSource.includes('role="tab"') &&
      globalAssistantSource.includes('role="tabpanel"') &&
      globalAssistantSource.includes('aria-selected={isActive}') &&
      globalAssistantSource.includes('aria-controls={panelId}') &&
      globalAssistantSource.includes('data-global-assistant-workbench-tab={id}') &&
      globalAssistantSource.includes('data-global-assistant-workbench-tab-icon-only="true"') &&
      globalAssistantSource.includes('data-global-assistant-workbench-panel={activeEntry.id}') &&
      globalAssistantSource.includes('data-global-assistant-workbench-current="assistant"') &&
      globalAssistantSource.includes('data-global-assistant-workbench-row="assistant"') &&
      globalAssistantSource.includes('data-global-assistant-workbench-row={activeEntry.id}') &&
      globalAssistantSource.includes('data-global-assistant-workbench-link={activeEntry.id}') &&
      globalAssistantSource.includes('id: "assistant"') &&
      globalAssistantSource.includes('href: "/interview"') &&
      globalAssistantSource.includes('href: "/theater"'),
    "global assistant exposes card-free icon-tab AI workbench switch",
  );

  const insightsSource = readFileSync("src/components/assistant/assistant-insights.tsx", "utf8");
  push(
    insightsSource.includes('data-global-assistant-heat-trigger="true"') &&
      insightsSource.includes('data-global-assistant-heat-popover-card-free="true"') &&
      insightsSource.includes('data-global-assistant-heat-rail-card-free="true"'),
    "assistant insights collapse heat into a card-free icon popover",
  );

  const topBarSource = readFileSync("src/components/layout/top-bar.tsx", "utf8");
  push(
    topBarSource.includes('data-top-bar-mobile-menu-trigger="true"'),
    "top bar exposes mobile menu trigger for assistant focus return",
  );

  const artifactsSource = readFileSync("src/components/assistant/assistant-artifacts.tsx", "utf8");
  push(
    artifactsSource.includes('data-global-assistant-step-trail-card-free="true"'),
    "assistant artifacts keep card-free StepTrail marker",
  );
  push(
    artifactsSource.includes('data-global-assistant-visit-package-card-free="true"') &&
      artifactsSource.includes("aria-label={`拜訪準備包草稿：${artifact.clientName}`}"),
    "assistant artifacts keep card-free visit package marker and aria label",
  );

  const fabSource = readFileSync("src/components/ai-assistant/fab.tsx", "utf8");
  push(
    fabSource.includes('data-ai-assistant-fab-card-free="true"') &&
      !fabSource.includes("linear-gradient") &&
      !fabSource.includes("shadow-xl"),
    "assistant fallback FAB keeps flat card-free icon style",
  );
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
