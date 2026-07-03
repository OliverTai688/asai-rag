#!/usr/bin/env node
import { createRequire } from "node:module";

const require = createRequire(`${process.cwd()}/node_modules/playwright-core/`);
const { chromium } = require("playwright-core");

const baseUrl = process.env.LOGIN_AUTH_QA_BASE_URL ?? process.env.DEMO_QA_BASE_URL ?? process.argv[2] ?? "http://localhost:3000";
const checks = [];
const consoleErrors = [];

const browser = await launchBrowser();

try {
  await assertLoginEmailCodeTab();
} finally {
  await browser.close();
}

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

async function assertLoginEmailCodeTab() {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  bindConsoleErrors(page);

  try {
    await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.getByRole("heading", { name: "回到你的工作台" }).waitFor({ timeout: 30000 });

    const tabRail = page.locator('[data-testid="login-method-tabs"]');
    await tabRail.waitFor({ state: "visible", timeout: 10000 });
    push((await tabRail.getByRole("tab").count()) === 2, "login method rail exposes two tabs");

    const codeTab = page.getByTestId("login-method-code");
    await codeTab.waitFor({ state: "visible", timeout: 10000 });
    await codeTab.click();
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-testid="login-method-code"]');
      return node?.getAttribute("aria-selected") === "true" || node?.hasAttribute("data-active");
    }, null, { timeout: 10000 });

    push(await codeTab.isVisible(), "Email 驗證碼 tab remains visible after click");
    push(
      (await codeTab.getAttribute("aria-selected")) === "true" || Boolean(await codeTab.getAttribute("data-active")),
      "Email 驗證碼 tab becomes selected",
    );

    const codePanel = page.getByTestId("login-code-panel");
    await codePanel.waitFor({ state: "visible", timeout: 10000 });
    push(
      await page.getByRole("textbox", { name: "驗證碼" }).isVisible(),
      "code input appears after selecting Email 驗證碼",
    );
    push(await page.getByRole("button", { name: "Email 驗證碼登入" }).isVisible(), "code login submit appears");

    await page.getByRole("textbox", { name: "Email" }).fill("advisor@example.com");
    const sendButton = page.getByRole("button", { name: "寄送" });
    push(await sendButton.isEnabled(), "send code button enables after email is filled");
    push(!(await hasHorizontalOverflow(page)), "login page has no horizontal overflow");
  } finally {
    await context.close();
  }
}

function bindConsoleErrors(page) {
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
}

function push(ok, label, detail = "") {
  checks.push({
    status: ok ? "pass" : "fail",
    label,
    detail,
  });
}

async function hasHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

async function launchBrowser() {
  const preferredChannel = process.env.PLAYWRIGHT_CHANNEL ?? "msedge";

  try {
    return await chromium.launch({ channel: preferredChannel });
  } catch {
    return chromium.launch({ channel: "chrome" });
  }
}
