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
  process.env.DEMO_QA_SCREENSHOT_DIR ?? "docs/06_audits-and-reports/screenshots/modern-ui/theater-build-workspace",
);

const checks = [];
const consoleErrors = [];

mkdirSync(screenshotDir, { recursive: true });

assertSourceMarkers();
await runTheaterBuildWorkspaceProof();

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

async function runTheaterBuildWorkspaceProof() {
  const browser = await launchBrowser();

  try {
    await assertViewport(browser, "desktop", { width: 1440, height: 1000 });
    await assertViewport(browser, "mobile", { width: 390, height: 844 }, true);
  } finally {
    await browser.close();
  }
}

async function assertViewport(browser, viewportName, viewport, isMobile = false) {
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
  let theaterBuildRequests = 0;
  let routeBSessionRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/ai/theater-build")) theaterBuildRequests += 1;
    if (request.url().includes("/api/theater/route-b/sessions")) routeBSessionRequests += 1;
  });

  try {
    await page.goto(`${baseUrl}/theater/build`, {
      waitUntil: "networkidle",
      timeout: 60000,
    });
    await page.addStyleTag({
      content: "nextjs-portal { pointer-events: none !important; }",
    });
    await page.getByRole("heading", { name: "劇場訪綱建場" }).waitFor({ timeout: 30000 });

    const workspace = page.locator('[data-theater-build-workspace="true"]');
    await workspace.waitFor({ state: "visible", timeout: 10000 });
    const workspaceClass = (await workspace.getAttribute("class")) ?? "";
    push(
      (await workspace.getAttribute("data-theater-build-workspace-card-free")) === "true" &&
        workspaceClass.includes("border-y") &&
        workspaceClass.includes("bg-background") &&
        !hasCardClass(workspaceClass),
      `${viewportName} theater build workspace is a card-free rail`,
      workspaceClass,
    );

    const thread = page.locator('[data-theater-build-thread="true"]');
    await thread.waitFor({ state: "visible", timeout: 10000 });
    const messages = page.locator('[data-theater-build-message="true"]');
    push((await messages.count()) >= 1, `${viewportName} theater build thread keeps intro message`);
    const firstMessageClass = (await messages.first().getAttribute("class")) ?? "";
    push(
      (await messages.first().getAttribute("data-theater-build-message-card-free")) === "true" &&
        firstMessageClass.includes("border-y") &&
        !hasCardClass(firstMessageClass),
      `${viewportName} theater build messages are flat strips`,
      firstMessageClass,
    );
    push(
      (await page.locator('[data-theater-build-message-role="assistant"]').count()) >= 1,
      `${viewportName} theater build message role metadata is preserved`,
    );

    const statusRail = workspace.locator('[data-theater-build-status-rail="true"]');
    await statusRail.waitFor({ state: "visible", timeout: 10000 });
    const statusRailClass = (await statusRail.getAttribute("class")) ?? "";
    const statusRailText = ((await statusRail.textContent({ timeout: 10000 })) ?? "").trim();
    push(
      (await statusRail.getAttribute("data-theater-build-status-rail-card-free")) === "true" &&
        (await statusRail.getAttribute("data-theater-build-status")) === "needs-info" &&
        statusRailClass.includes("border-y") &&
        !hasCardClass(statusRailClass) &&
        !/rounded-(md|lg|xl|2xl)|shadow-/.test(statusRailClass),
      `${viewportName} theater build status uses a flat icon rail instead of a badge`,
      `${statusRailClass} text=${statusRailText}`,
    );
    push(statusRailText === "待補資料", `${viewportName} theater build status rail keeps needs-info copy`);

    const composer = page.locator('[data-theater-build-composer="true"]');
    await composer.waitFor({ state: "visible", timeout: 10000 });
    const composerClass = (await composer.getAttribute("class")) ?? "";
    push(
      (await composer.getAttribute("data-theater-build-composer-card-free")) === "true" && !hasCardClass(composerClass),
      `${viewportName} theater build composer is card-free`,
      composerClass,
    );
    const commandDock = page.locator('[data-theater-build-command-dock="true"]');
    const commandDockClass = (await commandDock.getAttribute("class")) ?? "";
    push(
      (await commandDock.getAttribute("data-theater-build-command-dock-card-free")) === "true" &&
        (await commandDock.getAttribute("data-theater-build-command-dock-layout")) === "composer-mode-tabs" &&
        commandDockClass.includes("border-y") &&
        !hasCardClass(commandDockClass),
      `${viewportName} theater build command dock is a flat strip`,
      commandDockClass,
    );
    const composerModeTabs = commandDock.locator('[data-theater-build-composer-mode-tabs="true"]');
    const answerModeTab = commandDock.locator('[data-theater-build-composer-mode-tab="answer"]');
    const commentModeTab = commandDock.locator('[data-theater-build-composer-mode-tab="comment"]');
    push(
      (await composerModeTabs.count()) === 1 &&
        (await composerModeTabs.getAttribute("role")) === "tablist" &&
        (await commandDock.locator('[data-theater-build-composer-mode-tab-icon-only="true"]').count()) === 2 &&
        (await answerModeTab.getAttribute("aria-label")) === "訪談回答" &&
        (await commentModeTab.getAttribute("aria-label")) === "情境註記" &&
        (await answerModeTab.getAttribute("aria-selected")) === "true",
      `${viewportName} theater build composer uses icon mode tabs`,
    );

    const input = page.locator('[data-theater-build-input="true"]');
    const inputClass = (await input.getAttribute("class")) ?? "";
    push((await input.getAttribute("aria-label")) === "你的回答", `${viewportName} theater build input keeps aria label`);
    push(inputClass.includes("rounded-none") && inputClass.includes("border-0"), `${viewportName} theater build input is unboxed`);
    const send = page.locator('[data-theater-build-send="true"]');
    push((await send.getAttribute("aria-label")) === "送出回答", `${viewportName} theater build send remains icon-only with aria label`);
    push(await send.isDisabled(), `${viewportName} theater build send is disabled before text entry`);
    await input.fill("先練習高資產家庭的第一次拜訪");
    push(!(await send.isDisabled()), `${viewportName} theater build send enables after text entry`);
    await input.fill("");
    await commentModeTab.click();
    push(
      (await commentModeTab.getAttribute("aria-selected")) === "true" &&
        (await input.getAttribute("aria-label")) === "情境註記" &&
        ((await input.getAttribute("placeholder")) ?? "").includes("不呼叫 AI") &&
        ((await page.locator('[data-theater-build-composer-mode-summary="true"]').textContent()) ?? "").trim() === "情境註記",
      `${viewportName} theater build composer switches to local comment mode`,
    );
    await input.fill("客戶提到家族會議氣氛緊張，劇場要先觀察沉默角色。");
    push((await send.getAttribute("aria-label")) === "加入情境註記", `${viewportName} theater build comment mode changes send action`);
    await send.click();
    await page.getByText("情境註記：客戶提到家族會議氣氛緊張，劇場要先觀察沉默角色。").waitFor({ timeout: 10000 });
    push(
      theaterBuildRequests === 0 &&
        routeBSessionRequests === 0 &&
        (await input.inputValue()) === "",
      `${viewportName} theater build comment mode appends local context without provider calls`,
    );
    await answerModeTab.click();
    push(
      (await answerModeTab.getAttribute("aria-selected")) === "true" &&
        (await input.getAttribute("aria-label")) === "你的回答",
      `${viewportName} theater build composer returns to answer mode`,
    );
    await input.focus();
    await page.mouse.move(16, 16);
    await page.waitForTimeout(200);
    push((await page.getByLabel(/開始語音錄音|重新啟用麥克風/).count()) === 1, `${viewportName} theater build mic control keeps aria label`);
    push(theaterBuildRequests === 0, `${viewportName} theater build proof does not call /api/ai/theater-build`);
    push(routeBSessionRequests === 0, `${viewportName} theater build proof does not create Route B session`);
    push(!(await hasHorizontalOverflow(page)), `${viewportName} theater build workspace has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `theater-build-status-rail-${viewportName}.png`),
      fullPage: true,
    });

    await page.getByRole("button", { name: "場域建構包" }).click();
    const packageSheet = page.locator('[data-theater-build-package-sheet="true"]');
    await packageSheet.waitFor({ state: "visible", timeout: 10000 });
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-slot="sheet-content"]');
      if (!(node instanceof HTMLElement)) return false;
      return Number(getComputedStyle(node).opacity) >= 0.99 && !node.hasAttribute("data-starting-style");
    }, null, { timeout: 10000 });
    const packageSheetClass = (await packageSheet.getAttribute("class")) ?? "";
    push(
      (await packageSheet.getAttribute("data-theater-build-package-sheet-card-free")) === "true" &&
        (await packageSheet.getAttribute("data-theater-build-package-sheet-layout")) === "icon-tabs-focused-panel" &&
        !hasCardClass(packageSheetClass),
      `${viewportName} theater build package sheet is card-free`,
      packageSheetClass,
    );
    const packageTabs = packageSheet.locator('[data-theater-build-package-sheet-tabs="true"]');
    const packageTabButtons = packageTabs.locator("[data-theater-build-package-sheet-tab]");
    const summaryTab = packageSheet.locator('[data-theater-build-package-sheet-tab="summary"]');
    const charactersTab = packageSheet.locator('[data-theater-build-package-sheet-tab="characters"]');
    const materialsTab = packageSheet.locator('[data-theater-build-package-sheet-tab="materials"]');
    const addTab = packageSheet.locator('[data-theater-build-package-sheet-tab="add"]');
    const startTab = packageSheet.locator('[data-theater-build-package-sheet-tab="start"]');
    push(
      (await packageTabs.count()) === 1 &&
        (await packageTabs.getAttribute("role")) === "tablist" &&
        (await packageTabButtons.count()) === 5 &&
        (await packageTabButtons.locator("svg").count()) === 5 &&
        (await packageSheet.locator('[data-theater-build-package-sheet-tab-icon-only="true"]').count()) === 5 &&
        (await summaryTab.getAttribute("aria-label")) === "概要" &&
        (await charactersTab.getAttribute("aria-label")) === "角色" &&
        (await materialsTab.getAttribute("aria-label")) === "素材" &&
        (await addTab.getAttribute("aria-label")) === "補素材" &&
        (await startTab.getAttribute("aria-label")) === "開演",
      `${viewportName} theater build package sheet uses labeled icon tabs`,
    );
    push(
      (await summaryTab.getAttribute("aria-selected")) === "true" &&
        (await page.locator('[data-theater-build-package-sheet-panel="summary"]').count()) === 1 &&
        (await page.locator('[data-theater-build-package-sheet-panel]').count()) === 1 &&
      (await page.locator('[data-theater-build-draft-summary-rail="true"]').count()) === 1,
      `${viewportName} theater build package opens on one summary panel`,
    );
    push(
      (await page.locator('[data-theater-build-draft-row-card-free="true"]').count()) >= 4,
      `${viewportName} theater build package summary rows are card-free`,
    );
    await summaryTab.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-theater-build-package-sheet-tab") === "characters";
    }, null, { timeout: 10000 });
    push(
      (await charactersTab.getAttribute("aria-selected")) === "true" &&
        (await page.locator('[data-theater-build-package-sheet-panel="characters"]').count()) === 1 &&
        (await page.locator('[data-theater-build-package-sheet-panel]').count()) === 1 &&
        (await page.locator('[data-theater-build-character-rail-card-free="true"]').count()) === 1,
      `${viewportName} theater build package keyboard-selects one character panel`,
    );
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-theater-build-package-sheet-tab") === "materials";
    }, null, { timeout: 10000 });
    push(
      (await materialsTab.getAttribute("aria-selected")) === "true" &&
        (await page.locator('[data-theater-build-package-sheet-panel="materials"]').count()) === 1 &&
        (await page.locator('[data-theater-build-package-sheet-panel]').count()) === 1 &&
      (await page.locator('[data-theater-build-material-rail="true"]').count()) === 1,
      `${viewportName} theater build package keyboard-selects one material panel`,
    );
    push(
      (await page.locator('[data-theater-build-draft-list-card-free="true"]').count()) >= 3,
      `${viewportName} theater build material layer rows are card-free`,
    );
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-theater-build-package-sheet-tab") === "add";
    }, null, { timeout: 10000 });
    const addPanel = page.locator('[data-theater-build-package-sheet-panel="add"]');
    push(
      (await addTab.getAttribute("aria-selected")) === "true" &&
        (await addPanel.count()) === 1 &&
        (await page.locator('[data-theater-build-package-sheet-panel]').count()) === 1 &&
        (await addPanel.locator('[data-theater-build-add-material-form="true"]').count()) === 1 &&
        (await addPanel.locator('[data-theater-build-add-material-settings-summary="true"]').count()) === 1 &&
        (await addPanel.locator('[data-theater-build-add-material-settings-trigger="true"]').count()) === 1 &&
        (await addPanel.locator("select").count()) === 0,
      `${viewportName} theater build package add-material panel is compact`,
    );
    const settingsTrigger = addPanel.locator('[data-theater-build-add-material-settings-trigger="true"]');
    push(
      (await settingsTrigger.getAttribute("aria-label")) === "調整素材分類與可信度",
      `${viewportName} theater build add-material settings trigger is icon-only with aria label`,
    );
    await settingsTrigger.click();
    const settingsPopover = page.locator('[data-theater-build-add-material-settings-popover="true"]');
    await settingsPopover.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await settingsPopover.locator('[data-theater-build-add-material-category-option]').count()) === 7 &&
        (await settingsPopover.locator('[data-theater-build-add-material-class-option]').count()) === 3 &&
        (await settingsPopover.locator('[data-theater-build-add-material-category-options="true"]').count()) === 1 &&
        (await settingsPopover.locator('[data-theater-build-add-material-class-options="true"]').count()) === 1,
      `${viewportName} theater build add-material settings live in a popover`,
    );
    await settingsPopover.locator('[data-theater-build-add-material-category-option="role"]').click();
    await settingsPopover.locator('[data-theater-build-add-material-class-option="unknown"]').click();
    const addPanelText = ((await addPanel.textContent()) ?? "").trim();
    const materialInputPlaceholder = (await addPanel.getByLabel("素材內容").getAttribute("placeholder")) ?? "";
    push(
      addPanelText.includes("陪演角色") &&
        addPanelText.includes("待確認") &&
        materialInputPlaceholder.includes("王太太|DECISION_MAKER"),
      `${viewportName} theater build add-material popover updates local form state`,
      `${addPanelText} placeholder=${materialInputPlaceholder}`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `theater-build-add-material-popover-${viewportName}.png`),
      fullPage: true,
    });
    await settingsTrigger.click();
    await settingsPopover.waitFor({ state: "hidden", timeout: 10000 });
    await addTab.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => {
      return document.activeElement?.getAttribute("data-theater-build-package-sheet-tab") === "start";
    }, null, { timeout: 10000 });
    push(
      (await startTab.getAttribute("aria-selected")) === "true" &&
        (await page.locator('[data-theater-build-package-sheet-panel="start"]').count()) === 1 &&
        (await page.locator('[data-theater-build-package-sheet-panel]').count()) === 1 &&
        (await page.locator('[data-theater-build-completion-note-card-free="true"]').count()) === 1 &&
        (await page.getByRole("button", { name: "建立 Route B 劇場" }).count()) === 1,
      `${viewportName} theater build package start step is a focused action panel`,
    );
    push(!(await hasHorizontalOverflow(page)), `${viewportName} theater build package sheet has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `theater-build-workspace-${viewportName}.png`),
      fullPage: true,
    });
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

function hasCardClass(className) {
  return ["rounded-xl", "rounded-2xl", "shadow-sm", "shadow-md", "shadow-lg", "shadow-xl", "bg-card"].some((fragment) =>
    className.includes(fragment),
  );
}

function assertSourceMarkers() {
  const source = readFileSync("src/app/(dashboard)/theater/build/page.tsx", "utf8");
  const requiredMarkers = [
    'data-theater-build-workspace="true"',
    'data-theater-build-workspace-card-free="true"',
    'data-theater-build-status-rail="true"',
    'data-theater-build-status-rail-card-free="true"',
    'data-theater-build-message-card-free="true"',
    'data-theater-build-command-dock-card-free="true"',
    'data-theater-build-command-dock-layout="composer-mode-tabs"',
    'data-theater-build-composer-mode-rail="true"',
    'data-theater-build-composer-mode-tabs="true"',
    'data-theater-build-composer-mode-tab-icon-only="true"',
    'data-theater-build-composer-mode-summary="true"',
    'label: "情境註記"',
    'data-theater-build-send="true"',
    'data-theater-build-source-review="visit"',
    'data-theater-build-source-review="client"',
    'data-theater-build-source-review-card-free="true"',
    'data-theater-build-source-count-card-free="true"',
    'data-theater-build-source-preview-list-card-free="true"',
    'data-theater-build-stage-review-card-free="true"',
    'data-theater-build-stage-row-card-free="true"',
    'data-theater-build-narrator-preview-card-free="true"',
    'data-theater-build-edge-shadow-card-free="true"',
    'data-theater-build-edge-shadow-row-card-free="true"',
    'data-theater-build-package-sheet="true"',
    'data-theater-build-package-sheet-card-free="true"',
    'data-theater-build-draft-summary-rail="true"',
    'data-theater-build-draft-summary-rail-card-free="true"',
    'data-theater-build-draft-row-card-free="true"',
    'data-theater-build-character-rail-card-free="true"',
    'data-theater-build-character-row-card-free="true"',
    'data-theater-build-material-rail="true"',
    'data-theater-build-material-rail-card-free="true"',
    'data-theater-build-draft-list-card-free="true"',
    'data-theater-build-add-material-form="true"',
    'data-theater-build-add-material-layout="compact-popover"',
    'data-theater-build-add-material-settings-summary="true"',
    'data-theater-build-add-material-settings-trigger="true"',
    'data-theater-build-add-material-settings-popover="true"',
    'aria-label="調整素材分類與可信度"',
    'data-theater-build-completion-note-card-free="true"',
    'data-family-profile-stage-review="true"',
    'data-meeting-signal-stage-cards="true"',
    'data-meeting-signal-narrator-preview="true"',
    'data-edge-shadow-readiness="true"',
    'aria-label="高敏感建場理由"',
    "我確認本次劇場只作內部訓練，已理解高敏感資料使用風險。",
  ];

  for (const marker of requiredMarkers) {
    push(source.includes(marker), `theater build source keeps marker ${marker}`);
  }

  const flatSlices = [
    ["TheaterBuildPackageSheet", sliceBetween(source, "<SheetTitle>場域建構包</SheetTitle>", "function PanelSection")],
    ["VisitSourceReviewPanel", sliceBetween(source, "function VisitSourceReviewPanel", "function FamilyProfileStageReview")],
    ["FamilyProfileStageReview", sliceBetween(source, "function FamilyProfileStageReview", "function MeetingSignalStageReview")],
    ["MeetingSignalStageReview", sliceBetween(source, "function MeetingSignalStageReview", "function RelationshipEdgeShadowReadiness")],
    ["RelationshipEdgeShadowReadiness", sliceBetween(source, "function RelationshipEdgeShadowReadiness", "function ClientBuildSourceReviewPanel")],
    ["ClientBuildSourceReviewPanel", sliceBetween(source, "function ClientBuildSourceReviewPanel", "function SourceCountPill")],
    ["SourceCountPill", sliceBetween(source, "function SourceCountPill", "function SourcePreviewList")],
    ["SourcePreviewList", sliceBetween(source, "function SourcePreviewList", "function DraftRow")],
    ["DraftRow", sliceBetween(source, "function DraftRow", "function DraftList")],
    ["DraftList", sliceBetween(source, "function DraftList", "function AddMaterialForm")],
    ["AddMaterialForm", sliceBetween(source, "function AddMaterialForm", "type VisitTheaterHandoffResponse")],
  ];

  for (const [name, slice] of flatSlices) {
    push(Boolean(slice), `theater build source can inspect ${name}`);
    const cardFragments = getCardFragments(slice);
    push(
      cardFragments.length === 0,
      `theater build ${name} uses band/row styling instead of card styling`,
      cardFragments.join(", "),
    );
  }

  const strictSheetSlices = [
    ["TheaterBuildPackageSheet", sliceBetween(source, "<Sheet open={panelOpen}", "function PanelSection")],
    ["DraftRow", sliceBetween(source, "function DraftRow", "function DraftList")],
    ["DraftList", sliceBetween(source, "function DraftList", "function AddMaterialForm")],
    ["AddMaterialForm", sliceBetween(source, "function AddMaterialForm", "type VisitTheaterHandoffResponse")],
  ];

  for (const [name, slice] of strictSheetSlices) {
    push(Boolean(slice), `theater build source can strictly inspect ${name}`);
    const cardFragments = getStrictSheetCardFragments(slice);
    push(
      cardFragments.length === 0,
      `theater build ${name} removes sheet mini-card fragments`,
      cardFragments.join(", "),
    );
  }
}

function push(condition, label, detail = "") {
  checks.push({ status: condition ? "pass" : "fail", label, detail });
}

function sliceBetween(source, start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  if (startIndex === -1 || endIndex === -1) return "";
  return source.slice(startIndex, endIndex);
}

function getCardFragments(source) {
  return ["rounded-xl", "rounded-2xl", "shadow-sm", "shadow-md", "shadow-lg", "shadow-xl", "bg-card"].filter(
    (fragment) => source.includes(fragment),
  );
}

function getStrictSheetCardFragments(source) {
  return [
    "rounded-lg",
    "rounded-xl",
    "rounded-2xl",
    "shadow-sm",
    "shadow-md",
    "shadow-lg",
    "shadow-xl",
    "bg-card",
    "border border-hairline bg-paper",
  ].filter((fragment) => source.includes(fragment));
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
