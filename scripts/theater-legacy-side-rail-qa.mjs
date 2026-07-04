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
    await headerMetaPopover.waitFor({ state: "hidden", timeout: 10000 });
    await clearActiveElement(page);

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
    const transcriptList = page.locator('[data-theater-legacy-transcript-list="true"]');
    await transcriptList.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await chatSurface.getAttribute("data-theater-legacy-chat-surface-card-free")) === "true",
      `${viewportName} legacy chat surface declares card-free surface`,
    );
    push(chatSurfaceClass.includes("border-y") && !chatSurfaceClass.includes("rounded-lg"), `${viewportName} chat surface uses a flat rail instead of a card`);
    push(
      (await transcriptList.getAttribute("data-theater-legacy-transcript-list-surface")) === "empty",
      `${viewportName} transcript starts in empty surface mode`,
    );

    const emptyChat = page.locator('[data-theater-legacy-empty-chat="true"]');
    await emptyChat.waitFor({ state: "visible", timeout: 10000 });
    const emptyChatText = await emptyChat.innerText({ timeout: 10000 });
    const emptyChatClass = (await emptyChat.getAttribute("class")) ?? "";
    push(
      (await emptyChat.getAttribute("data-theater-legacy-empty-chat-card-free")) === "true",
      `${viewportName} empty chat state declares card-free strip`,
    );
    push(
      (await emptyChat.getAttribute("data-theater-legacy-empty-chat-surface")) === "opening-cue" &&
        emptyChatClass.includes("border-y") &&
        emptyChatClass.includes("text-left") &&
        !emptyChatClass.includes("border-dashed") &&
        !emptyChatClass.includes("bg-muted") &&
        !emptyChatClass.includes("rounded-lg") &&
        !emptyChatClass.includes("text-center") &&
        !emptyChatClass.includes("py-8"),
      `${viewportName} empty chat state uses a flat opening cue`,
    );
    push(emptyChatText.includes("模擬開始") && emptyChatText.includes("先用一句開場"), `${viewportName} empty chat keeps starter guidance`);

    const composerForm = page.locator('[data-theater-legacy-composer-form="true"]');
    await composerForm.waitFor({ state: "visible", timeout: 10000 });
    const composerFormClass = (await composerForm.getAttribute("class")) ?? "";
    push(
      (await composerForm.getAttribute("data-theater-legacy-composer-form-card-free")) === "true",
      `${viewportName} composer form declares card-free surface`,
    );
    push(
      (await composerForm.getAttribute("data-theater-legacy-composer-form-surface")) === "command-shell" &&
        composerFormClass.includes("border-y") &&
        !composerFormClass.includes("rounded-lg") &&
        !composerFormClass.includes("shadow"),
      `${viewportName} composer form is the single command shell`,
    );

    const composerDock = page.locator('[data-theater-legacy-composer-dock="true"]');
    await composerDock.waitFor({ state: "visible", timeout: 10000 });
    const composerDockClass = (await composerDock.getAttribute("class")) ?? "";
    push(
      (await composerDock.getAttribute("data-theater-legacy-composer-dock-card-free")) === "true",
      `${viewportName} composer dock declares card-free command row`,
    );
    push(
      (await composerDock.getAttribute("data-theater-legacy-composer-dock-surface")) === "command-row" &&
        !composerDockClass.includes("border-y") &&
        !composerDockClass.includes("bg-paper") &&
        !composerDockClass.includes("rounded-lg"),
      `${viewportName} composer dock stays an unframed command row`,
    );
    push(!(await hasElementHorizontalOverflow(composerDock)), `${viewportName} composer command row has no horizontal overflow`);

    const composerInput = page.locator('[data-theater-legacy-composer-input="true"]');
    const composerInputClass = (await composerInput.getAttribute("class")) ?? "";
    const composerPlaceholder = (await composerInput.getAttribute("placeholder")) ?? "";
    const composerInputStyle = await composerInput.evaluate((node) => {
      const style = window.getComputedStyle(node);
      return {
        backgroundColor: style.backgroundColor,
        borderBottomColor: style.borderBottomColor,
        borderBottomWidth: style.borderBottomWidth,
        borderLeftWidth: style.borderLeftWidth,
        borderRightWidth: style.borderRightWidth,
        borderTopWidth: style.borderTopWidth,
        opacity: style.opacity,
      };
    });
    push((await composerInput.count()) === 1, `${viewportName} composer renders exactly one reply input`);
    push(
      (await composerInput.getAttribute("data-theater-legacy-composer-input-surface")) === "writing-line" &&
        composerInputClass.includes("rounded-none") &&
        composerInputClass.includes("border-b") &&
        composerInputClass.includes("border-hairline") &&
        composerInputClass.includes("focus-visible:ring-2") &&
        !composerInputClass.includes("dark:bg-input") &&
        !composerInputClass.includes("bg-input") &&
        !composerInputClass.includes("border-transparent") &&
        !composerInputClass.includes("focus-visible:ring-0") &&
        !composerInputClass.includes("shadow-md") &&
        !hasOpaqueSurface(composerInputStyle) &&
        composerInputStyle.borderBottomWidth === "1px" &&
        !hasTransparentColor(composerInputStyle.borderBottomColor) &&
        composerInputStyle.borderTopWidth === "0px" &&
        composerInputStyle.borderLeftWidth === "0px" &&
        composerInputStyle.borderRightWidth === "0px",
      `${viewportName} composer input is a transparent writing line`,
      JSON.stringify(composerInputStyle),
    );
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
    push(
      (await sideRail.getAttribute("data-theater-legacy-side-rail-layout")) === "single-surface",
      `${viewportName} legacy side rail declares single-surface layout`,
    );
    push(
      (await sideRail.locator('[data-theater-legacy-side-rail-command-strip="true"]').count()) === 1,
      `${viewportName} side rail keeps one command strip`,
    );
    push(
      !pendingText.includes("演練情境") &&
        !pendingText.includes("SPIN 摘要") &&
        !pendingText.includes("Traits") &&
        !pendingText.includes("Persona") &&
        !pendingText.includes("數據導向"),
      `${viewportName} side rail hides context metadata from the visible rail`,
    );
    const contextTrigger = sideRail.locator('[data-theater-legacy-side-rail-context-trigger="true"]');
    await contextTrigger.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await contextTrigger.count()) === 1 &&
        (await contextTrigger.getAttribute("aria-label")) === "查看演練脈絡" &&
        (await contextTrigger.innerText()) === "",
      `${viewportName} side rail context trigger is one accessible icon`,
    );
    await contextTrigger.click();
    const contextPopover = page.locator('[data-theater-legacy-side-rail-context-popover="true"]');
    await contextPopover.waitFor({ state: "visible", timeout: 10000 });
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-theater-legacy-side-rail-context-popover="true"]');
      if (!(node instanceof HTMLElement)) return false;
      return Number(getComputedStyle(node).opacity) >= 0.99;
    }, null, { timeout: 10000 });
    const contextPopoverText = await contextPopover.innerText({ timeout: 10000 });
    const contextPopoverClass = (await contextPopover.getAttribute("class")) ?? "";
    const contextPopoverShadow = await contextPopover.evaluate((node) => getComputedStyle(node).boxShadow);
    const contextPopoverStyle = await contextPopover.evaluate((node) => {
      const style = getComputedStyle(node);
      return { backgroundColor: style.backgroundColor, opacity: style.opacity };
    });
    push(
      (await contextPopover.getAttribute("data-theater-legacy-side-rail-context-popover-card-free")) === "true" &&
        contextPopoverClass.includes("rounded-none") &&
        contextPopoverClass.includes("shadow-none") &&
        contextPopoverClass.includes("ring-0") &&
        contextPopoverClass.includes("[animation:none]") &&
        hasOnlyZeroBoxShadow(contextPopoverShadow) &&
        hasOpaqueSurface(contextPopoverStyle),
      `${viewportName} side rail context popover is card-free and opaque`,
      `${contextPopoverClass} shadow=${contextPopoverShadow} style=${JSON.stringify(contextPopoverStyle)}`,
    );
    push(
      contextPopoverText.includes("演練脈絡") &&
        contextPopoverText.includes("角色") &&
        contextPopoverText.includes("邏輯懷疑型") &&
        contextPopoverText.includes("難度") &&
        contextPopoverText.includes("MEDIUM") &&
        contextPopoverText.includes("狀態") &&
        contextPopoverText.includes("演練中") &&
        contextPopoverText.includes("緊張度") &&
        contextPopoverText.includes("30%") &&
        contextPopoverText.includes("SPIN 摘要") &&
        contextPopoverText.includes("無摘要"),
      `${viewportName} side rail context popover keeps stage metadata`,
    );
    push(
      contextPopoverText.includes("數據導向") &&
        contextPopoverText.includes("質疑 ROI") &&
        contextPopoverText.includes("對業務員有防備心") &&
        (await contextPopover.locator('[data-theater-legacy-side-rail-trait-list="true"] li').count()) === 3,
      `${viewportName} side rail context popover keeps all role traits`,
    );
    push(
      (await contextPopover.locator('[data-theater-legacy-side-rail-context-rows="true"]').count()) === 1 &&
        (await contextPopover.locator('[data-theater-legacy-side-rail-context-rows="true"]').getAttribute("data-theater-legacy-side-rail-context-rows-surface")) === "row-list",
      `${viewportName} side rail context popover uses one row-list group`,
    );
    push(
      (await contextPopover.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
        !(await hasElementHorizontalOverflow(contextPopover)),
      `${viewportName} side rail context popover avoids nested card chrome and overflow`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `legacy-side-context-popover-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await contextPopover.waitFor({ state: "hidden", timeout: 10000 });
    await clearActiveElement(page);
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
    const transcriptText = await transcriptList.innerText({ timeout: 10000 });
    const turnRows = transcriptList.locator('[data-theater-legacy-transcript-turn="true"]');
    const turnContents = transcriptList.locator('[data-theater-legacy-transcript-turn-content="true"]');
    const turnRoles = await turnRows.evaluateAll((nodes) =>
      nodes.map((node) => (node instanceof HTMLElement ? node.getAttribute("data-theater-legacy-transcript-turn-role") : "")),
    );
    push(
      (await transcriptList.getAttribute("data-theater-legacy-transcript-list-surface")) === "row-list" &&
        ((await transcriptList.getAttribute("class")) ?? "").includes("divide-y") &&
        ((await transcriptList.getAttribute("class")) ?? "").includes("border-y"),
      `${viewportName} transcript switches to a row-list after turns exist`,
    );
    push(
      (await turnRows.count()) === 2 &&
        (await turnContents.count()) === 2 &&
        turnRoles[0] === "agent" &&
        turnRoles[1] === "client",
      `${viewportName} transcript renders agent and client rows in order`,
    );
    push(
      (await turnRows.evaluateAll((nodes) =>
        nodes.every((node) => {
          const element = node instanceof HTMLElement ? node : null;
          const className = element?.getAttribute("class") ?? "";
          return (
            element?.getAttribute("data-theater-legacy-transcript-turn-card-free") === "true" &&
            !className.includes("rounded") &&
            !className.includes("border") &&
            !className.includes("bg-card") &&
            !className.includes("bg-ink")
          );
        }),
      )) &&
        (await turnContents.evaluateAll((nodes) =>
          nodes.every((node) => {
            const element = node instanceof HTMLElement ? node : null;
            const className = element?.getAttribute("class") ?? "";
            return (
              !className.includes("rounded") &&
              !className.includes("border") &&
              !className.includes("bg-card") &&
              !className.includes("bg-ink")
            );
          }),
        )),
      `${viewportName} transcript turn content is card-free`,
    );
    push(
      transcriptText.includes("顧問") &&
        transcriptText.includes("客戶") &&
        transcriptText.includes("我想先確認你最擔心的是預算") &&
        transcriptText.includes("我需要先知道你會不會一直推銷") &&
        transcriptText.includes("緊張度 +5%") &&
        (await transcriptList.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
        !(await hasElementHorizontalOverflow(transcriptList)),
      `${viewportName} transcript rows avoid chat bubble chrome and overflow`,
    );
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
    push(
      (await completionStrip.getAttribute("data-theater-legacy-completion-strip-surface")) === "completion-cue" &&
        (await completionStrip.getAttribute("data-theater-legacy-completion-strip-mode")) === "feedback-anchor" &&
        !completionStripClass.includes("border-y") &&
        !completionStripClass.includes("bg-paper") &&
        !completionStripClass.includes("rounded-lg"),
      `${viewportName} completion state uses the composer shell instead of a nested card`,
    );
    const completionFeedbackAnchor = completionStrip.locator('[data-theater-legacy-completion-feedback-anchor="true"]');
    const completionFeedbackAnchorClass = (await completionFeedbackAnchor.getAttribute("class")) ?? "";
    push(
      completionStripText.includes("演練完成") &&
        completionStripText.includes("評分摘要") &&
        !completionStripText.includes("回到劇場啟動下一場演練"),
      `${viewportName} completion strip uses compact finished-state copy`,
    );
    push(
      (await completionFeedbackAnchor.count()) === 1 &&
        (await completionFeedbackAnchor.getAttribute("href")) === "#legacy-theater-feedback" &&
        (await completionFeedbackAnchor.getAttribute("aria-label")) === "查看評分摘要" &&
        completionFeedbackAnchorClass.includes("h-10") &&
        completionFeedbackAnchorClass.includes("w-10") &&
        completionFeedbackAnchorClass.includes("sm:w-auto"),
      `${viewportName} completion strip links directly to the feedback rail`,
    );
    await completionFeedbackAnchor.click();
    await page.waitForFunction(
      () => window.location.hash === "#legacy-theater-feedback" && document.activeElement?.id === "legacy-theater-feedback",
      null,
      { timeout: 10000 },
    );
    push(
      (await page.evaluate(() => window.location.hash)) === "#legacy-theater-feedback" &&
        (await sideRail.evaluate((node) => document.activeElement === node)) &&
        (await sideRail.isVisible()),
      `${viewportName} completion feedback anchor scrolls and moves focus to the feedback rail`,
    );
    push((await page.getByLabel("輸入演練回應").count()) === 0, `${viewportName} completed session hides the reply input`);
    push((await page.locator('[data-theater-legacy-composer-send="true"]').count()) === 0, `${viewportName} completed session hides the send control`);
    push((await page.locator('[data-theater-legacy-score-action="true"]').count()) === 0, `${viewportName} completed session hides the score action`);
    await headerMetaTrigger.click();
    await headerMetaPopover.waitFor({ state: "visible", timeout: 10000 });
    const completedHeaderMetaText = await headerMetaPopover.innerText({ timeout: 10000 });
    push(completedHeaderMetaText.includes("已完成"), `${viewportName} header popover updates to completed status`);
    await page.keyboard.press("Escape");
    await headerMetaPopover.waitFor({ state: "hidden", timeout: 10000 });
    await clearActiveElement(page);
    push((await sideRail.getAttribute("id")) === "legacy-theater-feedback", `${viewportName} side rail exposes the completion feedback anchor target`);
    push(readyText.includes("評分摘要") && readyText.includes("8"), `${viewportName} side rail renders score summary`);
    for (const label of ["同理心", "提問力", "清晰度", "異議處理", "締結感"]) {
      push(readyText.includes(label), `${viewportName} side rail keeps score row ${label}`);
    }
    push(
      (await sideRail.locator('[data-theater-legacy-score-row="true"]').count()) === 5 &&
        (await sideRail.locator('[data-theater-legacy-score-rows="true"]').getAttribute("data-theater-legacy-score-rows-surface")) === "row-list",
      `${viewportName} side rail renders five compact score rows`,
    );
    const detailMenuTrigger = sideRail.locator('[data-theater-legacy-feedback-detail-menu-trigger="true"]');
    push(
      (await sideRail.locator('[data-theater-legacy-feedback-actions="true"]').getAttribute("data-theater-legacy-feedback-actions-surface")) ===
        "single-popover" &&
        (await detailMenuTrigger.count()) === 1 &&
        (await detailMenuTrigger.getAttribute("aria-label")) === "查看回饋細節" &&
        ((await detailMenuTrigger.getAttribute("class")) ?? "").includes("h-10") &&
        (await sideRail.locator('[data-theater-legacy-feedback-detail-trigger]').count()) === 0,
      `${viewportName} side rail consolidates scored feedback into one detail menu`,
    );
    push((await sideRail.locator('details[data-theater-legacy-feedback-details="true"]').count()) === 0, `${viewportName} side rail avoids stacked feedback detail cards`);
    await assertFeedbackDetailMenuPopover(page, viewportName);
    push(!(await hasHorizontalOverflow(page)), `${viewportName} legacy side rail scored state has no horizontal overflow`);

    await page.screenshot({
      path: resolve(screenshotDir, `legacy-side-rail-scored-${viewportName}.png`),
      fullPage: true,
    });
  } finally {
    await context.close();
  }
}

async function assertFeedbackDetailMenuPopover(page, viewportName) {
  const trigger = page.locator('[data-theater-legacy-feedback-detail-menu-trigger="true"]');
  await trigger.waitFor({ state: "visible", timeout: 10000 });
  push(
    (await trigger.count()) === 1 &&
      ((await trigger.getAttribute("aria-label")) ?? "") === "查看回饋細節" &&
      (await trigger.innerText()) === "",
    `${viewportName} feedback detail menu trigger is one accessible icon`,
  );
  await trigger.click();
  const popover = page.locator('[data-theater-legacy-feedback-detail-menu-popover="true"]');
  await popover.waitFor({ state: "visible", timeout: 10000 });
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-theater-legacy-feedback-detail-menu-popover="true"]');
    if (!(node instanceof HTMLElement)) return false;
    return Number(getComputedStyle(node).opacity) >= 0.99;
  }, null, { timeout: 10000 });
  const popoverText = await popover.innerText({ timeout: 10000 });
  const popoverClass = (await popover.getAttribute("class")) ?? "";
  const popoverShadow = await popover.evaluate((node) => getComputedStyle(node).boxShadow);
  const popoverStyle = await popover.evaluate((node) => {
    const style = getComputedStyle(node);
    return { backgroundColor: style.backgroundColor, opacity: style.opacity };
  });
  push(
    (await popover.getAttribute("data-theater-legacy-feedback-detail-menu-popover-card-free")) === "true" &&
      (await popover.getAttribute("aria-labelledby")) === "legacy-feedback-detail-menu-title" &&
      (await popover.locator("#legacy-feedback-detail-menu-title").count()) === 1 &&
      popoverClass.includes("rounded-none") &&
      popoverClass.includes("shadow-none") &&
      popoverClass.includes("ring-0") &&
      popoverClass.includes("[animation:none]") &&
      hasOnlyZeroBoxShadow(popoverShadow) &&
      hasOpaqueSurface(popoverStyle),
    `${viewportName} feedback detail menu popover is card-free and opaque`,
    `${popoverClass} shadow=${popoverShadow} style=${JSON.stringify(popoverStyle)}`,
  );
  push(
    popoverText.includes("錯失契機・2 項") &&
      popoverText.includes("建議說法・2 項") &&
      popoverText.includes("沒有先確認客戶最在意的預算界線") &&
      popoverText.includes("我先不談商品，只確認你想避免的風險") &&
      (await popover.locator('[data-theater-legacy-feedback-detail-section]').count()) === 2 &&
      (await popover.locator('[data-theater-legacy-feedback-detail-menu-sections="true"]').getAttribute("data-theater-legacy-feedback-detail-menu-sections-surface")) ===
        "row-list" &&
      (await popover.locator("li").count()) === 4,
    `${viewportName} feedback detail menu keeps both scored feedback groups`,
  );
  push(
    (await popover.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
      !(await hasElementHorizontalOverflow(popover)),
    `${viewportName} feedback detail menu avoids nested card chrome and overflow`,
  );
  await page.screenshot({
    path: resolve(screenshotDir, `legacy-feedback-detail-menu-${viewportName}.png`),
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden", timeout: 10000 });
  push(await trigger.evaluate((node) => document.activeElement === node), `${viewportName} feedback detail menu returns focus to the trigger after Escape`);
  await clearActiveElement(page);
}

function assertLegacySourceGuards() {
  const pageSource = readFileSync("src/app/(dashboard)/theater/[sessionId]/page.tsx", "utf8");
  const headerMetaBlock = extractSourceRange(
    pageSource,
    "function LegacyHeaderMetaPopover",
    "function TensionPill",
  );
  const sideRailBlock = extractSourceRange(
    pageSource,
    "function LegacySessionSideRail",
    "function QuickstartTheaterView",
  );
  const conversationBlock = extractSourceRange(
    pageSource,
    "function ConversationTurn",
    "function TypingTurn",
  );
  const emptyConversationBlock = extractSourceRange(
    pageSource,
    "function EmptyConversation",
    "function ConversationTurn",
  );
  const composerBlock = extractSourceRange(
    pageSource,
    'data-theater-legacy-composer-form="true"',
    "</form>",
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
  push(
    sideRailBlock.includes('data-theater-legacy-side-rail-layout="single-surface"') &&
      sideRailBlock.includes('id="legacy-theater-feedback"') &&
      sideRailBlock.includes("tabIndex={-1}") &&
      sideRailBlock.includes("scroll-mt-6") &&
      sideRailBlock.includes('data-theater-legacy-side-rail-command-strip="true"') &&
      sideRailBlock.includes('data-theater-legacy-side-rail-context-trigger="true"') &&
      sideRailBlock.includes('data-theater-legacy-side-rail-context-popover-card-free="true"') &&
      sideRailBlock.includes('data-theater-legacy-side-rail-context-rows-surface="row-list"') &&
      sideRailBlock.includes('data-theater-legacy-score-rows-surface="row-list"') &&
      sideRailBlock.includes('data-theater-legacy-feedback-actions="true"') &&
      sideRailBlock.includes('data-theater-legacy-feedback-actions-surface="single-popover"') &&
      sideRailBlock.includes('data-theater-legacy-feedback-detail-menu-trigger="true"') &&
      sideRailBlock.includes('data-theater-legacy-feedback-detail-menu-popover-card-free="true"') &&
      sideRailBlock.includes('aria-labelledby="legacy-feedback-detail-menu-title"') &&
      sideRailBlock.includes('data-theater-legacy-feedback-detail-menu-sections-surface="row-list"') &&
      sideRailBlock.includes("function FeedbackDetailsMenu") &&
      !sideRailBlock.includes("function FeedbackDetails({") &&
      !sideRailBlock.includes("data-theater-legacy-feedback-detail-trigger={id}") &&
      !sideRailBlock.includes('label="Persona"') &&
      !sideRailBlock.includes('data-theater-legacy-trait-rail="true"') &&
      !sideRailBlock.includes('data-theater-legacy-spin-summary="true"') &&
      !sideRailBlock.includes('data-theater-legacy-feedback-details="true"'),
    "legacy theater side rail source keeps single-surface popover markers",
  );
  push(
    !sideRailBlock.includes("/api/ai/theater") &&
      !sideRailBlock.includes("/api/ai/theater/score") &&
      !sideRailBlock.includes("data-route-b-stage-workspace"),
    "legacy theater side rail source does not depend on scoring or Route B surface",
  );
  push(
    pageSource.includes('data-theater-legacy-transcript-list="true"') &&
      pageSource.includes('data-theater-legacy-transcript-list-surface="empty"') &&
      pageSource.includes('data-theater-legacy-transcript-list-surface="row-list"') &&
      conversationBlock.includes('data-theater-legacy-transcript-turn="true"') &&
      conversationBlock.includes('data-theater-legacy-transcript-turn-card-free="true"') &&
      conversationBlock.includes("data-theater-legacy-transcript-turn-role={turn.role}") &&
      conversationBlock.includes('data-theater-legacy-transcript-turn-content="true"') &&
      !conversationBlock.includes("rounded-lg") &&
      !conversationBlock.includes("bg-card") &&
      !conversationBlock.includes("max-w-[88%]") &&
      !conversationBlock.includes("justify-end"),
    "legacy theater transcript source keeps row-list card-free markers",
  );
  push(
    !conversationBlock.includes("/api/ai/theater") &&
      !conversationBlock.includes("/api/ai/theater/score") &&
      !conversationBlock.includes("data-route-b-stage-workspace"),
    "legacy theater transcript source does not depend on scoring or Route B surface",
  );
  push(
    emptyConversationBlock.includes('data-theater-legacy-empty-chat-surface="opening-cue"') &&
      emptyConversationBlock.includes("text-left") &&
      !emptyConversationBlock.includes("border-dashed") &&
      !emptyConversationBlock.includes("bg-muted") &&
      !emptyConversationBlock.includes("rounded-lg") &&
      !emptyConversationBlock.includes("text-center") &&
      !emptyConversationBlock.includes("py-8") &&
      !emptyConversationBlock.includes("/api/ai/theater") &&
      !emptyConversationBlock.includes("/api/ai/theater/score") &&
      !emptyConversationBlock.includes("data-route-b-stage-workspace"),
    "legacy theater empty transcript source keeps flat opening cue markers",
  );
  push(
    composerBlock.includes('data-theater-legacy-composer-form-surface="command-shell"') &&
      composerBlock.includes('data-theater-legacy-composer-dock-surface="command-row"') &&
      composerBlock.includes('data-theater-legacy-composer-input-surface="writing-line"') &&
      composerBlock.includes('data-theater-legacy-completion-strip-surface="completion-cue"') &&
      composerBlock.includes('data-theater-legacy-completion-strip-mode="feedback-anchor"') &&
      composerBlock.includes('data-theater-legacy-completion-feedback-anchor="true"') &&
      composerBlock.includes('href="#legacy-theater-feedback"') &&
      composerBlock.includes("onClick={handleCompletionFeedbackAnchorClick}") &&
      composerBlock.includes("<TooltipContent>查看評分摘要</TooltipContent>") &&
      pageSource.includes("function TheaterSimulationContent") &&
      pageSource.includes("const handleCompletionFeedbackAnchorClick") &&
      pageSource.includes("target.focus({ preventScroll: true })") &&
      composerBlock.includes("border-hairline") &&
      composerBlock.includes("focus-visible:ring-2") &&
      !composerBlock.includes("<Textarea") &&
      !composerBlock.includes("dark:bg-input") &&
      !composerBlock.includes("border-transparent") &&
      !composerBlock.includes("focus-visible:ring-0") &&
      !composerBlock.includes("回到劇場啟動下一場演練") &&
      !composerBlock.includes("border-y border-hairline bg-paper py-2") &&
      !composerBlock.includes("border-y border-hairline bg-background py-3") &&
      !composerBlock.includes("rounded-lg") &&
      !composerBlock.includes("/api/ai/theater") &&
      !composerBlock.includes("/api/ai/theater/score") &&
      !composerBlock.includes("data-route-b-stage-workspace"),
    "legacy theater composer source keeps one command-shell surface",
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

async function clearActiveElement(page) {
  await page.mouse.move(20, 20);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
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

function hasTransparentColor(value) {
  if (!value || value === "transparent") return true;
  const rgbaAlpha = value.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
  return Boolean(rgbaAlpha && Number(rgbaAlpha[1]) < 0.01);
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
