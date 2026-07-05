#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Client as PgClient } from "pg";
import { buildRouteBHandoffFixture } from "./fixtures/route-b-handoff-fixture.mjs";

loadEnvFile(".env");

const require = createRequire(`${process.cwd()}/node_modules/playwright-core/`);
const { chromium } = require("playwright-core");

const baseUrl = process.env.DEMO_QA_BASE_URL ?? process.argv[2] ?? "http://localhost:3000";
const demoMemberEmail = process.env.DEMO_MEMBER_QA_EMAIL ?? "demo.member@asai.local";
const demoManagerEmail = process.env.DEMO_MANAGER_QA_EMAIL ?? "demo.manager@asai.local";
const screenshotDir = resolve(
  process.env.DEMO_QA_SCREENSHOT_DIR ?? "docs/06_audits-and-reports/screenshots/modern-ui/route-b-session-stage",
);
const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const handoff = buildRouteBHandoffFixture("route_b_session_ui_qa");
const seededTranscriptText = "QA transcript row seeded";
const routeBCommentPrefix = "【情境注記】";
const seededCommentTextsByViewport = {
  desktop: "QA 情境注記 desktop",
  mobile: "QA 情境注記 mobile",
};
const browserCommentTextsByViewport = {
  desktop: "QA UI 情境注記 desktop",
  mobile: "QA UI 情境注記 mobile",
};
const rawBooleanTokenPattern = /\b(?:true|false)\b/;
const checks = [];
const consoleErrors = [];

let db = null;
let createdSessionId = null;

mkdirSync(screenshotDir, { recursive: true });

if (dbUrl) {
  db = new PgClient({ connectionString: dbUrl });
  await db.connect();
}

try {
  await runProof();
} finally {
  if (db) await db.end();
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

async function runProof() {
  const beforeUsageCount = await countTheaterUsageLogs();
  const created = await memberPost("/api/theater/route-b/sessions", { handoff, isDemo: true });

  createdSessionId = created.body?.session?.id ?? null;
  push(created.status === 201 && Boolean(createdSessionId), "Route B session UI QA creates persisted session", `status=${created.status} session=${createdSessionId ?? ""}`);
  push(created.body?.session?.provider?.callAttempted === false, "session create remains no-provider");
  push(created.body?.session?.provider?.usageLogWritten === false, "session create does not fake AiUsageLog");
  pushNoPrivateSentinel(JSON.stringify(created.body), "session create response has no private sentinel");

  if (!createdSessionId) return;

  const managerRead = await managerGet(`/api/theater/route-b/sessions/${createdSessionId}`);
  push(managerRead.status === 404, "manager cannot read member-owned Route B session before UI proof", `status=${managerRead.status}`);

  const browser = await launchBrowser();
  try {
    await assertEmptyStageViewport(browser, "desktop", { width: 1440, height: 1000, isMobile: false });
    await assertEmptyStageViewport(browser, "mobile", { width: 390, height: 844, isMobile: true });

    const seededTurn = await memberPost(`/api/theater/route-b/sessions/${createdSessionId}/turns`, {
      content: seededTranscriptText,
      visibilityScope: "GROUP",
    });
    push(seededTurn.status === 201, "Route B session UI QA seeds group transcript turn without browser provider action", `status=${seededTurn.status}`);
    pushNoPrivateSentinel(JSON.stringify(seededTurn.body), "seeded group transcript response has no private sentinel");

    const seededPrivateCommentTargetId =
      created.body?.characters?.find((character) => character.role === "DECISION_MAKER")?.routeBCharacterId ??
      created.body?.characters?.find((character) => !character.isFocus)?.routeBCharacterId ??
      created.body?.characters?.[0]?.routeBCharacterId ??
      null;
    push(Boolean(seededPrivateCommentTargetId), "Route B session UI QA resolves private comment target");

    if (seededPrivateCommentTargetId) {
      for (const [viewportName, commentText] of Object.entries(seededCommentTextsByViewport)) {
        const seededComment = await memberPost(`/api/theater/route-b/sessions/${createdSessionId}/turns`, {
          content: `${routeBCommentPrefix} ${commentText}`,
          visibilityScope: "PRIVATE",
          addresseeRouteBCharacterId: seededPrivateCommentTargetId,
        });
        push(
          seededComment.status === 201,
          `Route B session UI QA seeds ${viewportName} private comment annotation without browser state patch`,
          `status=${seededComment.status}`,
        );
        pushNoPrivateSentinel(JSON.stringify(seededComment.body), `seeded ${viewportName} comment response has no private sentinel`);
      }
    }

    const redLineUpdatedAt = new Date().toISOString();
    const seededRedLineActions = await memberPost(`/api/theater/route-b/sessions/${createdSessionId}/red-line-actions`, {
      records: [
        {
          ruleId: "SIGNATURE_SUBSTITUTION",
          state: "ESCALATE",
          advisorReasonCode: "ESCALATION_REQUESTED",
          updatedAt: redLineUpdatedAt,
        },
        {
          ruleId: "PREMIUM_ADVANCE",
          state: "EVIDENCE_NEEDED",
          advisorReasonCode: "EVIDENCE_PENDING",
          updatedAt: redLineUpdatedAt,
        },
      ],
    });
    push(
      seededRedLineActions.status === 201,
      "Route B session UI QA seeds red-line action state for review row-list proof",
      `status=${seededRedLineActions.status}`,
    );
    push(
      seededRedLineActions.body?.providerBoundary?.providerCallAttempted === false &&
        seededRedLineActions.body?.providerBoundary?.aiUsageLogWritten === false &&
        seededRedLineActions.body?.persistenceEnvelope?.writesConfirmedCrmFact === false,
      "seeded red-line action state remains no-provider and no confirmed CRM write",
    );
    pushNoApiSeedPayloadSentinel(JSON.stringify(seededRedLineActions.body), "seeded red-line action response has no private payload value");

    const seededFeedbackReview = await memberPost(`/api/theater/route-b/sessions/${createdSessionId}/feedback-review`, {});
    push(
      seededFeedbackReview.status === 201 &&
        (seededFeedbackReview.body?.sections?.length ?? 0) >= 1 &&
        (seededFeedbackReview.body?.redLineFindings?.length ?? 0) >= 1,
      "Route B session UI QA seeds deterministic feedback review for selector row-list proof",
      `status=${seededFeedbackReview.status} sections=${seededFeedbackReview.body?.sections?.length ?? 0}`,
    );
    push(
      seededFeedbackReview.body?.providerBoundary?.providerCallAttempted === false &&
        seededFeedbackReview.body?.providerBoundary?.aiUsageLogWritten === false &&
        seededFeedbackReview.body?.persistenceEnvelope?.writesConfirmedCrmFact === false,
      "seeded feedback review remains no-provider and no confirmed CRM write",
    );
    push(
      (seededFeedbackReview.body?.redLineActionState?.escalateCount ?? 0) >= 1 &&
        (seededFeedbackReview.body?.redLineActionState?.evidenceNeededCount ?? 0) >= 1,
      "seeded feedback review consumes red-line action context",
    );
    pushNoApiSeedPayloadSentinel(JSON.stringify(seededFeedbackReview.body), "seeded feedback review response has no private payload value");

    const seededComplianceIntake = await memberGet(`/api/theater/route-b/sessions/${createdSessionId}/compliance-review-intake`);
    push(
      seededComplianceIntake.status === 200 && (seededComplianceIntake.body?.candidateCount ?? 0) >= 2,
      "Route B session UI QA seeds compliance intake candidates for row-list proof",
      `status=${seededComplianceIntake.status} candidates=${seededComplianceIntake.body?.candidateCount ?? 0}`,
    );
    push(
      seededComplianceIntake.body?.providerBoundary?.providerCallAttempted === false &&
        seededComplianceIntake.body?.providerBoundary?.aiUsageLogWritten === false &&
        seededComplianceIntake.body?.reviewBoundary?.triggersExternalNotification === false &&
        seededComplianceIntake.body?.reviewBoundary?.writesConfirmedCrmFact === false,
      "seeded compliance intake remains no-provider, no notification, and no confirmed CRM write",
    );
    pushNoApiSeedPayloadSentinel(JSON.stringify(seededComplianceIntake.body), "seeded compliance intake response has no private payload value");

    await assertStageViewport(browser, "desktop", { width: 1440, height: 1000, isMobile: false });
    await assertStageViewport(browser, "mobile", { width: 390, height: 844, isMobile: true });
  } finally {
    await browser.close();
  }

  const afterUsageCount = await countTheaterUsageLogs();
  if (beforeUsageCount !== null && afterUsageCount !== null) {
    push(afterUsageCount === beforeUsageCount, "Route B session UI proof writes no fake AiUsageLog", `before=${beforeUsageCount} after=${afterUsageCount}`);
  } else {
    push(true, "AiUsageLog DB count skipped because DIRECT_URL/DATABASE_URL is unavailable");
  }
}

async function assertEmptyStageViewport(browser, viewportName, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.isMobile,
    extraHTTPHeaders: {
      "x-asai-demo-user-email": demoMemberEmail,
    },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  bindConsoleErrors(page);

  try {
    await page.goto(`${baseUrl}/theater/${createdSessionId}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.getByRole("heading", { name: /多角色劇場/ }).waitFor({ timeout: 30000 });
    await assertStageWorkspaceSurface(page, `${viewportName} empty`);

    const stageLaneBrowser = page.locator('[data-route-b-stage-lane-browser="true"]');
    await stageLaneBrowser.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await stageLaneBrowser.getAttribute("data-route-b-stage-lane")) === "group",
      `${viewportName} empty proof starts in group lane`,
    );
    const groupPanel = stageLaneBrowser.locator('[data-route-b-stage-lane-panel="group"]');
    await groupPanel.waitFor({ state: "visible", timeout: 10000 });
    const emptyLane = groupPanel.locator('[data-route-b-empty-lane="group"]');
    await emptyLane.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await emptyLane.getAttribute("data-route-b-empty-lane-card-free")) === "true" &&
        (await emptyLane.getAttribute("data-route-b-empty-lane-row")) === "true",
      `${viewportName} empty group lane renders as card-free row`,
    );
    push(
      (await emptyLane.locator('[data-route-b-empty-lane-icon="true"]').count()) === 1 &&
        (await emptyLane.locator('[data-route-b-empty-lane-copy="true"]').count()) === 1,
      `${viewportName} empty group lane keeps icon and copy in one row`,
    );
    push(
      (await groupPanel.locator('[data-route-b-turn-row="true"]').count()) === 0,
      `${viewportName} empty group lane has no transcript rows before seed`,
    );
    push(
      (await emptyLane.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0,
      `${viewportName} empty group lane avoids nested card shells`,
    );
    await emptyLane.getByRole("button", { name: "群聊空狀態邊界" }).click();
    const emptyBoundary = page.locator('[data-route-b-empty-lane-boundary-popover-content="true"]');
    await emptyBoundary.waitFor({ state: "visible", timeout: 10000 });
    const emptyBoundaryText = await emptyBoundary.innerText({ timeout: 10000 });
    const emptyBoundaryFields = emptyBoundary.locator('[data-route-b-empty-lane-boundary-copy="advisor"]');
    push(
      metricLineValue(emptyBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(emptyBoundaryText, "回覆紀錄") === "未寫入" &&
        metricLineValue(emptyBoundaryText, "需顧問確認") === "需要" &&
        metricLineValue(emptyBoundaryText, "寫入 CRM 事實") === "不寫入" &&
        !/\b(?:true|false)\b|providerCallAttempted|usageLogWritten|writesConfirmedCrmFact/.test(emptyBoundaryText) &&
        (await emptyBoundaryFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await emptyBoundaryFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await emptyBoundaryFields.getAttribute("data-requires-confirmation")) === "true" &&
        (await emptyBoundaryFields.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} empty group lane boundary proves no provider and no confirmed CRM write`,
    );
    await page.keyboard.press("Escape");
    push(!(await hasElementHorizontalOverflow(stageLaneBrowser)), `${viewportName} empty stage lane browser has no internal horizontal overflow`);
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-empty-lane-${viewportName}.png`),
      fullPage: true,
    });
  } finally {
    await context.close();
  }
}

async function assertStageViewport(browser, viewportName, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: viewport.isMobile,
    extraHTTPHeaders: {
      "x-asai-demo-user-email": demoMemberEmail,
    },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  let providerCandidateRequestCount = 0;
  page.on("request", (request) => {
    if (request.url().includes("/next-turn/provider-candidate")) {
      providerCandidateRequestCount += 1;
    }
  });
  bindConsoleErrors(page);

  try {
    await page.goto(`${baseUrl}/theater/${createdSessionId}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.getByRole("heading", { name: /多角色劇場/ }).waitFor({ timeout: 30000 });

    const checksFromDom = await page.evaluate(() => {
      const text = document.body.innerText;
      const stageHeaderProvider = document
        .querySelector('[data-route-b-stage-header-provider]')
        ?.getAttribute("data-route-b-stage-header-provider");
      return {
        hasStageMode: text.includes("舞台模式"),
        hasStageViewTabs: Boolean(document.querySelector('[data-route-b-stage-view-tabs="true"]')),
        hasChatViewActive:
          document.querySelector('[data-route-b-stage-workspace="single-surface"]')?.getAttribute("data-route-b-stage-experience-active") ===
          "chat",
        hasMapTab: Boolean(document.querySelector('[data-route-b-stage-view-tab="map"]')),
        hasChatPanel: Boolean(document.querySelector('[data-route-b-stage-experience-panel="chat"]')),
        hasGroupLane: document.querySelector('[data-route-b-stage-lane-browser="true"]')?.getAttribute("data-route-b-stage-lane") === "group",
        hasPrivateLane: Boolean(document.querySelector('[data-route-b-stage-lane-tabs="true"] [aria-label="私聊"]')),
        hasProviderGuard: stageHeaderProvider === "guarded-disabled",
        hidesRawProviderGuard: !text.includes("guarded-disabled"),
        hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    });

    push(checksFromDom.hasStageMode, `${viewportName} stage renders stage mode label`);
    push(
      checksFromDom.hasStageViewTabs && checksFromDom.hasMapTab && checksFromDom.hasChatPanel,
      `${viewportName} stage exposes chat/map experience tabs`,
    );
    push(checksFromDom.hasChatViewActive, `${viewportName} stage starts in chat experience`);
    push(checksFromDom.hasGroupLane, `${viewportName} stage lane switcher defaults to group`);
    push(checksFromDom.hasPrivateLane, `${viewportName} stage lane switcher exposes private icon`);
    push(checksFromDom.hasProviderGuard, `${viewportName} stage keeps guarded-disabled provider proof in data marker`);
    push(checksFromDom.hidesRawProviderGuard, `${viewportName} stage hides raw guarded-disabled provider state in default view`);
    push(!checksFromDom.hasHorizontalOverflow, `${viewportName} stage has no horizontal overflow`);
    await assertRouteBStageHeaderRail(page, viewportName);
    await assertStageWorkspaceSurface(page, viewportName);
    await openStageView(page, "map");
    await assertRelationshipStageMapSurface(page, viewportName);
    await openStageView(page, "chat");
    const gameChatHud = page.locator('[data-route-b-game-chat-hud="true"]');
    await gameChatHud.waitFor({ state: "visible", timeout: 10000 });
    const gameChatHudClass = (await gameChatHud.getAttribute("class")) ?? "";
    push(
      (await gameChatHud.getAttribute("data-route-b-game-chat-hud-card-free")) === "true" &&
        gameChatHudClass.includes("border-b") &&
        gameChatHudClass.includes("bg-background") &&
        !/bg-paper|rounded-(lg|xl|2xl)|shadow-/.test(gameChatHudClass),
      `${viewportName} game chat HUD shell is card-free`,
      gameChatHudClass,
    );
    push(
      (await gameChatHud.locator('[data-route-b-game-chat-hud-summary-rail="true"]').count()) === 1 &&
        (await gameChatHud.getAttribute("data-route-b-game-chat-hud-proof-fields")) === "popover" &&
        (await gameChatHud.locator('[data-route-b-game-chat-hud-info-trigger="true"]').count()) === 1 &&
        (await gameChatHud.locator('[data-route-b-game-chat-hud-boundary-proof-trigger="true"]').count()) === 1,
      `${viewportName} game chat HUD keeps summary and boundary as one icon rail`,
    );
    push(
      (await gameChatHud.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0,
      `${viewportName} game chat HUD avoids nested card-like controls`,
    );
    const gameChatHudMetricRail = gameChatHud.locator('[data-route-b-inline-metrics="true"]');
    push(
      (await gameChatHudMetricRail.count()) === 1,
      `${viewportName} game chat HUD uses one inline metric rail`,
    );
    const gameChatHudMetricsText = await gameChatHudMetricRail.innerText({ timeout: 10000 });
    push(
      ["回合", "角色", "狀態提案"].every((label) => gameChatHudMetricsText.includes(label)) &&
        !["AI 回覆", "角色回覆", "locked", "on", "AI 呼叫嘗試", "回覆紀錄", "寫入 CRM 事實"].some((label) =>
          gameChatHudMetricsText.includes(label),
        ),
      `${viewportName} game chat HUD metric rail has expected labels`,
      gameChatHudMetricsText,
    );
    push(
      !(await hasElementHorizontalOverflow(gameChatHudMetricRail)),
      `${viewportName} game chat HUD metric rail has no internal horizontal overflow`,
    );
    const gameChatHudTextBeforeProof = await gameChatHud.innerText({ timeout: 10000 });
    push(
      (await gameChatHud.locator('[data-route-b-game-chat-hud-boundary-proof="true"]').count()) === 0 &&
        !["AI reply", "Chat Boundary", "Comment 注記", "角色回覆", "AI 呼叫嘗試", "回覆紀錄", "寫入 CRM 事實"].some((label) =>
          gameChatHudTextBeforeProof.includes(label),
        ),
      `${viewportName} game chat HUD hides boundary proof until popover opens`,
      gameChatHudTextBeforeProof,
    );
    await gameChatHud
      .getByRole("button", { name: "聊天邊界證明" })
      .click();
    const gameChatHudProofPopover = page.locator('[data-route-b-game-chat-hud-boundary-proof-popover="true"]');
    await gameChatHudProofPopover.waitFor({ state: "visible", timeout: 10000 });
    const gameChatHudProofPopoverClass = (await gameChatHudProofPopover.getAttribute("class")) ?? "";
    const gameChatHudProofPopoverText = await gameChatHudProofPopover.innerText({ timeout: 10000 });
    const gameChatHudProofText = await gameChatHudProofPopover
      .locator('[data-route-b-game-chat-hud-boundary-proof="true"]')
      .innerText({ timeout: 10000 });
    const gameChatHudProofFields = gameChatHudProofPopover.locator('[data-route-b-game-chat-hud-boundary-proof="true"]');
    push(
      (await gameChatHudProofPopover.getAttribute("data-route-b-game-chat-hud-boundary-proof-popover-card-free")) ===
        "true" &&
        gameChatHudProofPopoverClass.includes("rounded-none") &&
        gameChatHudProofPopoverClass.includes("shadow-none") &&
        !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(gameChatHudProofPopoverClass),
      `${viewportName} game chat HUD boundary proof popover is card-free`,
      gameChatHudProofPopoverClass,
    );
    const gameChatHudProofHeader = gameChatHudProofPopover.locator(
      '[data-route-b-game-chat-hud-boundary-header="proof-rail"]',
    );
    const gameChatHudProofHeaderClass = (await gameChatHudProofHeader.getAttribute("class")) ?? "";
    const gameChatHudProofHeaderText = await gameChatHudProofHeader.innerText({ timeout: 10000 });
    push(
      (await gameChatHudProofHeader.getAttribute("data-route-b-game-chat-hud-boundary-header-card-free")) === "true" &&
        gameChatHudProofHeaderClass.includes("border-y") &&
        gameChatHudProofHeaderClass.includes("bg-background") &&
        ["聊天邊界證明", "演練回合台", "不呼叫 AI", "不寫 CRM"].every((label) =>
          gameChatHudProofHeaderText.includes(label),
        ) &&
        !["聊天邊界\n演練回合台邊界", "演練回合台邊界"].some((label) =>
          gameChatHudProofHeaderText.includes(label),
        ) &&
        !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(gameChatHudProofHeaderClass) &&
        !(await hasElementHorizontalOverflow(gameChatHudProofHeader)),
      `${viewportName} game chat HUD boundary header is a flat proof rail`,
      gameChatHudProofHeaderText,
    );
    push(
      gameChatHudProofPopoverText.includes("聊天邊界證明") &&
        !/Chat Boundary|Route B game chat HUD/i.test(gameChatHudProofPopoverText),
      `${viewportName} game chat HUD boundary popover uses advisor-facing title`,
      gameChatHudProofPopoverText,
    );
    push(
      ["角色回覆", "AI 呼叫嘗試", "回覆紀錄", "寫入 CRM 事實"].every((label) =>
        gameChatHudProofText.includes(label),
      ) &&
        metricLineValue(gameChatHudProofText, "角色回覆") === "保護中" &&
        metricLineValue(gameChatHudProofText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(gameChatHudProofText, "回覆紀錄") === "未寫入" &&
        metricLineValue(gameChatHudProofText, "寫入 CRM 事實") === "不寫入" &&
        !/\b(?:true|false)\b/.test(gameChatHudProofText),
      `${viewportName} game chat HUD boundary proof popover uses advisor-facing no-provider copy`,
      gameChatHudProofText,
    );
    push(
      (await gameChatHudProofFields.getAttribute("data-route-b-game-chat-hud-boundary-proof-copy")) === "advisor" &&
        (await gameChatHudProofFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await gameChatHudProofFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await gameChatHudProofFields.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} game chat HUD boundary proof keeps raw values in hidden data markers`,
    );
    push(
      (await gameChatHudProofPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
        0 &&
        !(await hasElementHorizontalOverflow(gameChatHudProofPopover)),
      `${viewportName} game chat HUD boundary proof popover avoids card chrome and overflow`,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-game-chat-hud-boundary-proof-popover-${viewportName}.png`),
      fullPage: true,
    });
    await gameChatHud
      .getByRole("button", { name: "聊天邊界證明" })
      .click();
    await gameChatHudProofPopover.waitFor({ state: "hidden", timeout: 10000 });
    const stageLaneBrowser = page.locator('[data-route-b-stage-lane-browser="true"]');
    await stageLaneBrowser.waitFor({ state: "visible", timeout: 10000 });
    const stageLaneSummaryRail = stageLaneBrowser.locator('[data-route-b-stage-lane-summary-rail="hud"]');
    const stageLaneTabs = stageLaneBrowser.locator('[data-route-b-stage-lane-tabs="true"]');
    await stageLaneSummaryRail.waitFor({ state: "visible", timeout: 10000 });
    const stageLaneSummaryClass = (await stageLaneSummaryRail.getAttribute("class")) ?? "";
    const stageLaneTabsClass = (await stageLaneTabs.getAttribute("class")) ?? "";
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-header-rail="true"]').count()) === 0 &&
        (await stageLaneSummaryRail.getAttribute("data-route-b-stage-lane-summary-card-free")) === "true" &&
        (await stageLaneSummaryRail.getAttribute("data-route-b-stage-lane-summary")) === "group" &&
        stageLaneSummaryClass.includes("flex") &&
        !/rounded-(lg|xl|2xl)|shadow-/.test(stageLaneSummaryClass),
      `${viewportName} stage lane header is merged into the HUD summary rail`,
      stageLaneSummaryClass,
    );
    push(
      (await stageLaneTabs.getAttribute("data-route-b-stage-lane-tabs-card-free")) === "true" &&
        (await stageLaneTabs.getAttribute("data-route-b-stage-lane-tabs-surface")) === "icon-rail" &&
        stageLaneTabsClass.includes("border-y") &&
        stageLaneTabsClass.includes("bg-background") &&
        !stageLaneTabsClass.includes("rounded-full") &&
        (await stageLaneTabs.getByRole("button").count()) === 2,
      `${viewportName} stage lane switcher is an icon rail, not a pill card`,
      stageLaneTabsClass,
    );
    push(
      (await stageLaneBrowser.getAttribute("data-route-b-stage-lane")) === "group",
      `${viewportName} stage lane browser starts in group lane`,
    );
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-panel="group"]').count()) === 1,
      `${viewportName} stage lane browser renders one group panel`,
    );
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-panel]').count()) === 1,
      `${viewportName} stage lane browser renders only one active panel`,
    );
    const groupTranscriptRowList = stageLaneBrowser.locator('[data-route-b-turn-row-list="group"]');
    await groupTranscriptRowList.waitFor({ state: "visible", timeout: 10000 });
    const savedTranscriptRow = groupTranscriptRowList.locator('[data-route-b-turn-row="true"]').filter({ hasText: seededTranscriptText });
    await savedTranscriptRow.waitFor({ state: "visible", timeout: 10000 });
    const groupTranscriptRows = groupTranscriptRowList.locator('[data-route-b-turn-row="true"]');
    const groupTranscriptRowCount = await groupTranscriptRows.count();
    push(groupTranscriptRowCount >= 1, `${viewportName} group lane renders transcript row list`);
    push(
      (await groupTranscriptRows.locator('[data-route-b-turn-metadata="true"]').count()) === groupTranscriptRowCount,
      `${viewportName} transcript rows keep speaker metadata rail`,
    );
    push(
      (await groupTranscriptRows.locator('[class*="rounded-lg"][class*="border"]').count()) === 0,
      `${viewportName} transcript rows avoid rounded card shells`,
    );
    push(
      (await savedTranscriptRow.getAttribute("data-route-b-turn-card-free")) === "true" &&
        (await savedTranscriptRow.getAttribute("data-route-b-turn-speaker-kind")) === "advisor" &&
        (await savedTranscriptRow.getAttribute("data-route-b-turn-scope")) === "group" &&
        (await savedTranscriptRow.getAttribute("data-ai-usage-log-written")) === "false",
      `${viewportName} saved transcript row keeps role/scope/no-usage markers`,
    );
    await stageLaneBrowser.getByRole("button", { name: "私聊", exact: true }).click();
    push(
      (await stageLaneBrowser.getAttribute("data-route-b-stage-lane")) === "private",
      `${viewportName} stage lane switcher opens private lane`,
    );
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-panel="private"]').count()) === 1,
      `${viewportName} stage lane browser renders one private panel`,
    );
    const privateCharacterRowList = stageLaneBrowser.locator('[data-route-b-private-character-row-list="true"]');
    await privateCharacterRowList.waitFor({ state: "visible", timeout: 10000 });
    const privateCharacterRows = privateCharacterRowList.locator('[data-route-b-private-character-row="true"]');
    const privateCharacterRowCount = await privateCharacterRows.count();
    push(privateCharacterRowCount >= 2, `${viewportName} private lane renders character row browser`);
    push(
      (await privateCharacterRows.locator('[data-route-b-private-character-action="true"]').count()) ===
        privateCharacterRowCount,
      `${viewportName} private character rows keep one primary action each`,
    );
    push(
      (await privateCharacterRows.locator('[data-route-b-private-character-meta="true"]').count()) ===
        privateCharacterRowCount,
      `${viewportName} private character rows keep inline metadata`,
    );
    const privateCharacterPopovers = privateCharacterRows.locator('[data-route-b-private-character-popover="true"]');
    push(
      (await privateCharacterPopovers.count()) === privateCharacterRowCount,
      `${viewportName} private character rows move cues into icon popovers`,
    );
    await privateCharacterPopovers.first().click();
    const privateCharacterPopoverContent = page.locator('[data-route-b-private-character-popover-content="true"]:visible');
    await privateCharacterPopoverContent.waitFor({ state: "visible", timeout: 10000 });
    const privateCharacterPopoverText = await privateCharacterPopoverContent.innerText({ timeout: 10000 });
    push(
      privateCharacterPopoverText.includes("私聊提示") &&
        !/private cue/i.test(privateCharacterPopoverText) &&
        privateCharacterPopoverText.trim().length > 20,
      `${viewportName} private character popover exposes role cue detail`,
    );
    await page.keyboard.press("Escape");
    push(
      (await privateCharacterRowList.locator('[class*="rounded-md"], [data-route-b-private-character-pill="true"]').count()) === 0,
      `${viewportName} private character rows avoid card/pill chrome`,
    );
    push(
      (await privateCharacterRows.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
        0,
      `${viewportName} private character rows avoid nested card shells`,
    );
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-panel]').count()) === 1,
      `${viewportName} stage lane browser keeps only one active panel after switch`,
    );
    push(!(await hasElementHorizontalOverflow(stageLaneBrowser)), `${viewportName} stage lane browser has no internal horizontal overflow`);
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-lane-switcher-${viewportName}.png`),
      fullPage: true,
    });
    await stageLaneBrowser.getByRole("button", { name: "群聊", exact: true }).click();
    push(
      (await stageLaneBrowser.getAttribute("data-route-b-stage-lane")) === "group",
      `${viewportName} stage lane switcher returns to group lane`,
    );
    const composerDock = page.locator('[data-route-b-composer-dock="true"]');
    await composerDock.waitFor({ state: "visible", timeout: 10000 });
    const composerDockClass = (await composerDock.getAttribute("class")) ?? "";
    push(
      (await composerDock.getAttribute("data-route-b-composer-dock-card-free")) === "true" &&
        (await composerDock.getAttribute("data-route-b-composer-flow")) === "single-surface" &&
        (await composerDock.getAttribute("data-route-b-composer-flow-surface")) === "input-command-rail" &&
        composerDockClass.includes("border-t") &&
        composerDockClass.includes("bg-background") &&
        !/bg-paper|rounded-(lg|xl|2xl)|shadow-/.test(composerDockClass),
      `${viewportName} composer dock is one card-free input command flow`,
      composerDockClass,
    );
    push(
      (await composerDock.locator('[data-slot="card"]').count()) === 0 &&
        !(await hasElementHorizontalOverflow(composerDock)),
      `${viewportName} composer dock single flow avoids card shells and overflow`,
    );
    const advisorComposer = composerDock.locator('[data-route-b-advisor-composer="true"]');
    await advisorComposer.waitFor({ state: "visible", timeout: 10000 });
    const advisorComposerClass = (await advisorComposer.getAttribute("class")) ?? "";
    push(
      (await advisorComposer.getAttribute("data-route-b-advisor-composer-card-free")) === "true" &&
        (await advisorComposer.getAttribute("data-route-b-advisor-composer-surface")) === "inline-flow" &&
        !advisorComposerClass.includes("border-y") &&
        !/rounded-(lg|xl|2xl)|shadow-/.test(advisorComposerClass),
      `${viewportName} advisor composer shares the single inline flow`,
      advisorComposerClass,
    );
    push(
      (await advisorComposer.locator('[data-route-b-advisor-input-row="true"]').count()) === 1 &&
        (await advisorComposer.locator('[data-route-b-advisor-summary-rail="true"]').count()) === 1 &&
        (await advisorComposer.locator('[data-route-b-advisor-input="true"]').count()) === 1,
      `${viewportName} advisor composer keeps input and metadata in one row`,
    );
    push(
      (await advisorComposer.locator('[class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0,
      `${viewportName} advisor composer avoids nested card-like controls`,
    );
    const modeDock = composerDock.locator('[data-route-b-mode-dock="true"]');
    const modeTabs = modeDock.locator('[data-route-b-mode-tabs="true"]');
    const composerActions = modeDock.locator('[data-route-b-composer-actions="true"]');
    push(await modeDock.isVisible(), `${viewportName} composer renders mode dock`);
    const modeDockClass = (await modeDock.getAttribute("class")) ?? "";
    push(
      (await modeDock.getAttribute("data-route-b-mode-dock-card-free")) === "true" &&
        (await modeDock.getAttribute("data-route-b-mode-dock-surface")) === "command-rail" &&
        !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(modeDockClass),
      `${viewportName} composer mode dock declares card-free flow`,
      modeDockClass,
    );
    const modeTabsClass = (await modeTabs.getAttribute("class")) ?? "";
    push(
      (await modeTabs.getAttribute("data-route-b-mode-tabs-card-free")) === "true" &&
        (await modeTabs.getAttribute("data-route-b-mode-tabs-surface")) === "icon-rail" &&
        modeTabsClass.includes("border-y") &&
        modeTabsClass.includes("bg-background") &&
        !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(modeTabsClass),
      `${viewportName} composer mode tabs are a flat icon rail`,
      modeTabsClass,
    );
    push((await modeTabs.getByRole("button").count()) === 3, `${viewportName} composer mode dock exposes three icon tabs`);
    const modeTabIds = await modeTabs.locator("[data-route-b-mode-tab]").evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-route-b-mode-tab")),
    );
    push(
      ["converse", "observe", "comment"].every((mode) => modeTabIds.includes(mode)),
      `${viewportName} composer mode tabs expose stable mode ids`,
      modeTabIds.join(","),
    );
    push(
      (await modeTabs.locator('[data-route-b-mode-tab-active="true"]').count()) === 1 &&
        (await modeTabs.locator('[data-route-b-mode-tab="converse"]').getAttribute("data-route-b-mode-tab-active")) === "true",
      `${viewportName} composer mode active marker starts in converse`,
    );
    const composerActionsClass = (await composerActions.getAttribute("class")) ?? "";
    push(
      (await composerActions.getAttribute("data-route-b-composer-actions-card-free")) === "true" &&
        (await composerActions.getAttribute("data-route-b-composer-actions-surface")) === "icon-rail" &&
        composerActionsClass.includes("border-y") &&
        composerActionsClass.includes("bg-background") &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(composerActionsClass) &&
        (await composerActions.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} composer actions render as a flat icon rail`,
      composerActionsClass,
    );
    const composerProviderProofTrigger = composerActions.locator(
      '[data-route-b-composer-provider-proof-trigger="true"]',
    );
    push(
      (await composerActions.locator('[data-route-b-composer-action="next-turn-preview"]').count()) === 1 &&
        (await composerActions.locator('[data-route-b-composer-action="provider-proof-locked"]').count()) === 1 &&
        (await composerActions.locator('[data-route-b-composer-action-surface="proof-popover"]').count()) === 1 &&
        (await modeDock.getByRole("button", { name: "下一回合預覽" }).count()) === 1 &&
        (await composerProviderProofTrigger.count()) === 1,
      `${viewportName} composer mode dock keeps next-turn actions as icons`,
    );
    await composerProviderProofTrigger.click();
    const composerProviderProofPopover = page.locator('[data-route-b-composer-provider-proof-popover="true"]');
    await composerProviderProofPopover.waitFor({ state: "visible", timeout: 10000 });
    const composerProviderProofText = await composerProviderProofPopover.innerText({ timeout: 10000 });
    const composerProviderProofFields = composerProviderProofPopover.locator('[data-route-b-composer-provider-proof-copy="advisor"]');
    push(
      metricLineValue(composerProviderProofText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(composerProviderProofText, "回覆紀錄") === "未寫入" &&
        metricLineValue(composerProviderProofText, "需顧問確認") === "需要" &&
        metricLineValue(composerProviderProofText, "寫入 CRM 事實") === "不寫入" &&
        !rawBooleanTokenPattern.test(composerProviderProofText) &&
        (await composerProviderProofFields.getAttribute("data-route-b-composer-provider-proof-fields")) === "popover" &&
        (await composerProviderProofFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await composerProviderProofFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await composerProviderProofFields.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} composer provider proof popover proves no provider and no confirmed CRM write`,
    );
    const composerProviderProofPopoverClass = (await composerProviderProofPopover.getAttribute("class")) ?? "";
    const composerProviderProofPopoverShadow = await composerProviderProofPopover.evaluate((element) =>
      getComputedStyle(element).boxShadow,
    );
    push(
        composerProviderProofPopoverClass.includes("rounded-none") &&
        composerProviderProofPopoverClass.includes("max-h-[min(62vh,420px)]") &&
        composerProviderProofPopoverClass.includes("overflow-y-auto") &&
        composerProviderProofPopoverClass.includes("-translate-y-36") &&
        composerProviderProofPopoverClass.includes("shadow-none") &&
        composerProviderProofPopoverClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(composerProviderProofPopoverShadow) &&
        (await composerProviderProofPopover.getAttribute("data-route-b-composer-provider-proof-popover-card-free")) === "true" &&
        (await composerProviderProofPopover.locator('[data-slot="card"]').count()) === 0 &&
        !/rounded-(lg|xl|2xl)|shadow-(?!none)|bg-card/.test(composerProviderProofPopoverClass) &&
        !(await hasElementHorizontalOverflow(composerProviderProofPopover)),
      `${viewportName} composer provider proof opens as card-free popover`,
      `${composerProviderProofPopoverClass} shadow=${composerProviderProofPopoverShadow}`,
    );
    const composerProviderProofHeader = composerProviderProofPopover.locator(
      '[data-route-b-composer-provider-proof-header="proof-rail"]',
    );
    const composerProviderProofHeaderClass = (await composerProviderProofHeader.getAttribute("class")) ?? "";
    const composerProviderProofHeaderText = await composerProviderProofHeader.innerText({ timeout: 10000 });
    push(
      (await composerProviderProofHeader.count()) === 1 &&
        (await composerProviderProofHeader.getAttribute("data-route-b-composer-provider-proof-header-card-free")) === "true" &&
        composerProviderProofHeaderClass.includes("border-y") &&
        composerProviderProofHeaderClass.includes("bg-background") &&
        !/rounded-(?:md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(composerProviderProofHeaderClass) &&
        composerProviderProofHeaderText.includes("回覆保護範圍") &&
        composerProviderProofHeaderText.includes("預覽可用") &&
        composerProviderProofHeaderText.includes("不呼叫 AI") &&
        composerProviderProofHeaderText.includes("不寫 CRM") &&
        !["AI 回覆邊界證明", "AI 回覆邊界\n完成回覆紀錄證明"].some((label) =>
          composerProviderProofHeaderText.includes(label),
        ) &&
        !(await hasElementHorizontalOverflow(composerProviderProofHeader)),
      `${viewportName} composer provider proof header is a flat rail`,
      `${composerProviderProofHeaderClass} text=${composerProviderProofHeaderText}`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-composer-provider-proof-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await composerProviderProofPopover.waitFor({ state: "hidden", timeout: 10000 });
    push(
      !(await hasElementHorizontalOverflow(modeDock)) && !(await hasElementHorizontalOverflow(composerActions)),
      `${viewportName} composer mode dock has no internal horizontal overflow`,
    );
    await modeDock.getByRole("button", { name: "觀察模式", exact: true }).click();
    const observeStrip = composerDock.locator('[data-route-b-observe-strip="true"]');
    await observeStrip.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await modeDock.getAttribute("data-route-b-composer-mode")) === "observe" &&
        (await modeTabs.locator('[data-route-b-mode-tab="observe"]').getAttribute("data-route-b-mode-tab-active")) === "true" &&
        (await composerDock.locator('[data-route-b-advisor-composer="true"]').count()) === 0 &&
        (await composerDock.locator('[data-route-b-comment-mode="true"]').count()) === 0,
      `${viewportName} composer mode marker switches to observe-only content`,
    );
    push(
      (await composerDock.locator('[data-route-b-observe-strip="true"]').count()) === 1 &&
      (await observeStrip.getAttribute("data-route-b-observe-card-free")) === "true" &&
        (await observeStrip.getAttribute("data-route-b-observe-surface")) === "inline-flow" &&
        (await observeStrip.getAttribute("data-route-b-observe-provider-state")) === "guarded" &&
        (await observeStrip.getAttribute("data-provider-call-attempted")) === "false" &&
        (await observeStrip.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await observeStrip.getAttribute("data-writes-confirmed-crm-fact")) === "false" &&
        (await observeStrip.locator('[data-route-b-observe-metadata="true"]').count()) === 1,
      `${viewportName} composer mode dock switches to card-free observe strip`,
    );
    push(
      (await observeStrip.locator('[class*="rounded-lg"][class*="border"]').count()) === 0 &&
        (await observeStrip.locator('[data-slot="card"]').count()) === 0 &&
        !((await observeStrip.getAttribute("class")) ?? "").includes("border-y") &&
        !(await hasElementHorizontalOverflow(observeStrip)),
      `${viewportName} observe strip avoids nested card-like controls`,
    );
    const observeMetadataText = await observeStrip.locator('[data-route-b-observe-metadata="true"]').innerText({ timeout: 10000 });
    const observeMetadata = observeStrip.locator('[data-route-b-observe-metadata="true"]');
    const observeActions = observeStrip.locator('[data-route-b-observe-actions="preview-locked"]');
    push(
      observeMetadataText.includes("觀察回合") &&
        observeMetadataText.includes("導演預覽") &&
        !/AI 回覆|provider|保護中|已開啟/.test(observeMetadataText) &&
        (await observeMetadata.getAttribute("data-route-b-observe-provider-copy")) === "popover-only" &&
        (await observeMetadata.getAttribute("data-route-b-observe-provider-state")) === "guarded" &&
        (await observeMetadata.getAttribute("data-route-b-observe-provider-enabled")) === "false",
      `${viewportName} observe strip keeps provider state out of the visible rail`,
      observeMetadataText,
    );
    const observeActionsClass = (await observeActions.getAttribute("class")) ?? "";
    push(
      (await observeActions.count()) === 1 &&
        (await observeActions.getAttribute("data-route-b-observe-actions-card-free")) === "true" &&
        (await observeActions.getAttribute("data-route-b-observe-actions-surface")) === "icon-rail" &&
        observeActionsClass.includes("border-y") &&
        observeActionsClass.includes("bg-background") &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(observeActionsClass) &&
        (await observeActions.locator('[data-route-b-composer-action="next-turn-preview"]').count()) === 1 &&
        (await observeActions.locator('[data-route-b-composer-action="provider-proof-locked"]').count()) === 0 &&
        (await modeDock.locator('[data-route-b-composer-actions="true"]').count()) === 0,
      `${viewportName} observe actions live inside the strip icon rail`,
      observeActionsClass,
    );
    await observeStrip.getByRole("button", { name: "觀察模式邊界" }).click();
    const observeInfoPopover = page.locator('[data-route-b-observe-info-popover="true"]');
    await observeInfoPopover.waitFor({ state: "visible", timeout: 10000 });
    const observeInfoText = await observeInfoPopover.innerText({ timeout: 10000 });
    const observeInfoFields = observeInfoPopover.locator('[data-route-b-observe-boundary-rail="true"]');
    const observeInfoPopoverClass = (await observeInfoPopover.getAttribute("class")) ?? "";
    push(
      metricLineValue(observeInfoText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(observeInfoText, "回覆紀錄") === "未寫入" &&
        metricLineValue(observeInfoText, "寫入 CRM 事實") === "不寫入" &&
        !/\b(?:true|false)\b/.test(observeInfoText) &&
        (await observeInfoFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await observeInfoFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await observeInfoFields.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} observe strip boundary popover proves no provider and no confirmed CRM write`,
    );
    push(
      (await observeInfoPopover.locator('[data-route-b-observe-boundary-rail="true"]').count()) === 1 &&
        (await observeInfoPopover.getAttribute("data-route-b-observe-info-popover-card-free")) === "true" &&
        observeInfoPopoverClass.includes("rounded-none") &&
        observeInfoPopoverClass.includes("shadow-none") &&
        observeInfoPopoverClass.includes("ring-0") &&
        !(await hasElementHorizontalOverflow(observeInfoPopover)),
      `${viewportName} observe boundary popover uses a card-free semantic marker`,
      observeInfoPopoverClass,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-observe-rail-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await modeDock.getByRole("button", { name: "對話模式", exact: true }).click();
    push(
      (await composerDock.locator('[data-route-b-advisor-composer="true"]').count()) === 1 &&
        (await modeTabs.locator('[data-route-b-mode-tab="converse"]').getAttribute("data-route-b-mode-tab-active")) === "true",
      `${viewportName} composer mode dock returns to advisor composer`,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-mode-dock-${viewportName}.png`),
      fullPage: true,
    });
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-runtime-metrics-${viewportName}.png`),
      fullPage: true,
    });

    await page.getByRole("button", { name: "舞台角色" }).click();
    const characterPopover = page.locator('[data-route-b-character-popover="true"][data-open]');
    await characterPopover.waitFor({ state: "visible", timeout: 10000 });
    const characterRowList = characterPopover.locator('[data-route-b-character-row-list="true"]');
    const characterRows = characterRowList.locator('[data-route-b-character-row="true"]');
    const characterRowCount = await characterRows.count();
    push(characterRowCount >= 2, `${viewportName} character popover renders compact row list`);
    push(
      (await characterPopover.locator('[data-route-b-inline-metrics="true"]').count()) === characterRowCount,
      `${viewportName} character rows use inline metric rails`,
    );
    const characterPopoverText = await characterPopover.innerText({ timeout: 10000 });
    push(
      ["角色清單", "舞台角色", "事實", "推論", "未知"].every((label) => characterPopoverText.includes(label)) &&
        !/Characters/i.test(characterPopoverText),
      `${viewportName} character row metrics keep expected labels`,
    );
    push(
      (await characterRowList.locator('[class*="rounded-lg"][class*="border"]').count()) === 0,
      `${viewportName} character popover avoids nested card rows`,
    );
    push(
      !(await hasElementHorizontalOverflow(characterRowList)),
      `${viewportName} character row list has no internal horizontal overflow`,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-character-rows-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "關係證據" }).click();
    const relationshipEvidencePopover = page.locator('[data-route-b-relationship-evidence-popover="true"][data-open]');
    await relationshipEvidencePopover.waitFor({ state: "visible", timeout: 10000 });
    const relationshipEvidenceText = await relationshipEvidencePopover.innerText({ timeout: 10000 });
    const hasRelationshipEvidence =
      relationshipEvidenceText.includes("關係證據") &&
      relationshipEvidenceText.includes("林先生與林太太是共同決策關係。") &&
      relationshipEvidenceText.includes("確認狀態") &&
      relationshipEvidenceText.includes("可見範圍") &&
      relationshipEvidenceText.includes("模式") &&
      !/factStatus|visibilityScope|UNKNOWN|mode/i.test(relationshipEvidenceText);
    push(hasRelationshipEvidence, `${viewportName} stage renders relationship evidence in icon popover`);
    const relationshipEvidenceRowList = relationshipEvidencePopover.locator(
      '[data-route-b-relationship-evidence-row-list="true"]',
    );
    const relationshipEvidenceRows = relationshipEvidenceRowList.locator(
      '[data-route-b-relationship-evidence-row="true"]',
    );
    const relationshipEvidenceRowCount = await relationshipEvidenceRows.count();
    push(relationshipEvidenceRowCount >= 1, `${viewportName} relationship evidence renders compact row list`);
    push(
      (await relationshipEvidencePopover.locator('[data-route-b-inline-metrics="true"]').count()) ===
        relationshipEvidenceRowCount,
      `${viewportName} relationship evidence rows use inline metric rails`,
    );
    push(
      (await relationshipEvidenceRowList.locator('[class*="rounded-lg"][class*="border"]').count()) === 0,
      `${viewportName} relationship evidence popover avoids nested card rows`,
    );
    push(
      !(await hasElementHorizontalOverflow(relationshipEvidenceRowList)),
      `${viewportName} relationship evidence row list has no internal horizontal overflow`,
    );
    push(!(await hasHorizontalOverflow(page)), `${viewportName} relationship evidence popover has no horizontal overflow`);
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-relationship-evidence-rows-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    const providerProofTrigger = page.locator('[data-route-b-provider-proof-trigger="true"]');
    await providerProofTrigger.click();
    const providerProofPopover = page.locator('[data-route-b-provider-proof-popover="true"]');
    await providerProofPopover.waitFor({ state: "visible", timeout: 10000 });
    const providerProofText = await providerProofPopover.innerText({ timeout: 10000 });
    const providerProofPopoverClass = (await providerProofPopover.getAttribute("class")) ?? "";
    const providerProofPopoverShadow = await providerProofPopover.evaluate((node) =>
      getComputedStyle(node).boxShadow,
    );
    const providerProofFields = providerProofPopover.locator('[data-route-b-provider-proof-copy="advisor"]');
    const hasNoFakeUsage = metricLineValue(providerProofText, "回覆紀錄") === "未寫入";
    const hasProviderCallProof = metricLineValue(providerProofText, "AI 呼叫嘗試") === "未嘗試";
    const hasStateProposalBoundary =
      metricLineValue(providerProofText, "需顧問確認") === "需要" &&
      metricLineValue(providerProofText, "寫入 CRM 事實") === "不寫入";
    const hasVisibilityProof =
      metricLineValue(providerProofText, "使用者可讀") === "只限顧問" &&
      metricLineValue(providerProofText, "回合欄位隔離") === "已隔離" &&
      metricLineValue(providerProofText, "AI 內容保留") === "不保留";
    push(hasProviderCallProof, `${viewportName} stage renders advisor no-call proof in icon popover`);
    push(hasNoFakeUsage, `${viewportName} stage renders advisor no fake AiUsageLog proof in icon popover`);
    push(hasStateProposalBoundary, `${viewportName} stage renders advisor state proposal write boundary in icon popover`);
    push(hasVisibilityProof, `${viewportName} stage renders advisor visibility proof in icon popover`);
    push(
      !/\b(?:true|false)\b/.test(providerProofText) &&
        (await providerProofFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await providerProofFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await providerProofFields.getAttribute("data-owner-only-read")) === "true" &&
        (await providerProofFields.getAttribute("data-scoped-turn-columns-persisted")) === "true" &&
        (await providerProofFields.getAttribute("data-stores-provider-body")) === "false",
      `${viewportName} stage provider proof hides raw booleans while keeping data markers`,
      providerProofText,
    );
    push(
      (await providerProofPopover.getAttribute("data-route-b-provider-proof-popover-card-free")) === "true" &&
        providerProofPopoverClass.includes("rounded-none") &&
        providerProofPopoverClass.includes("shadow-none") &&
        providerProofPopoverClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(providerProofPopoverShadow),
      `${viewportName} provider proof popover shell is card-free`,
      `${providerProofPopoverClass} shadow=${providerProofPopoverShadow}`,
    );
    const providerProofHeader = providerProofPopover.locator('[data-route-b-provider-proof-header="proof-rail"]');
    const providerProofHeaderClass = (await providerProofHeader.getAttribute("class")) ?? "";
    const providerProofHeaderText = await providerProofHeader.innerText({ timeout: 10000 });
    push(
      (await providerProofHeader.count()) === 1 &&
      (await providerProofHeader.getAttribute("data-route-b-provider-proof-header-card-free")) === "true" &&
        providerProofHeaderClass.includes("border-y") &&
        providerProofHeaderClass.includes("bg-background") &&
        !/rounded-(?:md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(providerProofHeaderClass) &&
        providerProofHeaderText.includes("回覆保護範圍") &&
        providerProofHeaderText.includes("不呼叫 AI") &&
        providerProofHeaderText.includes("需顧問確認") &&
        providerProofHeaderText.includes("不寫 CRM") &&
        !["AI 回覆範圍證明", "AI 回覆邊界\n範圍證明"].some((label) =>
          providerProofHeaderText.includes(label),
        ) &&
        !(await hasElementHorizontalOverflow(providerProofHeader)),
      `${viewportName} provider proof header is a flat rail`,
      `${providerProofHeaderClass} text=${providerProofHeaderText}`,
    );
    push(
      (await providerProofPopover.locator('[data-slot="card"]').count()) === 0,
      `${viewportName} provider proof popover avoids nested card surfaces`,
    );
    push(!(await hasHorizontalOverflow(page)), `${viewportName} provider guard popover has no horizontal overflow`);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-provider-proof-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "下一回合預覽" }).click();
    const nextTurnPopover = page.locator('[data-route-b-next-turn-popover-card-free="true"][data-open]');
    await nextTurnPopover.waitFor({ state: "visible", timeout: 10000 });
    const nextTurnPopoverClass = (await nextTurnPopover.getAttribute("class")) ?? "";
    const nextTurnPreviewText = await nextTurnPopover.innerText({ timeout: 10000 });
    push(nextTurnPreviewText.includes("下一回合預覽"), `${viewportName} next-turn preview opens from icon popover`);
    push(
      nextTurnPopoverClass.includes("rounded-none") &&
        nextTurnPopoverClass.includes("border") &&
        nextTurnPopoverClass.includes("shadow-none") &&
        !/rounded-(lg|xl|2xl|full)|bg-paper|bg-card/.test(nextTurnPopoverClass),
      `${viewportName} next-turn preview popover shell is card-free`,
      nextTurnPopoverClass,
    );
    const nextTurnBrowser = page.locator('[data-route-b-next-turn-browser="true"]');
    await nextTurnBrowser.waitFor({ state: "visible", timeout: 10000 });
    push(await nextTurnBrowser.isVisible(), `${viewportName} next-turn preview renders single browser`);
    const nextTurnBrowserText = await nextTurnBrowser.innerText({ timeout: 10000 });
    const nextTurnBrowserClass = (await nextTurnBrowser.getAttribute("class")) ?? "";
    push(
      (await nextTurnBrowser.getAttribute("data-route-b-next-turn-browser-card-free")) === "true" &&
        nextTurnBrowserClass.includes("border-y") &&
        !/rounded-(lg|xl|2xl)|shadow-/.test(nextTurnBrowserClass),
      `${viewportName} next-turn browser shell is a card-free band`,
      nextTurnBrowserClass,
    );
    push(
      nextTurnBrowserText.includes("下一回合瀏覽") &&
        !/Next-turn Browser|Status|Scope|Preview Boundary|present/i.test(nextTurnBrowserText),
      `${viewportName} next-turn browser uses advisor-facing labels`,
      nextTurnBrowserText,
    );
    const nextTurnHeader = nextTurnBrowser.locator('[data-route-b-next-turn-header="compact-command-rail"]');
    await nextTurnHeader.waitFor({ state: "visible", timeout: 10000 });
    const nextTurnHeaderClass = (await nextTurnHeader.getAttribute("class")) ?? "";
    const nextTurnHeaderText = await nextTurnHeader.innerText({ timeout: 10000 });
    push(
      (await nextTurnHeader.getAttribute("data-route-b-next-turn-header-card-free")) === "true" &&
        (await nextTurnHeader.getAttribute("data-route-b-next-turn-header-guidance")) === "popover" &&
        nextTurnHeaderClass.includes("border-y") &&
        nextTurnHeaderClass.includes("bg-background") &&
        (await nextTurnHeader.locator('[data-route-b-next-turn-guidance-trigger="true"]').count()) === 1 &&
        (await nextTurnHeader.locator('[data-route-b-next-turn-tabs="icon-rail"]').count()) === 1 &&
        (await nextTurnHeader.locator('[data-route-b-next-turn-refresh-action="true"]').count()) === 1 &&
        !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(nextTurnHeaderClass),
      `${viewportName} next-turn browser header compresses guidance, tabs, and refresh into one command rail`,
      nextTurnHeaderClass,
    );
    push(
      nextTurnHeaderText.includes("下一回合瀏覽") &&
        nextTurnHeaderText.includes("下一回合預覽") &&
        nextTurnHeaderText.includes("只讀預覽・四類切換・需確認") &&
        !nextTurnHeaderText.includes("只讀取不呼叫外部 AI") &&
        !nextTurnHeaderText.includes("尚未讀取預覽"),
      `${viewportName} next-turn browser header keeps only a short summary before popover`,
      nextTurnHeaderText,
    );
    const nextTurnTabs = nextTurnHeader.locator('[data-route-b-next-turn-tabs="icon-rail"]');
    const nextTurnTabsClass = (await nextTurnTabs.getAttribute("class")) ?? "";
    push(
      (await nextTurnTabs.getAttribute("data-route-b-next-turn-tabs-card-free")) === "true" &&
        nextTurnTabsClass.includes("border-y") &&
        nextTurnTabsClass.includes("bg-background") &&
        (await nextTurnTabs.locator('[data-route-b-next-turn-tab-card-free="true"]').count()) === 4 &&
        !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(nextTurnTabsClass),
      `${viewportName} next-turn browser tabs collapse into a flat icon rail`,
      nextTurnTabsClass,
    );
    await nextTurnHeader.locator('[data-route-b-next-turn-guidance-trigger="true"]').click();
    const nextTurnGuidancePopover = page.locator('[data-route-b-next-turn-guidance-popover="true"]');
    await nextTurnGuidancePopover.waitFor({ state: "visible", timeout: 10000 });
    const nextTurnGuidancePopoverClass = (await nextTurnGuidancePopover.getAttribute("class")) ?? "";
    const nextTurnGuidanceText = await nextTurnGuidancePopover.innerText({ timeout: 10000 });
    push(
      (await nextTurnGuidancePopover.getAttribute("data-route-b-next-turn-guidance-popover-card-free")) ===
        "true" &&
        nextTurnGuidancePopoverClass.includes("rounded-none") &&
        nextTurnGuidancePopoverClass.includes("shadow-none") &&
        !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(nextTurnGuidancePopoverClass),
      `${viewportName} next-turn guidance popover is card-free`,
      nextTurnGuidancePopoverClass,
    );
    push(
      nextTurnGuidanceText.includes("尚未讀取預覽") &&
        nextTurnGuidanceText.includes("只讀取不呼叫外部 AI 的預覽") &&
        nextTurnGuidanceText.includes("角色台詞與自動寫入仍需先完成回覆紀錄證明"),
      `${viewportName} next-turn guidance long copy lives inside popover`,
      nextTurnGuidanceText,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-next-turn-guidance-popover-${viewportName}.png`),
      fullPage: true,
    });
    await nextTurnHeader.locator('[data-route-b-next-turn-guidance-trigger="true"]').click();
    await nextTurnGuidancePopover.waitFor({ state: "hidden", timeout: 10000 });
    const nextTurnRefresh = nextTurnBrowser.getByRole("button", { name: "讀取下一回合預覽" });
    await Promise.all([
      page.waitForResponse((response) => response.url().includes("/next-turn") && !response.url().includes("/provider-candidate"), {
        timeout: 60000,
      }),
      nextTurnRefresh.click(),
    ]);
    const nextTurnPreviewView = nextTurnBrowser.locator('[data-route-b-next-turn-view="preview"]');
    await nextTurnPreviewView.waitFor({ state: "visible", timeout: 10000 });
    const nextTurnPreviewSummaryRails = nextTurnPreviewView.locator('[data-route-b-next-turn-preview-summary-rail="true"]');
    const nextTurnPreviewSummaryRail = nextTurnPreviewSummaryRails.first();
    await nextTurnPreviewSummaryRail.waitFor({ state: "visible", timeout: 10000 });
    const nextTurnPreviewSummaryRailClass = (await nextTurnPreviewSummaryRail.getAttribute("class")) ?? "";
    const nextTurnPreviewSummaryRailText = await nextTurnPreviewSummaryRail.innerText({ timeout: 10000 });
    const nextTurnPreviewProofRail = nextTurnPreviewSummaryRail.locator('[data-route-b-next-turn-preview-proof-rail="true"]');
    push(
      (await nextTurnPreviewSummaryRails.count()) === 1 &&
        (await nextTurnPreviewSummaryRail.getAttribute("data-route-b-next-turn-preview-summary-rail-card-free")) === "true" &&
        (await nextTurnPreviewSummaryRail.getAttribute("data-route-b-next-turn-preview-summary-rail-surface")) === "single-rail" &&
        nextTurnPreviewSummaryRailClass.includes("border-y") &&
        nextTurnPreviewSummaryRailClass.includes("bg-background") &&
        ["狀態", "範圍", "下一位", "對象"].every((label) =>
          nextTurnPreviewSummaryRailText.includes(label),
        ) &&
        !["可產生台詞", "狀態提案", "寫入 CRM 事實", "AI 呼叫嘗試", "回覆紀錄", "私聊內容"].some((label) =>
          nextTurnPreviewSummaryRailText.includes(label),
        ) &&
        (await nextTurnPreviewSummaryRail.locator('[data-route-b-next-turn-preview-visible-summary="true"]').count()) === 1 &&
        (await nextTurnPreviewProofRail.count()) === 1 &&
        (await nextTurnPreviewSummaryRail.locator('[data-slot="badge"], [class*="rounded-full"][class*="border"]').count()) === 0 &&
        !/shadow-|bg-paper|bg-card/.test(nextTurnPreviewSummaryRailClass),
      `${viewportName} next-turn preview metadata collapses into one flat summary rail`,
      nextTurnPreviewSummaryRailClass,
    );
    push(
      (await nextTurnPreviewProofRail.locator('[data-route-b-next-turn-preview-proof-trigger="true"]').count()) === 1 &&
        (await nextTurnPreviewView.locator('[data-route-b-next-turn-preview-proof="true"]').count()) === 0,
      `${viewportName} next-turn preview hides boundary proof until popover opens`,
    );
    await nextTurnPreviewProofRail.locator('[data-route-b-next-turn-preview-proof-trigger="true"]').click();
    const nextTurnPreviewProofPopover = page.locator('[data-route-b-next-turn-preview-proof-popover="true"]');
    await nextTurnPreviewProofPopover.waitFor({ state: "visible", timeout: 10000 });
    const nextTurnPreviewProofPopoverClass = (await nextTurnPreviewProofPopover.getAttribute("class")) ?? "";
    push(
      (await nextTurnPreviewProofPopover.getAttribute("data-route-b-next-turn-preview-proof-popover-card-free")) === "true" &&
        nextTurnPreviewProofPopoverClass.includes("rounded-none") &&
        nextTurnPreviewProofPopoverClass.includes("shadow-none") &&
        !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(nextTurnPreviewProofPopoverClass),
      `${viewportName} next-turn preview boundary proof popover is card-free`,
      nextTurnPreviewProofPopoverClass,
    );
    const nextTurnPreviewProof = nextTurnPreviewProofPopover.locator('[data-route-b-next-turn-preview-proof="true"]');
    const nextTurnPreviewProofText = await nextTurnPreviewProof.innerText({ timeout: 10000 });
    const nextTurnPreviewProofAttrs = await nextTurnPreviewProof.evaluate((node) => ({
      directPrivateDialogReturned: node.getAttribute("data-direct-private-dialog-returned"),
      providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
      usageLogWritten: node.getAttribute("data-ai-usage-log-written"),
      writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
    }));
    const nextTurnPreviewProofPopoverText = await nextTurnPreviewProofPopover.innerText({ timeout: 10000 });
    push(
      ["可產生台詞", "狀態提案", "寫入 CRM 事實", "AI 呼叫嘗試", "回覆紀錄", "私聊內容"].every((label) =>
        nextTurnPreviewProofText.includes(label),
      ) &&
        ["可產生", "不可產生"].includes(metricLineValue(nextTurnPreviewProofText, "可產生台詞")) &&
        metricLineValue(nextTurnPreviewProofText, "寫入 CRM 事實") === "不寫入" &&
        metricLineValue(nextTurnPreviewProofText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(nextTurnPreviewProofText, "回覆紀錄") === "未寫入" &&
        metricLineValue(nextTurnPreviewProofText, "私聊內容") === "未回傳" &&
        nextTurnPreviewProofAttrs.directPrivateDialogReturned === "false" &&
        nextTurnPreviewProofAttrs.providerCallAttempted === "false" &&
        nextTurnPreviewProofAttrs.usageLogWritten === "false" &&
        nextTurnPreviewProofAttrs.writesConfirmedCrmFact === "false" &&
        !rawBooleanTokenPattern.test(nextTurnPreviewProofText) &&
        !/Preview Boundary|Status|Scope/i.test(nextTurnPreviewProofPopoverText),
      `${viewportName} next-turn preview boundary proof popover preserves no-provider fields as advisor copy`,
      nextTurnPreviewProofText,
    );
    push(
      (await nextTurnPreviewProofPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
        !(await hasElementHorizontalOverflow(nextTurnPreviewProofPopover)),
      `${viewportName} next-turn preview boundary proof popover avoids card chrome and overflow`,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-next-turn-preview-proof-popover-${viewportName}.png`),
      fullPage: true,
    });
    await nextTurnPreviewProofRail.locator('[data-route-b-next-turn-preview-proof-trigger="true"]').click();
    await nextTurnPreviewProofPopover.waitFor({ state: "hidden", timeout: 10000 });
    push(
      (await nextTurnPreviewView.locator('[data-route-b-next-turn-preview-status-rail="true"]').count()) === 0,
      `${viewportName} next-turn preview removes separate status rail marker`,
    );
    push(
      !(await hasElementHorizontalOverflow(nextTurnPreviewSummaryRail)),
      `${viewportName} next-turn preview summary rail has no internal horizontal overflow`,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-next-turn-preview-${viewportName}.png`),
      fullPage: true,
    });
    let nextTurnTabCount = 0;
    for (const nextTurnLabel of ["預覽", "來源", "候選", "防護"]) {
      const nextTurnTab = nextTurnBrowser.getByRole("tab", { name: nextTurnLabel });
      if ((await nextTurnTab.count()) === 0) continue;
      nextTurnTabCount += 1;
      await nextTurnTab.click();
      if (nextTurnLabel === "來源") {
        const nextTurnSourceView = nextTurnBrowser.locator('[data-route-b-next-turn-view="sources"]');
        await nextTurnSourceView.waitFor({ state: "visible", timeout: 10000 });
        const emptyGroundingRailCount = await nextTurnSourceView
          .locator('[data-route-b-next-turn-runtime-grounding-empty-card-free="true"]')
          .count();
        const runtimeSourceProofRail = nextTurnSourceView.locator('[data-route-b-next-turn-runtime-source-proof-rail="true"]');
        const runtimeSourceProofRailCount = await runtimeSourceProofRail.count();
        push(
          runtimeSourceProofRailCount === 1 || emptyGroundingRailCount === 1,
          `${viewportName} next-turn source view renders one runtime source proof rail`,
        );
        push(
          emptyGroundingRailCount === 1 ||
            (await nextTurnSourceView.locator('[data-route-b-next-turn-runtime-grounding-card-free="true"]').count()) === 0,
          `${viewportName} next-turn source view hides runtime grounding bands until source proof popover opens`,
        );
        if (runtimeSourceProofRailCount === 1) {
          await runtimeSourceProofRail.waitFor({ state: "visible", timeout: 10000 });
          const runtimeSourceProofRailClass = (await runtimeSourceProofRail.getAttribute("class")) ?? "";
          push(
            (await runtimeSourceProofRail.getAttribute("data-route-b-next-turn-runtime-source-proof-rail-card-free")) === "true" &&
              runtimeSourceProofRailClass.includes("border-y") &&
              (await runtimeSourceProofRail.locator('[data-route-b-next-turn-runtime-source-proof-trigger="true"]').count()) === 1 &&
              !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(runtimeSourceProofRailClass),
            `${viewportName} next-turn runtime source proof rail is card-free`,
            runtimeSourceProofRailClass,
          );
          await runtimeSourceProofRail.locator('[data-route-b-next-turn-runtime-source-proof-trigger="true"]').click();
          const runtimeSourceProofPopover = page.locator('[data-route-b-next-turn-runtime-source-proof-popover="true"]');
          await runtimeSourceProofPopover.waitFor({ state: "visible", timeout: 10000 });
          const runtimeSourceProofPopoverClass = (await runtimeSourceProofPopover.getAttribute("class")) ?? "";
          const runtimeSourceProofPopoverText = await runtimeSourceProofPopover.innerText({ timeout: 10000 });
          push(
            (await runtimeSourceProofPopover.getAttribute("data-route-b-next-turn-runtime-source-proof-popover-card-free")) === "true" &&
              runtimeSourceProofPopoverClass.includes("rounded-none") &&
              runtimeSourceProofPopoverClass.includes("shadow-none") &&
              !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(runtimeSourceProofPopoverClass),
            `${viewportName} next-turn runtime source proof popover is card-free`,
            runtimeSourceProofPopoverClass,
          );
          const runtimeSourceProofRowList = runtimeSourceProofPopover.locator(
            '[data-route-b-next-turn-runtime-source-proof-row-list="true"]',
          );
          const runtimeSourceProofRowListClass = (await runtimeSourceProofRowList.getAttribute("class")) ?? "";
          const runtimeGroundingPanels = runtimeSourceProofPopover.locator(
            '[data-route-b-next-turn-runtime-grounding-card-free="true"]',
          );
          const runtimeGroundingPanelCount = await runtimeGroundingPanels.count();
          push(
            (await runtimeSourceProofRowList.getAttribute("data-route-b-next-turn-runtime-source-proof-row-list-card-free")) === "true" &&
              (await runtimeSourceProofRowList.getAttribute("data-route-b-next-turn-runtime-source-proof-row-list-surface")) === "popover-row-list" &&
              runtimeSourceProofRowListClass.includes("divide-y") &&
              runtimeSourceProofRowListClass.includes("border-y") &&
              runtimeGroundingPanelCount >= 1,
            `${viewportName} next-turn runtime source proof popover uses one flat row list`,
            runtimeSourceProofRowListClass,
          );
          push(
            !rawBooleanTokenPattern.test(runtimeSourceProofPopoverText),
            `${viewportName} next-turn runtime source proof popover uses advisor-facing boundary labels`,
            runtimeSourceProofPopoverText,
          );
          push(
            !/(?:原始|酬載|raw|payload|\bID\b)/i.test(runtimeSourceProofPopoverText) &&
              ["拜訪識別", "人物識別", "AI 內容保留", "草稿關係顯示", "中繼資料顯示"].some((label) =>
                runtimeSourceProofPopoverText.includes(label),
              ),
            `${viewportName} next-turn runtime source proof popover hides debug boundary terms`,
            runtimeSourceProofPopoverText,
          );
          push(
            (await runtimeSourceProofPopover.locator('[data-route-b-next-turn-runtime-row-card-free="true"]').count()) >=
              runtimeGroundingPanelCount,
            `${viewportName} next-turn runtime source proof popover keeps card-free rows`,
          );
          const runtimePanelProofs = await runtimeGroundingPanels.evaluateAll((nodes) =>
            nodes.map((node) => ({
              metricRailCount: node.querySelectorAll('[data-route-b-inline-metrics="true"]').length,
              badgeOrChipCount: node.querySelectorAll('[data-slot="badge"], [class*="rounded-full"][class*="border"]').length,
              rawBooleanText: /\b(?:true|false)\b/.test(node.textContent ?? ""),
              rawBooleanDataAttributeCount: Array.from(node.attributes).filter((attribute) => /^(true|false)$/.test(attribute.value)).length,
            })),
          );
          push(
            runtimePanelProofs.every((proof) => proof.metricRailCount >= 2),
            `${viewportName} next-turn runtime source proof popover exposes inline metric rails`,
            JSON.stringify(runtimePanelProofs),
          );
          push(
            runtimePanelProofs.every((proof) => proof.badgeOrChipCount === 0),
            `${viewportName} next-turn runtime source proof popover avoids badge chip chrome`,
            JSON.stringify(runtimePanelProofs),
          );
          push(
            runtimePanelProofs.every((proof) => !proof.rawBooleanText && proof.rawBooleanDataAttributeCount >= 1),
            `${viewportName} next-turn runtime source proof panels preserve raw booleans only as data markers`,
            JSON.stringify(runtimePanelProofs),
          );
          const runtimePanelClasses = await runtimeGroundingPanels.evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute("class") ?? ""),
          );
          const runtimeRowClasses = await runtimeSourceProofPopover
            .locator('[data-route-b-next-turn-runtime-row-card-free="true"]')
            .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("class") ?? ""));
          push(
            [...runtimePanelClasses, ...runtimeRowClasses].every((className) => !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(className)) &&
              (await runtimeSourceProofPopover.locator('[data-slot="card"]').count()) === 0,
            `${viewportName} next-turn runtime source proof popover avoids mini-card shells`,
            [...runtimePanelClasses, ...runtimeRowClasses].join(" | "),
          );
          push(
            !(await hasElementHorizontalOverflow(runtimeSourceProofPopover)),
            `${viewportName} next-turn runtime source proof popover has no internal horizontal overflow`,
          );
        }
        push(
          !(await hasElementHorizontalOverflow(nextTurnSourceView)),
          `${viewportName} next-turn runtime source view has no internal horizontal overflow`,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-next-turn-sources-runtime-${viewportName}.png`),
          fullPage: true,
        });
        if (runtimeSourceProofRailCount === 1) {
          await runtimeSourceProofRail.locator('[data-route-b-next-turn-runtime-source-proof-trigger="true"]').dispatchEvent("click");
          await page.locator('[data-route-b-next-turn-runtime-source-proof-popover="true"]').waitFor({ state: "hidden", timeout: 10000 });
        }
      }
      if (nextTurnLabel === "候選") {
        const nextTurnProviderView = nextTurnBrowser.locator('[data-route-b-next-turn-provider-view="true"]');
        await nextTurnProviderView.waitFor({ state: "visible", timeout: 10000 });
        const nextTurnProviderCommandRail = nextTurnProviderView.locator(
          '[data-route-b-next-turn-provider-command-rail="true"]',
        );
        const nextTurnProviderCommandRailClass = (await nextTurnProviderCommandRail.getAttribute("class")) ?? "";
        const nextTurnProviderActions = nextTurnProviderView.locator(
          '[data-route-b-next-turn-provider-actions="icon-rail"]',
        );
        const nextTurnProviderActionsClass = (await nextTurnProviderActions.getAttribute("class")) ?? "";
        const nextTurnProviderText = await nextTurnProviderView.innerText({ timeout: 10000 });
        push(
          (await nextTurnProviderView.getAttribute("data-route-b-next-turn-provider-view-card-free")) === "true" &&
            (await nextTurnProviderView.locator('[data-slot="card"]').count()) === 0,
          `${viewportName} next-turn provider view declares card-free surface`,
        );
        push(
          (await nextTurnProviderCommandRail.getAttribute("data-route-b-next-turn-provider-command-rail-card-free")) === "true" &&
            (await nextTurnProviderCommandRail.getAttribute("data-route-b-next-turn-provider-copy")) === "popover-only" &&
            (await nextTurnProviderCommandRail.locator('[data-route-b-next-turn-provider-summary="icon-label"]').count()) === 1 &&
            nextTurnProviderCommandRailClass.includes("border-y") &&
            !/rounded-(lg|xl|2xl)|shadow-/.test(nextTurnProviderCommandRailClass),
          `${viewportName} next-turn provider command rail is flat`,
          nextTurnProviderCommandRailClass,
        );
        push(
            nextTurnProviderActionsClass.includes("border-y") &&
            nextTurnProviderActionsClass.includes("bg-background") &&
            (await nextTurnProviderActions.locator('[data-route-b-next-turn-provider-action]').count()) === 2 &&
            (await nextTurnProviderActions.getByRole("button", { name: "產生角色候選" }).count()) === 1 &&
            (await nextTurnProviderActions.getByRole("button", { name: "確認並寫入角色回合" }).count()) === 1,
          `${viewportName} next-turn provider candidate controls collapse into icon rail`,
          nextTurnProviderActionsClass,
        );
        push(
          (await nextTurnProviderView.getAttribute("data-route-b-next-turn-provider-status")) === "idle" &&
            (await nextTurnProviderView.getAttribute("data-route-b-next-turn-provider-append-ready")) === "false",
          `${viewportName} next-turn provider view exposes idle/append-ready state markers`,
        );
        push(
          (await nextTurnProviderView.locator('[data-route-b-next-turn-provider-candidate-empty="true"], [data-route-b-next-turn-provider-candidate-preview="true"]').count()) ===
            1,
          `${viewportName} next-turn provider candidate state renders as one flow row`,
        );
        push(
          !nextTurnProviderText.includes("產生角色候選") && !nextTurnProviderText.includes("確認並寫入回合"),
          `${viewportName} next-turn provider view removes large text CTAs`,
          nextTurnProviderText,
        );
        push(
          !nextTurnProviderText.includes("完成回覆紀錄證明後才可寫入舞台") &&
            !nextTurnProviderText.includes("寫入本身不呼叫外部 AI"),
          `${viewportName} next-turn provider command rail keeps write boundary copy in popover only`,
          nextTurnProviderText,
        );
        const nextTurnProviderBrowserText = await nextTurnBrowser.innerText({ timeout: 10000 });
        push(
          !/callAttempted=|providerCallAttempted|usageLogWritten/.test(nextTurnProviderBrowserText),
          `${viewportName} next-turn provider tab hides boundary field summary`,
          nextTurnProviderBrowserText,
        );
        push(
          (await nextTurnProviderView.locator('[class*="rounded-lg"][class*="border"], [class*="rounded-xl"], [data-slot="card"]').count()) ===
            0,
          `${viewportName} next-turn provider view avoids card-like shells`,
        );
        await nextTurnProviderView.getByRole("button", { name: "角色候選證明" }).click();
        const nextTurnProviderProof = page.locator('[data-route-b-next-turn-provider-proof-popover="true"]');
        await nextTurnProviderProof.waitFor({ state: "visible", timeout: 10000 });
        const nextTurnProviderProofBody = nextTurnProviderProof.locator('[data-route-b-next-turn-provider-proof="true"]');
        const nextTurnProviderProofText = await nextTurnProviderProofBody.innerText({ timeout: 10000 });
        const nextTurnProviderProofPopoverText = await nextTurnProviderProof.innerText({ timeout: 10000 });
        const nextTurnProviderProofAttrs = await nextTurnProviderProofBody.evaluate((node) => ({
          providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
          requiresAdvisorConfirmation: node.getAttribute("data-requires-advisor-confirmation"),
          storesRawProviderPayload: node.getAttribute("data-stores-raw-provider-payload"),
          usageLogWritten: node.getAttribute("data-ai-usage-log-written"),
          writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
        }));
        const nextTurnProviderProofClass = (await nextTurnProviderProof.getAttribute("class")) ?? "";
        push(
          (await nextTurnProviderProof.getAttribute("data-route-b-next-turn-provider-proof-card-free")) === "true" &&
            nextTurnProviderProofClass.includes("rounded-none") &&
            nextTurnProviderProofClass.includes("shadow-none"),
          `${viewportName} next-turn provider proof popover is card-free`,
          nextTurnProviderProofClass,
        );
        push(
          metricLineValue(nextTurnProviderProofText, "AI 呼叫嘗試") === "未嘗試" &&
            metricLineValue(nextTurnProviderProofText, "回覆紀錄") === "未寫入" &&
            metricLineValue(nextTurnProviderProofText, "需顧問確認") === "需要" &&
            metricLineValue(nextTurnProviderProofText, "AI 內容保留") === "不保留" &&
            metricLineValue(nextTurnProviderProofText, "寫入 CRM 事實") === "不寫入" &&
            metricLineValue(nextTurnProviderProofText, "私聊內容") === "未回傳" &&
            nextTurnProviderProofPopoverText.includes("完成回覆紀錄證明後才可寫入舞台") &&
            nextTurnProviderProofPopoverText.includes("寫入本身不呼叫外部 AI") &&
            nextTurnProviderProofAttrs.providerCallAttempted === "false" &&
            nextTurnProviderProofAttrs.requiresAdvisorConfirmation === "true" &&
            nextTurnProviderProofAttrs.storesRawProviderPayload === "false" &&
            nextTurnProviderProofAttrs.usageLogWritten === "false" &&
            nextTurnProviderProofAttrs.writesConfirmedCrmFact === "false" &&
            !rawBooleanTokenPattern.test(nextTurnProviderProofText),
          `${viewportName} next-turn provider proof popover exposes guarded append boundary as advisor copy`,
          nextTurnProviderProofText,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-next-turn-provider-proof-${viewportName}.png`),
          fullPage: true,
        });
        await nextTurnProviderView.getByRole("button", { name: "角色候選證明" }).click();
        await nextTurnProviderProof.waitFor({ state: "hidden", timeout: 10000 });
        push(providerCandidateRequestCount === 0, `${viewportName} next-turn provider QA does not call provider-candidate endpoint`);
      }
      if (nextTurnLabel === "防護") {
        const nextTurnGuardView = nextTurnBrowser.locator('[data-route-b-next-turn-guard-view="true"]');
        await nextTurnGuardView.waitFor({ state: "visible", timeout: 10000 });
        const nextTurnGuardText = await nextTurnGuardView.innerText({ timeout: 10000 });
        const nextTurnGuardProofRail = nextTurnGuardView.locator('[data-route-b-next-turn-guard-proof-rail="true"]');
        const nextTurnGuardRowList = nextTurnGuardView.locator('[data-route-b-next-turn-guard-row-list="true"]');
        const nextTurnGuardRowListClass = (await nextTurnGuardRowList.getAttribute("class")) ?? "";
        const nextTurnGuardRowCount = await nextTurnGuardView.locator('[data-route-b-next-turn-guard-row]').count();
        const nextTurnGuardEmptyCount = await nextTurnGuardView.getByText("目前沒有防護或理由。").count();
        push(
          (await nextTurnGuardView.getAttribute("data-route-b-next-turn-guard-view-card-free")) === "true" &&
            (await nextTurnGuardView.locator('[data-route-b-next-turn-guard-summary-rail="true"]').count()) === 1 &&
            (await nextTurnGuardView.locator('[data-route-b-next-turn-guard-summary-rail="true"]').getAttribute("data-route-b-next-turn-guard-proof-fields")) === "popover" &&
            (await nextTurnGuardView.locator('[data-route-b-inline-metrics="true"]').count()) === 1 &&
            nextTurnGuardText.includes("防護") &&
            nextTurnGuardText.includes("理由") &&
            !["自動寫入", "AI 呼叫嘗試", "回覆紀錄", "寫入 CRM 事實", "私聊內容"].some((label) =>
              nextTurnGuardText.includes(label),
            ),
          `${viewportName} next-turn guard view uses one summary rail`,
          nextTurnGuardText,
        );
        push(
          (await nextTurnGuardProofRail.count()) === 1 &&
            (await nextTurnGuardProofRail.locator('[data-route-b-next-turn-guard-proof-trigger="true"]').count()) === 1 &&
            (await nextTurnGuardView.locator('[data-route-b-next-turn-guard-proof="true"]').count()) === 0,
          `${viewportName} next-turn guard view hides boundary proof until popover opens`,
        );
        await nextTurnGuardProofRail.locator('[data-route-b-next-turn-guard-proof-trigger="true"]').click();
        const nextTurnGuardProofPopover = page.locator('[data-route-b-next-turn-guard-proof-popover="true"]');
        await nextTurnGuardProofPopover.waitFor({ state: "visible", timeout: 10000 });
        const nextTurnGuardProofPopoverClass = (await nextTurnGuardProofPopover.getAttribute("class")) ?? "";
        push(
          (await nextTurnGuardProofPopover.getAttribute("data-route-b-next-turn-guard-proof-popover-card-free")) === "true" &&
            nextTurnGuardProofPopoverClass.includes("rounded-none") &&
            nextTurnGuardProofPopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(nextTurnGuardProofPopoverClass),
          `${viewportName} next-turn guard proof popover is card-free`,
          nextTurnGuardProofPopoverClass,
        );
        const nextTurnGuardProof = nextTurnGuardProofPopover.locator('[data-route-b-next-turn-guard-proof="true"]');
        const nextTurnGuardProofText = await nextTurnGuardProof.innerText({ timeout: 10000 });
        const nextTurnGuardProofAttrs = await nextTurnGuardProof.evaluate((node) => ({
          autoWriteBlocked: node.getAttribute("data-auto-write-blocked"),
          directPrivateDialogReturned: node.getAttribute("data-direct-private-dialog-returned"),
          providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
          usageLogWritten: node.getAttribute("data-ai-usage-log-written"),
          writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
        }));
        push(
          ["自動寫入", "AI 呼叫嘗試", "回覆紀錄", "寫入 CRM 事實", "私聊內容"].every((label) =>
            nextTurnGuardProofText.includes(label),
          ) &&
            metricLineValue(nextTurnGuardProofText, "自動寫入") === "已阻擋" &&
            metricLineValue(nextTurnGuardProofText, "AI 呼叫嘗試") === "未嘗試" &&
            metricLineValue(nextTurnGuardProofText, "回覆紀錄") === "未寫入" &&
            metricLineValue(nextTurnGuardProofText, "寫入 CRM 事實") === "不寫入" &&
            metricLineValue(nextTurnGuardProofText, "私聊內容") === "未回傳" &&
            nextTurnGuardProofAttrs.autoWriteBlocked === "true" &&
            nextTurnGuardProofAttrs.directPrivateDialogReturned === "false" &&
            nextTurnGuardProofAttrs.providerCallAttempted === "false" &&
            nextTurnGuardProofAttrs.usageLogWritten === "false" &&
            nextTurnGuardProofAttrs.writesConfirmedCrmFact === "false" &&
            !rawBooleanTokenPattern.test(nextTurnGuardProofText),
          `${viewportName} next-turn guard proof popover preserves no-provider fields as advisor copy`,
          nextTurnGuardProofText,
        );
        push(
          (await nextTurnGuardProofPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
            !(await hasElementHorizontalOverflow(nextTurnGuardProofPopover)),
          `${viewportName} next-turn guard proof popover avoids card chrome and overflow`,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-next-turn-guard-proof-popover-${viewportName}.png`),
          fullPage: true,
        });
        await nextTurnGuardProofRail.locator('[data-route-b-next-turn-guard-proof-trigger="true"]').click();
        await nextTurnGuardProofPopover.waitFor({ state: "hidden", timeout: 10000 });
        push(
          (await nextTurnGuardRowList.getAttribute("data-route-b-next-turn-guard-row-list-card-free")) === "true" &&
            (await nextTurnGuardRowList.getAttribute("data-route-b-next-turn-guard-row-list-surface")) === "row-list" &&
            nextTurnGuardRowListClass.includes("border-y") &&
            (nextTurnGuardRowCount > 0 || nextTurnGuardEmptyCount === 1),
          `${viewportName} next-turn guard view renders one card-free row list`,
          nextTurnGuardRowListClass,
        );
        push(
          (await nextTurnGuardView
            .locator('[data-slot="badge"], [class*="rounded-full"][class*="border"], [data-slot="card"], [class*="rounded-lg"][class*="border"], [class*="rounded-xl"]')
            .count()) === 0 &&
            !(await nextTurnGuardView.evaluate((node) => /shadow-|bg-paper|bg-card/.test(node.getAttribute("class") ?? ""))),
          `${viewportName} next-turn guard view avoids badge and card chrome`,
        );
        push(
          !(await hasElementHorizontalOverflow(nextTurnGuardView)),
          `${viewportName} next-turn guard view has no internal horizontal overflow`,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-next-turn-guard-${viewportName}.png`),
          fullPage: true,
        });
      }
      push(!(await hasHorizontalOverflow(page)), `${viewportName} next-turn browser ${nextTurnLabel} view has no horizontal overflow`);
    }
    push(nextTurnTabCount === 4, `${viewportName} next-turn browser exposes four icon tabs`);
    push(!(await hasHorizontalOverflow(page)), `${viewportName} next-turn preview popover has no horizontal overflow`);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "進階" }).click();
    const advancedDrawer = page.locator('[data-theater-advanced-drawer="true"]');
    await advancedDrawer.waitFor({ state: "visible", timeout: 10000 });
    const advancedText = await advancedDrawer.innerText();
    push(
      advancedText.includes("進階面板") &&
        Boolean(await advancedDrawer.locator('[data-route-b-advanced-tabs="true"]').count()),
      `${viewportName} advanced sheet opens icon-tab focused panel`,
    );
    const advancedHeader = advancedDrawer.locator('[data-route-b-advanced-header="compact-rail"]');
    await advancedHeader.waitFor({ state: "visible", timeout: 10000 });
    const advancedHeaderClass = (await advancedHeader.getAttribute("class")) ?? "";
    const advancedHeaderSummary = advancedHeader.locator('[data-route-b-advanced-header-summary="true"]');
    push(
      (await advancedHeader.getAttribute("data-route-b-advanced-header-card-free")) === "true" &&
        advancedHeaderClass.includes("border-b") &&
        advancedHeaderClass.includes("border-hairline") &&
        (await advancedHeader.locator('[data-route-b-advanced-info-trigger="true"]').count()) === 1 &&
        (await advancedHeaderSummary.innerText({ timeout: 10000 })) === "來源・回饋・紅線・脈絡" &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(advancedHeaderClass),
      `${viewportName} advanced sheet header compresses guidance into one card-free rail`,
      advancedHeaderClass,
    );
    await advancedHeader.locator('[data-route-b-advanced-info-trigger="true"]').click();
    const advancedInfoPopover = page.locator('[data-route-b-advanced-info-popover="true"]');
    await advancedInfoPopover.waitFor({ state: "visible", timeout: 10000 });
    const advancedInfoPopoverClass = (await advancedInfoPopover.getAttribute("class")) ?? "";
    const advancedInfoPopoverText = await advancedInfoPopover.innerText({ timeout: 10000 });
    push(
      (await advancedInfoPopover.getAttribute("data-route-b-advanced-info-popover-card-free")) === "true" &&
        advancedInfoPopoverClass.includes("rounded-none") &&
        advancedInfoPopoverClass.includes("shadow-none") &&
        advancedInfoPopoverText.includes("來源證據、五視角回饋、合規紅線與舞台脈絡") &&
        !advancedInfoPopoverText.includes("AI 回覆邊界") &&
        (await advancedInfoPopover.locator('[data-slot="card"]').count()) === 0 &&
        !/rounded-(lg|xl|2xl)|shadow-(?!none)|bg-card/.test(advancedInfoPopoverClass),
      `${viewportName} advanced sheet guidance opens from an info popover`,
      advancedInfoPopoverClass,
    );
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-advanced-info-popover-${viewportName}.png`),
      fullPage: true,
    });
    await advancedHeader.locator('[data-route-b-advanced-info-trigger="true"]').click();
    await advancedInfoPopover.waitFor({ state: "hidden", timeout: 10000 });
    const advancedTabRail = advancedDrawer.locator('[data-route-b-advanced-tab-rail-card-free="true"]');
    await advancedTabRail.waitFor({ state: "visible", timeout: 10000 });
    const advancedTabRailClass = (await advancedTabRail.getAttribute("class")) ?? "";
    push(
      advancedTabRailClass.includes("border-y") &&
        advancedTabRailClass.includes("rounded-none") &&
        (await advancedTabRail.getAttribute("data-route-b-advanced-tab-rail-surface")) === "icon-only" &&
        (await advancedTabRail.locator('[data-route-b-advanced-tab-icon-only="true"]').count()) === 4 &&
        !/rounded-lg|shadow-/.test(advancedTabRailClass),
      `${viewportName} advanced sheet tab rail is card-free`,
      advancedTabRailClass,
    );
    for (const tabLabel of ["來源證據", "質化回饋", "合規紅線", "舞台脈絡"]) {
      await advancedTabRail.getByRole("tab", { name: tabLabel, exact: true }).click();
      push(!(await hasHorizontalOverflow(page)), `${viewportName} advanced ${tabLabel} tab has no horizontal overflow`);
      if (tabLabel === "來源證據") {
        const sourceBrowser = page.locator('[data-route-b-source-browser="true"]');
        await sourceBrowser.waitFor({ state: "visible", timeout: 10000 });
        const sourceBrowserClass = (await sourceBrowser.getAttribute("class")) ?? "";
        const sourceBrowserText = await sourceBrowser.innerText({ timeout: 10000 });
        push(await sourceBrowser.isVisible(), `${viewportName} source evidence tab renders single source browser`);
        push(
          (await sourceBrowser.getAttribute("data-route-b-source-browser-card-free")) === "true" &&
            sourceBrowserClass.includes("border-y") &&
            !/rounded-(lg|xl|2xl)|shadow-/.test(sourceBrowserClass),
          `${viewportName} source browser shell is a card-free band`,
          sourceBrowserClass,
        );
        push(
          sourceBrowserText.includes("來源瀏覽") &&
            !/Source Browser|補問 preview|scope rule/i.test(sourceBrowserText),
          `${viewportName} source browser uses advisor-facing labels`,
          sourceBrowserText,
        );
        const sourceBrowserHeader = sourceBrowser.locator(
          '[data-route-b-source-browser-header="compact-command-rail"]',
        );
        await sourceBrowserHeader.waitFor({ state: "visible", timeout: 10000 });
        const sourceBrowserHeaderClass = (await sourceBrowserHeader.getAttribute("class")) ?? "";
        const sourceBrowserHeaderText = await sourceBrowserHeader.innerText({ timeout: 10000 });
        push(
          (await sourceBrowserHeader.getAttribute("data-route-b-source-browser-header-card-free")) === "true" &&
            (await sourceBrowserHeader.getAttribute("data-route-b-source-browser-header-guidance")) === "popover" &&
            sourceBrowserHeaderClass.includes("border-y") &&
            sourceBrowserHeaderClass.includes("bg-background") &&
            !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(sourceBrowserHeaderClass),
          `${viewportName} source browser header is a compact command rail`,
          sourceBrowserHeaderClass,
        );
        push(
          ["來源瀏覽", "會議訊號", "只讀來源・三類切換・不寫 CRM"].every((label) =>
            sourceBrowserHeaderText.includes(label),
          ) && !/\d+\s*(?:則可用線索|位人物・|條待確認關係)/.test(sourceBrowserHeaderText),
          `${viewportName} source browser header hides long source summaries`,
          sourceBrowserHeaderText,
        );
        const sourceBrowserTabs = sourceBrowser.locator('[data-route-b-source-browser-tabs="icon-rail"]');
        await sourceBrowserTabs.waitFor({ state: "visible", timeout: 10000 });
        const sourceBrowserTabsClass = (await sourceBrowserTabs.getAttribute("class")) ?? "";
        push(
          (await sourceBrowserTabs.getAttribute("data-route-b-source-browser-tabs-card-free")) === "true" &&
            sourceBrowserTabsClass.includes("border-y") &&
            sourceBrowserTabsClass.includes("bg-background") &&
            (await sourceBrowserTabs.locator('[data-route-b-source-browser-tab-card-free="true"]').count()) === 3 &&
            !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(sourceBrowserTabsClass),
          `${viewportName} source browser tabs stay in a flat icon rail`,
          sourceBrowserTabsClass,
        );
        const sourceGuidanceTrigger = sourceBrowser.locator('[data-route-b-source-browser-guidance-trigger="true"]');
        await sourceGuidanceTrigger.click();
        const sourceGuidancePopover = page.locator('[data-route-b-source-browser-guidance-popover="true"]');
        await sourceGuidancePopover.waitFor({ state: "visible", timeout: 10000 });
        const sourceGuidancePopoverClass = (await sourceGuidancePopover.getAttribute("class")) ?? "";
        const sourceGuidancePopoverText = await sourceGuidancePopover.innerText({ timeout: 10000 });
        push(
          (await sourceGuidancePopover.getAttribute("data-route-b-source-browser-guidance-popover-card-free")) ===
            "true" &&
            sourceGuidancePopoverClass.includes("rounded-none") &&
            sourceGuidancePopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(sourceGuidancePopoverClass),
          `${viewportName} source browser guidance popover is card-free`,
          sourceGuidancePopoverClass,
        );
        push(
          sourceGuidancePopoverText.includes("會議訊號") &&
            /\d+\s*則可用線索/.test(sourceGuidancePopoverText) &&
            sourceGuidancePopoverText.includes("不呼叫 AI、不寫入 CRM 確認事實") &&
            (await sourceGuidancePopover.locator('[data-route-b-source-browser-summary="true"]').count()) === 1,
          `${viewportName} source browser selected summary lives in guidance popover`,
          sourceGuidancePopoverText,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-source-guidance-popover-${viewportName}.png`),
          fullPage: true,
        });
        await sourceGuidanceTrigger.click();
        await sourceGuidancePopover.waitFor({ state: "hidden", timeout: 10000 });
        await page.waitForTimeout(150);
        let visibleSourceTabCount = 0;
        const expectedSourceLabels = ["會議訊號", "人物脈絡", "關係線索"];
        const sourceTabProofLabels = {
          會議訊號: "source browser exposes 會議訊號 source tab",
          人物脈絡: "source browser exposes 人物脈絡 source tab",
          關係線索: "source browser exposes 關係線索 source tab",
        };
        for (const sourceLabel of expectedSourceLabels) {
          const sourceTab = sourceBrowser.getByRole("tab", { name: sourceLabel });
          const sourceTabExists = (await sourceTab.count()) > 0;
          push(sourceTabExists, `${viewportName} ${sourceTabProofLabels[sourceLabel]}`);
          if (!sourceTabExists) continue;
          visibleSourceTabCount += 1;
          const sourceTabAlreadySelected = (await sourceTab.getAttribute("aria-selected")) === "true";
          if (!sourceTabAlreadySelected) {
            await sourceTab.click();
          }
          if (sourceLabel === "會議訊號") {
            const meetingSignalSource = sourceBrowser.locator('[data-route-b-meeting-signal-source-grounding="true"]');
            await meetingSignalSource.waitFor({ state: "visible", timeout: 10000 });
            const meetingSourceTypes = meetingSignalSource.locator('[data-route-b-meeting-signal-source-types="true"]');
            const meetingSignalRowList = meetingSignalSource.locator('[data-route-b-meeting-signal-row-list="true"]');
            const meetingSignalRows = meetingSignalRowList.locator('[data-route-b-meeting-signal-row="true"]');
            const meetingSignalRowCount = await meetingSignalRows.count();
            const meetingSourceTypeRailCount = await meetingSourceTypes.count();
            push(
              meetingSourceTypeRailCount <= 1 &&
                (meetingSourceTypeRailCount === 0 ||
                  (await meetingSourceTypes.locator('[data-route-b-meeting-signal-source-type-chip]').count()) >= 1),
              `${viewportName} source browser meeting source types stay in optional inline metric rail`,
            );
            push(meetingSignalRowCount >= 1, `${viewportName} source browser meeting signals render compact row list`);
            push(
              (await meetingSignalRowList.locator('[data-route-b-inline-metrics="true"]').count()) ===
                meetingSignalRowCount,
              `${viewportName} source browser meeting signal rows use inline metric rails`,
            );
            const meetingSignalCardSourceTypeCount = await meetingSignalRowList
              .locator('[data-route-b-meeting-signal-card-source-type]')
              .count();
            push(
              meetingSignalCardSourceTypeCount <= meetingSignalRowCount &&
                (meetingSourceTypeRailCount === 0 || meetingSignalCardSourceTypeCount >= 1),
              `${viewportName} source browser preserves optional card-level source type markers`,
            );
            const meetingSignalSourceText = await meetingSignalSource.innerText({ timeout: 10000 });
            const meetingSignalSummaryRail = meetingSignalSource.locator(
              '[data-route-b-meeting-signal-source-summary-rail="true"]',
            );
            const meetingSignalSummaryRailClass = (await meetingSignalSummaryRail.getAttribute("class")) ?? "";
            push(
              (await meetingSignalSummaryRail.getAttribute("data-route-b-meeting-signal-source-summary-rail-card-free")) ===
                "true" &&
                meetingSignalSummaryRailClass.includes("border-y") &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(meetingSignalSummaryRailClass),
              `${viewportName} source browser meeting signal summary is a flat rail`,
              meetingSignalSummaryRailClass,
            );
            push(
              ["訊號", "待確認", "補問"].every((label) => meetingSignalSourceText.includes(label)) &&
                !meetingSignalSourceText.includes("會議訊號來源") &&
                !/stage card|sourceType|MEETING_QUICK_NOTE_WRITEBACK_BRIDGE|REDACTED_SOURCE_TYPE|UNKNOWN|INFERENCE|FACT/i.test(
                  meetingSignalSourceText,
                ),
              `${viewportName} source browser meeting signal copy avoids duplicated child header and card language`,
              meetingSignalSourceText,
            );
            push(
              (await meetingSignalSource.locator('[data-route-b-meeting-signal-source-boundary-proof-rail="true"]').count()) === 1 &&
                (await meetingSignalSource.locator('[data-route-b-meeting-signal-source-boundary-proof="true"]').count()) === 0 &&
                !["拜訪範圍", "瀏覽器工作階段", "AI 呼叫嘗試", "寫入 CRM 事實"].some((label) =>
                  meetingSignalSourceText.includes(label),
                ),
              `${viewportName} source browser meeting signal hides boundary proof until popover opens`,
            );
            await meetingSignalSource.locator('[data-route-b-meeting-signal-source-boundary-proof-trigger="true"]').click();
            const meetingSignalBoundaryPopover = page.locator('[data-route-b-meeting-signal-source-boundary-proof-popover="true"]');
            await meetingSignalBoundaryPopover.waitFor({ state: "visible", timeout: 10000 });
            const meetingSignalBoundaryPopoverClass = (await meetingSignalBoundaryPopover.getAttribute("class")) ?? "";
            push(
              (await meetingSignalBoundaryPopover.getAttribute("data-route-b-meeting-signal-source-boundary-proof-popover-card-free")) === "true" &&
                meetingSignalBoundaryPopoverClass.includes("rounded-none") &&
                meetingSignalBoundaryPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(meetingSignalBoundaryPopoverClass),
              `${viewportName} source browser meeting signal boundary proof popover is card-free`,
              meetingSignalBoundaryPopoverClass,
            );
            const meetingSignalBoundaryHeader = meetingSignalBoundaryPopover.locator(
              '[data-route-b-meeting-signal-source-boundary-header="proof-rail"]',
            );
            const meetingSignalBoundaryHeaderClass = (await meetingSignalBoundaryHeader.getAttribute("class")) ?? "";
            const meetingSignalBoundaryHeaderText = await meetingSignalBoundaryHeader.innerText({ timeout: 10000 });
            push(
              (await meetingSignalBoundaryHeader.getAttribute("data-route-b-meeting-signal-source-boundary-header-card-free")) ===
                "true" &&
                meetingSignalBoundaryHeaderClass.includes("border-y") &&
                meetingSignalBoundaryHeaderClass.includes("bg-background") &&
                ["會議訊號來源證明", "限本次拜訪", "不呼叫 AI", "不寫 CRM"].every((label) =>
                  meetingSignalBoundaryHeaderText.includes(label),
                ) &&
                !["來源邊界", "會議訊號邊界"].some((label) => meetingSignalBoundaryHeaderText.includes(label)) &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(meetingSignalBoundaryHeaderClass),
              `${viewportName} source browser meeting signal boundary header is a flat proof rail`,
              meetingSignalBoundaryHeaderText,
            );
            const meetingSignalBoundaryProof = meetingSignalBoundaryPopover.locator(
              '[data-route-b-meeting-signal-source-boundary-proof="true"]',
            );
            const meetingSignalBoundaryText = await meetingSignalBoundaryProof.innerText({ timeout: 10000 });
            const meetingSignalBoundaryAttrs = await meetingSignalBoundaryProof.evaluate((node) => ({
              ownerScopedVisitPlanRequired: node.getAttribute("data-owner-scoped-visit-plan-required"),
              browserSuppliedSessionId: node.getAttribute("data-browser-supplied-session-id"),
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              ["拜訪範圍", "瀏覽器工作階段", "AI 呼叫嘗試", "寫入 CRM 事實"].every((label) =>
                meetingSignalBoundaryText.includes(label),
              ) &&
                metricLineValue(meetingSignalBoundaryText, "拜訪範圍") === "限本次拜訪" &&
                metricLineValue(meetingSignalBoundaryText, "瀏覽器工作階段") === "不採用瀏覽器識別碼" &&
                metricLineValue(meetingSignalBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(meetingSignalBoundaryText, "寫入 CRM 事實") === "不寫入" &&
                !rawBooleanTokenPattern.test(meetingSignalBoundaryText) &&
                meetingSignalBoundaryAttrs.ownerScopedVisitPlanRequired === "true" &&
                meetingSignalBoundaryAttrs.browserSuppliedSessionId === "false" &&
                meetingSignalBoundaryAttrs.providerCallAttempted === "false" &&
                meetingSignalBoundaryAttrs.writesConfirmedCrmFact === "false",
              `${viewportName} source browser meeting signal boundary proof uses advisor copy and raw data attributes`,
              meetingSignalBoundaryText,
            );
            push(
              (await meetingSignalBoundaryPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(meetingSignalBoundaryPopover)),
              `${viewportName} source browser meeting signal boundary proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-source-meeting-boundary-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await meetingSignalSource.locator('[data-route-b-meeting-signal-source-boundary-proof-trigger="true"]').click();
            await meetingSignalBoundaryPopover.waitFor({ state: "hidden", timeout: 10000 });
            push(
              (await meetingSignalSource.locator('[class*="rounded-full"][class*="border"]').count()) === 0,
              `${viewportName} source browser meeting signal view avoids pill clusters`,
            );
            push(
              (await meetingSignalSource.locator('[class*="rounded-md"][class*="border"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
                0,
              `${viewportName} source browser meeting signal view avoids mini-card shells`,
            );
            push(
              (meetingSourceTypeRailCount === 0 || !(await hasElementHorizontalOverflow(meetingSourceTypes))) &&
                !(await hasElementHorizontalOverflow(meetingSignalRowList)),
              `${viewportName} source browser meeting signal rows have no internal horizontal overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-source-signal-rows-${viewportName}.png`),
              fullPage: true,
            });
          }
          if (sourceLabel === "人物脈絡") {
            const familyProfileSource = sourceBrowser.locator('[data-route-b-family-profile-source-grounding="true"]');
            await familyProfileSource.waitFor({ state: "visible", timeout: 10000 });
            const familyProfileRowList = familyProfileSource.locator('[data-route-b-family-profile-row-list="true"]');
            const familyProfileRows = familyProfileRowList.locator('[data-route-b-family-profile-row="true"]');
            const familyProfileRowCount = await familyProfileRows.count();
            push(familyProfileRowCount >= 1, `${viewportName} source browser family profile renders compact row list`);
            push(
              (await familyProfileRowList.locator('[data-route-b-inline-metrics="true"]').count()) ===
                familyProfileRowCount,
              `${viewportName} source browser family profile rows use inline metric rails`,
            );
            push(
              (await familyProfileSource.locator('[data-route-b-inline-metrics="true"]').count()) >=
                familyProfileRowCount + 1,
              `${viewportName} source browser family profile summary uses one inline metric rail`,
            );
            const familyProfileSourceText = await familyProfileSource.innerText({ timeout: 10000 });
            const familyProfileSummaryRail = familyProfileSource.locator(
              '[data-route-b-family-profile-source-summary-rail="true"]',
            );
            const familyProfileSummaryRailClass = (await familyProfileSummaryRail.getAttribute("class")) ?? "";
            push(
              (await familyProfileSummaryRail.getAttribute("data-route-b-family-profile-source-summary-rail-card-free")) ===
                "true" &&
                familyProfileSummaryRailClass.includes("border-y") &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(familyProfileSummaryRailClass),
              `${viewportName} source browser family profile summary count is a flat rail`,
              familyProfileSummaryRailClass,
            );
            push(
              ["確認狀態", "來源摘要"].every((label) =>
                familyProfileSourceText.includes(label),
              ),
              `${viewportName} source browser family profile keeps summary labels`,
            );
            push(
              ["人物", "線索", "待確認"].every((label) => familyProfileSourceText.includes(label)) &&
                !familyProfileSourceText.includes("人物脈絡來源") &&
                !/profile|Fact status|Source refs|safe counts|factStatus|source count/i.test(familyProfileSourceText),
              `${viewportName} source browser family profile uses advisor-facing copy without duplicated child header`,
              familyProfileSourceText,
            );
            push(
              (await familyProfileSource.locator('[data-route-b-family-profile-source-boundary-proof-rail="true"]').count()) === 1 &&
                (await familyProfileSource.locator('[data-route-b-family-profile-source-boundary-proof="true"]').count()) === 0 &&
                !["關係圖範圍", "瀏覽器工作階段", "瀏覽器人物識別", "AI 呼叫嘗試", "中繼資料顯示", "來源參照", "資料庫寫入", "關係圖寫入", "拜訪規劃寫入", "寫入 CRM 事實"].some(
                  (label) => familyProfileSourceText.includes(label),
                ),
              `${viewportName} source browser family profile hides boundary proof until popover opens`,
            );
            await familyProfileSource.locator('[data-route-b-family-profile-source-boundary-proof-trigger="true"]').click();
            const familyProfileBoundaryPopover = page.locator('[data-route-b-family-profile-source-boundary-proof-popover="true"]');
            await familyProfileBoundaryPopover.waitFor({ state: "visible", timeout: 10000 });
            const familyProfileBoundaryPopoverClass = (await familyProfileBoundaryPopover.getAttribute("class")) ?? "";
            push(
              (await familyProfileBoundaryPopover.getAttribute("data-route-b-family-profile-source-boundary-proof-popover-card-free")) === "true" &&
                familyProfileBoundaryPopoverClass.includes("rounded-none") &&
                familyProfileBoundaryPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(familyProfileBoundaryPopoverClass),
              `${viewportName} source browser family profile boundary proof popover is card-free`,
              familyProfileBoundaryPopoverClass,
            );
            const familyProfileBoundaryHeader = familyProfileBoundaryPopover.locator(
              '[data-route-b-family-profile-source-boundary-header="proof-rail"]',
            );
            const familyProfileBoundaryHeaderClass = (await familyProfileBoundaryHeader.getAttribute("class")) ?? "";
            const familyProfileBoundaryHeaderText = await familyProfileBoundaryHeader.innerText({ timeout: 10000 });
            push(
              (await familyProfileBoundaryHeader.getAttribute("data-route-b-family-profile-source-boundary-header-card-free")) ===
                "true" &&
                familyProfileBoundaryHeaderClass.includes("border-y") &&
                familyProfileBoundaryHeaderClass.includes("bg-background") &&
                ["人物脈絡來源證明", "限本組織關係圖", "不顯示來源參照", "不寫 CRM"].every((label) =>
                  familyProfileBoundaryHeaderText.includes(label),
                ) &&
                !["來源邊界", "人物脈絡邊界"].some((label) => familyProfileBoundaryHeaderText.includes(label)) &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(familyProfileBoundaryHeaderClass),
              `${viewportName} source browser family profile boundary header is a flat proof rail`,
              familyProfileBoundaryHeaderText,
            );
            const familyProfileBoundaryProof = familyProfileBoundaryPopover.locator(
              '[data-route-b-family-profile-source-boundary-proof="true"]',
            );
            const familyProfileBoundaryText = await familyProfileBoundaryProof.innerText({ timeout: 10000 });
            const familyProfileBoundaryAttrs = await familyProfileBoundaryProof.evaluate((node) => ({
              ownerScopedRelationshipGraphRequired: node.getAttribute("data-owner-scoped-relationship-graph-required"),
              browserSuppliedSessionId: node.getAttribute("data-browser-supplied-session-id"),
              browserSuppliedPersonId: node.getAttribute("data-browser-supplied-person-id"),
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              rawMetadataIncluded: node.getAttribute("data-raw-metadata-included"),
              sourceReferenceIdsIncluded: node.getAttribute("data-source-reference-ids-included"),
              databaseWriteAttempted: node.getAttribute("data-database-write-attempted"),
              writesRelationshipGraph: node.getAttribute("data-writes-relationship-graph"),
              writesVisitPlan: node.getAttribute("data-writes-visit-plan"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              ["關係圖範圍", "瀏覽器工作階段", "瀏覽器人物識別", "AI 呼叫嘗試", "中繼資料顯示", "來源參照", "資料庫寫入", "關係圖寫入", "拜訪規劃寫入", "寫入 CRM 事實"].every(
                (label) => familyProfileBoundaryText.includes(label),
              ) &&
                metricLineValue(familyProfileBoundaryText, "關係圖範圍") === "限本組織關係圖" &&
                metricLineValue(familyProfileBoundaryText, "瀏覽器工作階段") === "不採用瀏覽器識別碼" &&
                metricLineValue(familyProfileBoundaryText, "瀏覽器人物識別") === "不採用瀏覽器識別碼" &&
                metricLineValue(familyProfileBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(familyProfileBoundaryText, "中繼資料顯示") === "不顯示" &&
                metricLineValue(familyProfileBoundaryText, "來源參照") === "未帶入" &&
                metricLineValue(familyProfileBoundaryText, "資料庫寫入") === "未嘗試" &&
                metricLineValue(familyProfileBoundaryText, "關係圖寫入") === "不寫入" &&
                metricLineValue(familyProfileBoundaryText, "拜訪規劃寫入") === "不寫入" &&
                metricLineValue(familyProfileBoundaryText, "寫入 CRM 事實") === "不寫入" &&
                !rawBooleanTokenPattern.test(familyProfileBoundaryText) &&
                familyProfileBoundaryAttrs.ownerScopedRelationshipGraphRequired === "true" &&
                familyProfileBoundaryAttrs.browserSuppliedSessionId === "false" &&
                familyProfileBoundaryAttrs.browserSuppliedPersonId === "false" &&
                familyProfileBoundaryAttrs.providerCallAttempted === "false" &&
                familyProfileBoundaryAttrs.rawMetadataIncluded === "false" &&
                familyProfileBoundaryAttrs.sourceReferenceIdsIncluded === "false" &&
                familyProfileBoundaryAttrs.databaseWriteAttempted === "false" &&
                familyProfileBoundaryAttrs.writesRelationshipGraph === "false" &&
                familyProfileBoundaryAttrs.writesVisitPlan === "false" &&
                familyProfileBoundaryAttrs.writesConfirmedCrmFact === "false",
              `${viewportName} source browser family profile boundary proof uses advisor copy and raw data attributes`,
              familyProfileBoundaryText,
            );
            push(
              (await familyProfileBoundaryPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(familyProfileBoundaryPopover)),
              `${viewportName} source browser family profile boundary proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-source-family-boundary-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await familyProfileSource.locator('[data-route-b-family-profile-source-boundary-proof-trigger="true"]').click();
            await familyProfileBoundaryPopover.waitFor({ state: "hidden", timeout: 10000 });
            push(
              hasNoRawSourceIdentifiers(familyProfileSourceText),
              `${viewportName} source browser family profile hides raw source identifiers`,
            );
            push(
              (await familyProfileSource.locator('[class*="rounded-full"][class*="border"]').count()) === 0,
              `${viewportName} source browser family profile view avoids pill clusters`,
            );
            push(
              (await familyProfileSource.locator('[class*="rounded-md"][class*="border"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
                0,
              `${viewportName} source browser family profile view avoids mini-card shells`,
            );
            push(
              !(await hasElementHorizontalOverflow(familyProfileRowList)),
              `${viewportName} source browser family profile rows have no internal horizontal overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-source-family-rows-${viewportName}.png`),
              fullPage: true,
            });
          }
          if (sourceLabel === "關係線索") {
            const edgeShadowSource = sourceBrowser.locator('[data-route-b-edge-shadow-source-grounding="true"]');
            await edgeShadowSource.waitFor({ state: "visible", timeout: 10000 });
            const edgeShadowRowList = edgeShadowSource.locator('[data-route-b-edge-shadow-row-list="true"]');
            const edgeShadowRows = edgeShadowRowList.locator('[data-route-b-edge-shadow-row="true"]');
            const edgeShadowRails = edgeShadowSource.locator('[data-route-b-inline-metrics="true"]');
            const edgeShadowText = await edgeShadowSource.innerText({ timeout: 10000 });
            const edgeShadowRowCount = await edgeShadowRows.count();
            const edgeShadowSummaryRail = edgeShadowSource.locator(
              '[data-route-b-edge-shadow-source-summary-rail="boundary-only"]',
            );
            const edgeShadowSummaryRailClass = (await edgeShadowSummaryRail.getAttribute("class")) ?? "";
            push(
              (await edgeShadowSummaryRail.getAttribute("data-route-b-edge-shadow-source-summary-rail-card-free")) ===
                "true" &&
                edgeShadowSummaryRailClass.includes("border-y") &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(edgeShadowSummaryRailClass),
              `${viewportName} source browser edge shadow boundary prompt is a flat rail`,
              edgeShadowSummaryRailClass,
            );
            push(edgeShadowRowCount >= 2, `${viewportName} source browser edge shadow renders compact row list`);
            push(
              (await edgeShadowRowList.locator('[data-route-b-inline-metrics="true"]').count()) ===
                edgeShadowRowCount,
              `${viewportName} source browser edge shadow rows use inline metric rails`,
            );
            push(
              (await edgeShadowRails.count()) === edgeShadowRowCount,
              `${viewportName} source browser edge shadow rows use only visible summary rails`,
            );
            push(
              ["關係類型", "確認狀態", "提醒"].every((label) =>
                edgeShadowText.includes(label),
              ),
              `${viewportName} source browser edge shadow keeps summary labels`,
            );
            push(
              !edgeShadowText.includes("關係線索來源") &&
                edgeShadowText.includes("只讀關係候選") &&
                !/edge shadow|unsupported|sourceMembers|candidateEdges|Edge types|Fact status|Warnings|schema/i.test(
                edgeShadowText,
              ),
              `${viewportName} source browser edge shadow uses advisor-facing copy without duplicated child header`,
              edgeShadowText,
            );
            push(
              (await edgeShadowSource.locator('[data-route-b-edge-shadow-source-boundary-proof-rail="true"]').count()) === 1 &&
                (await edgeShadowSource.locator('[data-route-b-edge-shadow-source-boundary-proof="true"]').count()) === 0 &&
                !["關係圖範圍", "瀏覽器工作階段", "AI 呼叫嘗試", "資料庫寫入", "草稿關係回傳", "正式格式核可", "關係圖寫入", "拜訪規劃寫入", "寫入 CRM 事實"].some(
                  (label) => edgeShadowText.includes(label),
                ),
              `${viewportName} source browser edge shadow hides boundary proof until popover opens`,
            );
            await edgeShadowSource.locator('[data-route-b-edge-shadow-source-boundary-proof-trigger="true"]').click();
            const edgeShadowBoundaryPopover = page.locator('[data-route-b-edge-shadow-source-boundary-proof-popover="true"]');
            await edgeShadowBoundaryPopover.waitFor({ state: "visible", timeout: 10000 });
            const edgeShadowBoundaryPopoverClass = (await edgeShadowBoundaryPopover.getAttribute("class")) ?? "";
            push(
              (await edgeShadowBoundaryPopover.getAttribute("data-route-b-edge-shadow-source-boundary-proof-popover-card-free")) === "true" &&
                edgeShadowBoundaryPopoverClass.includes("rounded-none") &&
                edgeShadowBoundaryPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(edgeShadowBoundaryPopoverClass),
              `${viewportName} source browser edge shadow boundary proof popover is card-free`,
              edgeShadowBoundaryPopoverClass,
            );
            const edgeShadowBoundaryHeader = edgeShadowBoundaryPopover.locator(
              '[data-route-b-edge-shadow-source-boundary-header="proof-rail"]',
            );
            const edgeShadowBoundaryHeaderClass = (await edgeShadowBoundaryHeader.getAttribute("class")) ?? "";
            const edgeShadowBoundaryHeaderText = await edgeShadowBoundaryHeader.innerText({ timeout: 10000 });
            push(
              (await edgeShadowBoundaryHeader.getAttribute("data-route-b-edge-shadow-source-boundary-header-card-free")) ===
                "true" &&
                edgeShadowBoundaryHeaderClass.includes("border-y") &&
                edgeShadowBoundaryHeaderClass.includes("bg-background") &&
                ["關係候選來源證明", "只讀候選", "不回傳草稿", "不寫 CRM"].every((label) =>
                  edgeShadowBoundaryHeaderText.includes(label),
                ) &&
                !["來源邊界", "關係邊界"].some((label) => edgeShadowBoundaryHeaderText.includes(label)) &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(edgeShadowBoundaryHeaderClass),
              `${viewportName} source browser edge shadow boundary header is a flat proof rail`,
              edgeShadowBoundaryHeaderText,
            );
            const edgeShadowBoundaryProof = edgeShadowBoundaryPopover.locator(
              '[data-route-b-edge-shadow-source-boundary-proof="true"]',
            );
            const edgeShadowBoundaryText = await edgeShadowBoundaryProof.innerText({ timeout: 10000 });
            const edgeShadowBoundaryAttrs = await edgeShadowBoundaryProof.evaluate((node) => ({
              ownerScopedRelationshipGraphRequired: node.getAttribute("data-owner-scoped-relationship-graph-required"),
              browserSuppliedSessionId: node.getAttribute("data-browser-supplied-session-id"),
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              databaseWriteAttempted: node.getAttribute("data-database-write-attempted"),
              clientFacingDraftEdgesReturned: node.getAttribute("data-client-facing-draft-edges-returned"),
              formalSchemaApproved: node.getAttribute("data-formal-schema-approved"),
              writesRelationshipGraph: node.getAttribute("data-writes-relationship-graph"),
              writesVisitPlan: node.getAttribute("data-writes-visit-plan"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              ["關係圖範圍", "瀏覽器工作階段", "AI 呼叫嘗試", "資料庫寫入", "草稿關係回傳", "正式格式核可", "關係圖寫入", "拜訪規劃寫入", "寫入 CRM 事實"].every(
                (label) => edgeShadowBoundaryText.includes(label),
              ) &&
                metricLineValue(edgeShadowBoundaryText, "關係圖範圍") === "限本組織關係圖" &&
                metricLineValue(edgeShadowBoundaryText, "瀏覽器工作階段") === "不採用瀏覽器識別碼" &&
                metricLineValue(edgeShadowBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(edgeShadowBoundaryText, "資料庫寫入") === "未嘗試" &&
                metricLineValue(edgeShadowBoundaryText, "草稿關係回傳") === "不回傳" &&
                metricLineValue(edgeShadowBoundaryText, "正式格式核可") === "未核可" &&
                metricLineValue(edgeShadowBoundaryText, "關係圖寫入") === "不寫入" &&
                metricLineValue(edgeShadowBoundaryText, "拜訪規劃寫入") === "不寫入" &&
                metricLineValue(edgeShadowBoundaryText, "寫入 CRM 事實") === "不寫入" &&
                !rawBooleanTokenPattern.test(edgeShadowBoundaryText) &&
                edgeShadowBoundaryAttrs.ownerScopedRelationshipGraphRequired === "true" &&
                edgeShadowBoundaryAttrs.browserSuppliedSessionId === "false" &&
                edgeShadowBoundaryAttrs.providerCallAttempted === "false" &&
                edgeShadowBoundaryAttrs.databaseWriteAttempted === "false" &&
                edgeShadowBoundaryAttrs.clientFacingDraftEdgesReturned === "false" &&
                edgeShadowBoundaryAttrs.formalSchemaApproved === "false" &&
                edgeShadowBoundaryAttrs.writesRelationshipGraph === "false" &&
                edgeShadowBoundaryAttrs.writesVisitPlan === "false" &&
                edgeShadowBoundaryAttrs.writesConfirmedCrmFact === "false",
              `${viewportName} source browser edge shadow boundary proof uses advisor copy and raw data attributes`,
              edgeShadowBoundaryText,
            );
            push(
              (await edgeShadowBoundaryPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(edgeShadowBoundaryPopover)),
              `${viewportName} source browser edge shadow boundary proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-source-edge-boundary-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await edgeShadowSource.locator('[data-route-b-edge-shadow-source-boundary-proof-trigger="true"]').click();
            await edgeShadowBoundaryPopover.waitFor({ state: "hidden", timeout: 10000 });
            push(
              hasNoRawSourceIdentifiers(edgeShadowText),
              `${viewportName} source browser edge shadow hides raw source identifiers`,
            );
            push(
              (await edgeShadowSource.locator('[class*="rounded-full"][class*="border"]').count()) === 0,
              `${viewportName} source browser edge shadow view avoids pill clusters`,
            );
            push(
              (await edgeShadowSource.locator('[class*="rounded-md"][class*="border"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
                0,
              `${viewportName} source browser edge shadow view avoids mini-card shells`,
            );
            push(
              !(await hasElementHorizontalOverflow(edgeShadowRowList)) &&
                !(await hasElementHorizontalOverflow(edgeShadowSource)),
              `${viewportName} source browser edge shadow rows have no internal horizontal overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-source-edge-rails-${viewportName}.png`),
              fullPage: true,
            });
          }
          push(!(await hasHorizontalOverflow(page)), `${viewportName} source browser ${sourceLabel} view has no horizontal overflow`);
        }
        push(
          visibleSourceTabCount === expectedSourceLabels.length,
          `${viewportName} source browser exposes all source tabs`,
        );
      }
      if (tabLabel === "質化回饋") {
        const reviewBrowser = page.locator('[data-route-b-review-browser="true"]');
        await reviewBrowser.waitFor({ state: "visible", timeout: 10000 });
        const reviewBrowserClass = (await reviewBrowser.getAttribute("class")) ?? "";
        const reviewBrowserText = await reviewBrowser.innerText({ timeout: 10000 });
        push(await reviewBrowser.isVisible(), `${viewportName} review tab renders single review browser`);
        push(
          reviewBrowserText.includes("回顧工作台") &&
            reviewBrowserText.includes("演練回顧") &&
            !/Review Browser|Session Review/i.test(reviewBrowserText),
          `${viewportName} review browser uses advisor-facing labels`,
          reviewBrowserText,
        );
        push(
          (await reviewBrowser.getAttribute("data-route-b-review-browser-card-free")) === "true" &&
            reviewBrowserClass.includes("border-y") &&
            !/rounded-(lg|xl|2xl)|shadow-/.test(reviewBrowserClass),
          `${viewportName} review browser shell is a card-free band`,
          reviewBrowserClass,
        );
        const reviewTabs = reviewBrowser.locator('[data-route-b-review-tabs="true"]');
        const reviewTabsClass = (await reviewTabs.getAttribute("class")) ?? "";
        push(
          (await reviewTabs.getAttribute("data-route-b-review-tabs-card-free")) === "true" &&
            (await reviewTabs.getAttribute("data-route-b-review-tabs-surface")) === "icon-rail" &&
            reviewTabsClass.includes("border-y") &&
            reviewTabsClass.includes("bg-background") &&
            (await reviewTabs.locator('[data-route-b-review-tab-card-free="true"]').count()) === 2 &&
            (await reviewTabs.locator('[data-route-b-review-tab-active="true"]').count()) === 1 &&
            !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(reviewTabsClass),
          `${viewportName} review browser top tabs collapse into a flat icon rail`,
          reviewTabsClass,
        );
        await page.locator('[data-route-b-review-tab="feedback"]').click({ timeout: 10000 });
        const feedbackInnerBrowser = reviewBrowser.locator('[data-route-b-feedback-inner-browser="true"]');
        await feedbackInnerBrowser.waitFor({ state: "visible", timeout: 10000 });
        push(await feedbackInnerBrowser.isVisible(), `${viewportName} review tab renders focused feedback browser`);
        const feedbackHeader = feedbackInnerBrowser.locator('[data-route-b-feedback-header="compact-command-rail"]');
        await feedbackHeader.waitFor({ state: "visible", timeout: 10000 });
        const feedbackHeaderClass = (await feedbackHeader.getAttribute("class")) ?? "";
        const feedbackHeaderText = await feedbackHeader.innerText({ timeout: 10000 });
        push(
          (await feedbackHeader.getAttribute("data-route-b-feedback-header-card-free")) === "true" &&
            (await feedbackHeader.getAttribute("data-route-b-feedback-header-guidance")) === "popover" &&
            feedbackHeaderClass.includes("border-y") &&
            feedbackHeaderClass.includes("bg-background") &&
            (await feedbackHeader.locator('[data-route-b-feedback-guidance-trigger="true"]').count()) === 1 &&
            (await feedbackHeader.locator('[data-route-b-feedback-toolbar="icon-rail"]').count()) === 1 &&
            !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(feedbackHeaderClass),
          `${viewportName} feedback review header compresses guidance and actions into one command rail`,
          feedbackHeaderClass,
        );
        push(
          feedbackHeaderText.includes("演練回顧") &&
            feedbackHeaderText.includes("五視角回顧") &&
            feedbackHeaderText.includes("質化・無排名・不寫 CRM") &&
            !feedbackHeaderText.includes("保存於劇場狀態"),
          `${viewportName} feedback review header keeps only a short summary before popover`,
          feedbackHeaderText,
        );
        await feedbackHeader.locator('[data-route-b-feedback-guidance-trigger="true"]').click();
        const feedbackGuidancePopover = page.locator('[data-route-b-feedback-guidance-popover="true"]');
        await feedbackGuidancePopover.waitFor({ state: "visible", timeout: 10000 });
        const feedbackGuidancePopoverClass = (await feedbackGuidancePopover.getAttribute("class")) ?? "";
        const feedbackGuidanceText = await feedbackGuidancePopover.innerText({ timeout: 10000 });
        push(
          (await feedbackGuidancePopover.getAttribute("data-route-b-feedback-guidance-popover-card-free")) ===
            "true" &&
            feedbackGuidancePopoverClass.includes("rounded-none") &&
            feedbackGuidancePopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(feedbackGuidancePopoverClass),
          `${viewportName} feedback guidance popover is card-free`,
          feedbackGuidancePopoverClass,
        );
        push(
          feedbackGuidanceText.includes("質化回顧、無總分排名") &&
            feedbackGuidanceText.includes("不寫 CRM 確認事實"),
          `${viewportName} feedback guidance long copy lives inside popover`,
          feedbackGuidanceText,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-feedback-guidance-popover-${viewportName}.png`),
          fullPage: true,
        });
        await feedbackHeader.locator('[data-route-b-feedback-guidance-trigger="true"]').click();
        await feedbackGuidancePopover.waitFor({ state: "hidden", timeout: 10000 });
        const feedbackToolbar = feedbackInnerBrowser.locator('[data-route-b-feedback-toolbar="icon-rail"]');
        const feedbackToolbarClass = (await feedbackToolbar.getAttribute("class")) ?? "";
        push(
          (await feedbackToolbar.getAttribute("data-route-b-feedback-toolbar-card-free")) === "true" &&
            feedbackToolbarClass.includes("border-y") &&
            feedbackToolbarClass.includes("bg-background") &&
            (await feedbackToolbar.locator('[data-route-b-feedback-toolbar-action="read"]').count()) === 1 &&
            (await feedbackToolbar.locator('[data-route-b-feedback-toolbar-action="generate"]').count()) === 1 &&
            !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(feedbackToolbarClass),
          `${viewportName} feedback review actions collapse into a flat icon rail`,
          feedbackToolbarClass,
        );
        push(
          (await feedbackToolbar.getByRole("button", { name: "讀取已保存的五視角回顧" }).count()) === 1 &&
            (await feedbackToolbar.getByRole("button", { name: "生成並保存五視角回顧" }).count()) === 1,
          `${viewportName} feedback review action rail preserves aria-labelled actions`,
        );
        push(
          await feedbackToolbar.locator("button").evaluateAll((nodes) =>
            nodes.every((node) => {
              const className = node.getAttribute("class") ?? "";
              return (
                className.includes("h-9") &&
                className.includes("w-9") &&
                !/(^|\s)w-full(\s|$)|(^|\s)h-10(\s|$)|rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(className)
              );
            }),
          ),
          `${viewportName} feedback review actions are fixed-size icon buttons`,
        );
        await Promise.all([
          page.waitForResponse((response) => response.url().includes("/feedback-review") && response.status() === 200, {
            timeout: 30000,
          }),
          feedbackToolbar.getByRole("button", { name: "讀取已保存的五視角回顧" }).click(),
        ]);
        push(
          true,
          `${viewportName} feedback review read action loads seeded deterministic review without generate click`,
        );
        await feedbackInnerBrowser.locator("[data-route-b-feedback-view]").first().waitFor({ state: "visible", timeout: 30000 });
        const feedbackInnerTabs = feedbackInnerBrowser.locator('[data-route-b-feedback-inner-tabs="true"]');
        const feedbackInnerTabsClass = (await feedbackInnerTabs.getAttribute("class")) ?? "";
        push(
          (await feedbackInnerTabs.getAttribute("data-route-b-feedback-inner-tabs-card-free")) === "true" &&
            (await feedbackInnerTabs.getAttribute("data-route-b-feedback-inner-tabs-surface")) === "icon-rail" &&
            feedbackInnerTabsClass.includes("border-y") &&
            feedbackInnerTabsClass.includes("bg-background") &&
            (await feedbackInnerTabs.locator('[data-route-b-feedback-inner-tab-card-free="true"]').count()) === 3 &&
            !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(feedbackInnerTabsClass),
          `${viewportName} feedback inner tabs collapse into a flat icon rail`,
          feedbackInnerTabsClass,
        );
        for (const [reviewLabel, reviewState] of [
          ["回顧總覽", "overview"],
          ["五視角", "perspectives"],
          ["紅線", "redLines"],
        ]) {
          const feedbackInnerTab = feedbackInnerTabs.locator(`[data-route-b-feedback-inner-tab="${reviewState}"]`);
          await feedbackInnerTab.waitFor({ state: "visible", timeout: 10000 });
          await feedbackInnerTab.click({ timeout: 10000 });
          await feedbackInnerBrowser
            .locator(`[data-route-b-feedback-view="${reviewState}"]`)
            .waitFor({ state: "visible", timeout: 30000 });
          push(
            (await feedbackInnerBrowser.getAttribute("data-route-b-feedback-inner-browser-active")) === reviewState,
            `${viewportName} feedback inner browser active marker switches to ${reviewState}`,
          );
          const feedbackInnerSummary = feedbackInnerBrowser.locator('[data-route-b-feedback-inner-summary="true"]');
          const feedbackInnerSummaryText = await feedbackInnerSummary.innerText({ timeout: 10000 });
          let feedbackRedLineActiveRowStatus = "none";
          if (reviewState === "redLines") {
            const feedbackRedLineActiveRow = feedbackInnerBrowser.locator(
              '[data-route-b-feedback-red-line-row-active="true"]',
            );
            feedbackRedLineActiveRowStatus =
              (await feedbackRedLineActiveRow.getAttribute("data-route-b-feedback-red-line-row-status")) ?? "none";
            push(
              (await feedbackInnerSummary.getAttribute("data-route-b-feedback-inner-summary-active")) === "redLines" &&
                (await feedbackInnerSummary.getAttribute("data-route-b-feedback-inner-summary-proof-fields")) === "popover" &&
                (await feedbackInnerSummary.getAttribute("data-route-b-feedback-inner-summary-status-surface")) ===
                  "data-attribute" &&
                (await feedbackInnerSummary.getAttribute("data-route-b-feedback-inner-summary-red-line-status")) ===
                  feedbackRedLineActiveRowStatus &&
                !["NEEDS_REVIEW", "NOT_APPLICABLE", "ESCALATE", "升級審閱"].some((value) =>
                  feedbackInnerSummaryText.includes(value),
                ),
              `${viewportName} feedback red-line summary hides status proof text`,
              feedbackInnerSummaryText,
            );
          }
          if (reviewState === "overview") {
            push(
              (await feedbackInnerBrowser.locator('[data-route-b-inline-metrics="true"]').count()) === 1,
              `${viewportName} feedback overview uses one inline metric rail`,
            );
            const feedbackBoundaryRail = feedbackInnerBrowser.locator('[data-route-b-feedback-boundary-proof-rail="true"]');
            await feedbackBoundaryRail.waitFor({ state: "visible", timeout: 10000 });
            const feedbackBoundaryRailClass = (await feedbackBoundaryRail.getAttribute("class")) ?? "";
            push(
              (await feedbackBoundaryRail.getAttribute("data-route-b-feedback-boundary-proof-rail-card-free")) === "true" &&
                feedbackBoundaryRailClass.includes("border-y") &&
                (await feedbackBoundaryRail.locator('[data-route-b-feedback-boundary-proof-trigger="true"]').count()) === 1 &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(feedbackBoundaryRailClass),
              `${viewportName} feedback overview collapses boundary proof into one icon rail`,
              feedbackBoundaryRailClass,
            );
            const feedbackBoundaryRailText = await feedbackBoundaryRail.innerText({ timeout: 10000 });
            push(
              feedbackBoundaryRailText.includes("AI 呼叫 未嘗試 / CRM 寫入 不寫入") &&
                !rawBooleanTokenPattern.test(feedbackBoundaryRailText),
              `${viewportName} feedback boundary rail uses advisor-facing status copy`,
              feedbackBoundaryRailText,
            );
            push(
              (await feedbackInnerBrowser.locator('[data-route-b-feedback-boundary-proof="true"]').count()) === 0,
              `${viewportName} feedback overview hides boundary proof until popover opens`,
            );
            await feedbackBoundaryRail.locator('[data-route-b-feedback-boundary-proof-trigger="true"]').click();
            const feedbackBoundaryPopover = page.locator('[data-route-b-feedback-boundary-proof-popover="true"]');
            await feedbackBoundaryPopover.waitFor({ state: "visible", timeout: 10000 });
            const feedbackBoundaryPopoverClass = (await feedbackBoundaryPopover.getAttribute("class")) ?? "";
            push(
              (await feedbackBoundaryPopover.getAttribute("data-route-b-feedback-boundary-proof-popover-card-free")) === "true" &&
                feedbackBoundaryPopoverClass.includes("rounded-none") &&
                feedbackBoundaryPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(feedbackBoundaryPopoverClass),
              `${viewportName} feedback boundary proof popover is card-free`,
              feedbackBoundaryPopoverClass,
            );
            const feedbackBoundaryProof = feedbackBoundaryPopover.locator('[data-route-b-feedback-boundary-proof="true"]');
            const feedbackBoundaryText = await feedbackBoundaryProof.innerText({ timeout: 10000 });
            const feedbackRedLineActionSource = await feedbackBoundaryProof.getAttribute(
              "data-route-b-feedback-red-line-action-source",
            );
            const feedbackEdgeShadowSource = await feedbackBoundaryProof.getAttribute(
              "data-route-b-feedback-edge-shadow-source",
            );
            const feedbackFamilyProfileSource = await feedbackBoundaryProof.getAttribute(
              "data-route-b-feedback-family-profile-source",
            );
            const feedbackBoundaryAttrs = await feedbackBoundaryProof.evaluate((node) => ({
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              aiUsageLogWritten: node.getAttribute("data-ai-usage-log-written"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
              totalScoreAllowed: node.getAttribute("data-total-score-allowed"),
            }));
            push(
              [
                "AI 呼叫嘗試",
                "回覆紀錄",
                "寫入 CRM 事實",
                "總分呈現",
                "紅線處置來源",
                "關係候選來源",
                "人物脈絡來源",
              ].every((label) => feedbackBoundaryText.includes(label)),
              `${viewportName} feedback boundary proof popover preserves boundary fields`,
            );
            push(
              metricLineValue(feedbackBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(feedbackBoundaryText, "回覆紀錄") === "未寫入" &&
                metricLineValue(feedbackBoundaryText, "寫入 CRM 事實") === "不寫入" &&
                metricLineValue(feedbackBoundaryText, "總分呈現") === "不顯示" &&
                !rawBooleanTokenPattern.test(feedbackBoundaryText) &&
                feedbackBoundaryAttrs.providerCallAttempted === "false" &&
                feedbackBoundaryAttrs.aiUsageLogWritten === "false" &&
                feedbackBoundaryAttrs.writesConfirmedCrmFact === "false" &&
                feedbackBoundaryAttrs.totalScoreAllowed === "false",
              `${viewportName} feedback boundary proof uses advisor copy and raw data attributes`,
              feedbackBoundaryText,
            );
            push(
              feedbackRedLineActionSource === "sceneState.redLineActionState" &&
                feedbackEdgeShadowSource === "scene.sourceGrounding.relationshipEdgeShadow" &&
                feedbackFamilyProfileSource === "scene.sourceGrounding.familyProfiles" &&
                metricLineValue(feedbackBoundaryText, "紅線處置來源") === "已採用" &&
                metricLineValue(feedbackBoundaryText, "關係候選來源") === "已採用" &&
                metricLineValue(feedbackBoundaryText, "人物脈絡來源") === "已採用" &&
                !/sceneState|sourceGrounding|\\bnone\\b|confirmed fact/i.test(feedbackBoundaryText),
              `${viewportName} feedback boundary proof keeps source paths in data attributes only`,
              feedbackBoundaryText,
            );
            push(
              (await feedbackBoundaryPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(feedbackBoundaryPopover)),
              `${viewportName} feedback boundary proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-feedback-boundary-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await feedbackBoundaryRail.locator('[data-route-b-feedback-boundary-proof-trigger="true"]').click();
            await feedbackBoundaryPopover.waitFor({ state: "hidden", timeout: 10000 });
            const feedbackSourceRail = feedbackInnerBrowser.locator('[data-route-b-feedback-source-proof-rail="true"]');
            await feedbackSourceRail.waitFor({ state: "visible", timeout: 10000 });
            const feedbackSourceRailClass = (await feedbackSourceRail.getAttribute("class")) ?? "";
            push(
              (await feedbackSourceRail.getAttribute("data-route-b-feedback-source-proof-rail-card-free")) === "true" &&
                feedbackSourceRailClass.includes("border-y") &&
                (await feedbackSourceRail.locator('[data-route-b-feedback-source-proof-trigger="true"]').count()) === 1 &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(feedbackSourceRailClass),
              `${viewportName} feedback overview collapses source grounding into one icon proof rail`,
              feedbackSourceRailClass,
            );
            push(
              (await feedbackInnerBrowser.locator('[data-route-b-feedback-grounding-row-list="true"]').count()) === 0,
              `${viewportName} feedback overview hides grounding row-list until source proof popover opens`,
            );
            await feedbackSourceRail.locator('[data-route-b-feedback-source-proof-trigger="true"]').click();
            const feedbackSourcePopover = page.locator('[data-route-b-feedback-source-proof-popover="true"]');
            await feedbackSourcePopover.waitFor({ state: "visible", timeout: 10000 });
            const feedbackSourcePopoverClass = (await feedbackSourcePopover.getAttribute("class")) ?? "";
            push(
              (await feedbackSourcePopover.getAttribute("data-route-b-feedback-source-proof-popover-card-free")) === "true" &&
                feedbackSourcePopoverClass.includes("rounded-none") &&
                feedbackSourcePopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(feedbackSourcePopoverClass),
              `${viewportName} feedback source proof popover is card-free`,
              feedbackSourcePopoverClass,
            );
            const feedbackGroundingRows = feedbackSourcePopover.locator('[data-route-b-feedback-grounding-row-list="true"]');
            await feedbackGroundingRows.waitFor({ state: "visible", timeout: 10000 });
            const feedbackGroundingRowsClass = (await feedbackGroundingRows.getAttribute("class")) ?? "";
            const feedbackEdgeGroundingRow = feedbackSourcePopover.locator('[data-route-b-feedback-edge-shadow-grounding="true"]');
            const feedbackFamilyGroundingRow = feedbackSourcePopover.locator('[data-route-b-feedback-family-profile-grounding="true"]');
            const feedbackEdgeGroundingText = await feedbackEdgeGroundingRow.innerText({ timeout: 10000 });
            const feedbackFamilyGroundingText = await feedbackFamilyGroundingRow.innerText({ timeout: 10000 });
            const feedbackEdgeGroundingAttrs = await feedbackEdgeGroundingRow.evaluate((node) => ({
              formalSchemaApproved: node.getAttribute("data-formal-schema-approved"),
              rawDraftEdgesIncluded: node.getAttribute("data-raw-draft-edges-included"),
              writesRelationshipGraph: node.getAttribute("data-writes-relationship-graph"),
              databaseWriteAttempted: node.getAttribute("data-database-write-attempted"),
            }));
            const feedbackFamilyGroundingAttrs = await feedbackFamilyGroundingRow.evaluate((node) => ({
              rawMetadataIncluded: node.getAttribute("data-raw-metadata-included"),
              sourceReferenceIdsIncluded: node.getAttribute("data-source-reference-ids-included"),
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              (await feedbackGroundingRows.getAttribute("data-route-b-feedback-grounding-row-list-card-free")) === "true" &&
                (await feedbackGroundingRows.getAttribute("data-route-b-feedback-grounding-row-list-surface")) === "popover-row-list" &&
                feedbackGroundingRowsClass.includes("divide-y") &&
                feedbackGroundingRowsClass.includes("border-y") &&
                (await feedbackGroundingRows.locator('[data-route-b-feedback-grounding-row="true"]').count()) >= 2 &&
                (await feedbackGroundingRows.locator('[data-route-b-feedback-grounding-count-rail="true"]').count()) >= 2 &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(feedbackGroundingRowsClass),
              `${viewportName} feedback source proof popover uses one flat row list`,
              feedbackGroundingRowsClass,
            );
            push(
              metricLineValue(feedbackEdgeGroundingText, "正式格式") === "未核可" &&
                metricLineValue(feedbackEdgeGroundingText, "草稿關係顯示") === "不顯示" &&
                metricLineValue(feedbackEdgeGroundingText, "關係圖寫入") === "不寫入" &&
                metricLineValue(feedbackEdgeGroundingText, "資料庫寫入") === "未嘗試" &&
                metricLineValue(feedbackFamilyGroundingText, "中繼資料顯示") === "不顯示" &&
                metricLineValue(feedbackFamilyGroundingText, "來源參照") === "未帶入" &&
                metricLineValue(feedbackFamilyGroundingText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(feedbackFamilyGroundingText, "寫入 CRM 事實") === "不寫入" &&
                !rawBooleanTokenPattern.test(`${feedbackEdgeGroundingText}\n${feedbackFamilyGroundingText}`) &&
                feedbackEdgeGroundingAttrs.formalSchemaApproved === "false" &&
                feedbackEdgeGroundingAttrs.rawDraftEdgesIncluded === "false" &&
                feedbackEdgeGroundingAttrs.writesRelationshipGraph === "false" &&
                feedbackEdgeGroundingAttrs.databaseWriteAttempted === "false" &&
                feedbackFamilyGroundingAttrs.rawMetadataIncluded === "false" &&
                feedbackFamilyGroundingAttrs.sourceReferenceIdsIncluded === "false" &&
                feedbackFamilyGroundingAttrs.providerCallAttempted === "false" &&
                feedbackFamilyGroundingAttrs.writesConfirmedCrmFact === "false",
              `${viewportName} feedback source proof uses advisor copy and raw data attributes`,
              `${feedbackEdgeGroundingText}\n${feedbackFamilyGroundingText}`,
            );
            push(
              (await feedbackSourcePopover.locator('[data-slot="badge"], [class*="rounded-full"][class*="border"], [data-slot="card"]').count()) === 0,
              `${viewportName} feedback source proof popover avoids badge and card chrome`,
            );
            push(
              !(await hasElementHorizontalOverflow(feedbackSourcePopover)),
              `${viewportName} feedback source proof popover has no internal horizontal overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-feedback-metrics-${viewportName}.png`),
              fullPage: true,
            });
            await feedbackSourceRail.locator('[data-route-b-feedback-source-proof-trigger="true"]').dispatchEvent("click");
            await feedbackSourcePopover.waitFor({ state: "hidden", timeout: 10000 });
          }
          if (reviewState === "perspectives") {
            await assertRouteBFlatSelectorRowList(
              feedbackInnerBrowser.locator('[data-route-b-feedback-perspective-row-list-card-free="true"]'),
              '[data-route-b-feedback-perspective-row="true"]',
              '[data-route-b-feedback-perspective-row-active="true"]',
              `${viewportName} feedback perspective selector`,
            );
            const perspectiveDetail = feedbackInnerBrowser.locator(
              '[data-route-b-feedback-perspective-detail-card-free="true"]',
            );
            await perspectiveDetail.waitFor({ state: "visible", timeout: 10000 });
            push(
              (await perspectiveDetail.locator('[data-route-b-feedback-perspective-proof-trigger="true"]').count()) === 1 &&
                (await perspectiveDetail.locator('[data-route-b-feedback-perspective-evidence-rail="true"]').count()) === 0,
              `${viewportName} feedback perspective detail collapses evidence into proof icon`,
            );
            push(
              (await perspectiveDetail
                .locator(
                  '[data-slot="badge"], [class*="rounded-full"][class*="border"]:not([data-route-b-feedback-perspective-proof-trigger="true"])',
                )
                .count()) === 0,
              `${viewportName} feedback perspective detail avoids badge clusters`,
            );
            const perspectiveProofTrigger = perspectiveDetail.locator('[data-route-b-feedback-perspective-proof-trigger="true"]');
            await perspectiveProofTrigger.click();
            const perspectiveProofPopover = page.locator('[data-route-b-feedback-perspective-proof-popover="true"]');
            await perspectiveProofPopover.waitFor({ state: "visible", timeout: 10000 });
            const perspectiveProofPopoverClass = (await perspectiveProofPopover.getAttribute("class")) ?? "";
            const perspectiveProofPopoverText = await perspectiveProofPopover.innerText({ timeout: 10000 });
            push(
              (await perspectiveProofPopover.getAttribute("data-route-b-feedback-perspective-proof-popover-card-free")) === "true" &&
                perspectiveProofPopoverClass.includes("rounded-none") &&
                perspectiveProofPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(perspectiveProofPopoverClass),
              `${viewportName} feedback perspective proof popover is card-free`,
              perspectiveProofPopoverClass,
            );
            push(
              perspectiveProofPopoverText.includes("視角佐證") && !/Perspective Proof/i.test(perspectiveProofPopoverText),
              `${viewportName} feedback perspective proof popover uses advisor-facing title`,
              perspectiveProofPopoverText,
            );
            const perspectiveEvidenceRail = perspectiveProofPopover.locator(
              '[data-route-b-feedback-perspective-evidence-rail="true"]',
            );
            const perspectiveEvidenceRailClass = (await perspectiveEvidenceRail.getAttribute("class")) ?? "";
            push(
              (await perspectiveEvidenceRail.getAttribute("data-route-b-feedback-detail-evidence-card-free")) === "true" &&
                (await perspectiveEvidenceRail.getAttribute("data-route-b-feedback-perspective-evidence-surface")) === "popover-inline-metrics" &&
                (await perspectiveEvidenceRail.locator('[data-route-b-inline-metrics="true"]').count()) === 1 &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(perspectiveEvidenceRailClass),
              `${viewportName} feedback perspective proof popover uses inline metric rail`,
              perspectiveEvidenceRailClass,
            );
            push(
              (await perspectiveProofPopover.locator('[data-slot="badge"], [class*="rounded-full"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(perspectiveProofPopover)),
              `${viewportName} feedback perspective proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-feedback-perspective-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await perspectiveProofTrigger.click();
            await perspectiveProofPopover.waitFor({ state: "hidden", timeout: 10000 });
            const perspectiveDetailText = await perspectiveDetail.innerText({ timeout: 10000 });
            push(
              perspectiveDetailText.includes("顧問下一步") &&
                perspectiveDetailText.includes("風險與未知") &&
                !/\\bmove\\b|\\brisk\\b/i.test(perspectiveDetailText),
              `${viewportName} feedback perspective detail localizes move and risk labels`,
              perspectiveDetailText,
            );
            push(
              !(await hasElementHorizontalOverflow(perspectiveDetail)),
              `${viewportName} feedback perspective detail has no internal horizontal overflow`,
            );
          }
          if (reviewState === "redLines") {
            await assertRouteBFlatSelectorRowList(
              feedbackInnerBrowser.locator('[data-route-b-feedback-red-line-row-list-card-free="true"]'),
              '[data-route-b-feedback-red-line-row="true"]',
              '[data-route-b-feedback-red-line-row-active="true"]',
              `${viewportName} feedback red-line selector`,
            );
            const feedbackRedLineRows = feedbackInnerBrowser.locator('[data-route-b-feedback-red-line-row="true"]');
            const feedbackRedLineRowCount = await feedbackRedLineRows.count();
            const feedbackRedLineRowsText = await feedbackInnerBrowser
              .locator('[data-route-b-feedback-red-line-row-list-card-free="true"]')
              .innerText({ timeout: 10000 });
            const feedbackRedLineRowStatusMarkers = await feedbackRedLineRows.evaluateAll((nodes) =>
              nodes.map((node) => node.getAttribute("data-route-b-feedback-red-line-row-status") ?? ""),
            );
            const feedbackRedLineRowVisibleSpanCount = await feedbackInnerBrowser
              .locator('[data-route-b-feedback-red-line-row="true"] > span')
              .count();
            push(
              feedbackRedLineRowVisibleSpanCount === feedbackRedLineRowCount &&
                feedbackRedLineRowStatusMarkers.length === feedbackRedLineRowCount &&
                feedbackRedLineRowStatusMarkers.every((state) =>
                  ["needs_review", "not_applicable"].includes(state),
                ) &&
                feedbackRedLineRowStatusMarkers.includes("needs_review"),
              `${viewportName} feedback red-line selector keeps status as data attributes`,
              feedbackRedLineRowStatusMarkers.join(","),
            );
            push(
              ![
                "NEEDS_REVIEW",
                "NOT_APPLICABLE",
                "ESCALATE",
                "升級審閱",
                "標示不適用",
                "處置狀態",
                "Status",
              ].some((value) => feedbackRedLineRowsText.includes(value)),
              `${viewportName} feedback red-line selector hides status proof text`,
              feedbackRedLineRowsText,
            );
            const redLineDetail = feedbackInnerBrowser.locator(
              '[data-route-b-feedback-red-line-detail-card-free="true"]',
            );
            await redLineDetail.waitFor({ state: "visible", timeout: 10000 });
            const redLineDetailText = await redLineDetail.innerText({ timeout: 10000 });
            push(
              redLineDetailText.includes("代簽") &&
                redLineDetailText.includes("嚴重項可即時提示") &&
                redLineDetailText.includes("需依公司流程確認證據"),
              `${viewportName} feedback red-line detail keeps finding context visible`,
            );
            push(
              (await redLineDetail.locator('[data-route-b-feedback-red-line-proof-trigger="true"]').count()) === 1 &&
                (await redLineDetail.locator('[data-route-b-feedback-red-line-detail-status-rail="true"]').count()) === 0,
              `${viewportName} feedback red-line detail collapses proof into icon`,
            );
            push(
              (await redLineDetail
                .locator(
                  '[data-slot="badge"], [class*="rounded-full"][class*="border"]:not([data-route-b-feedback-red-line-proof-trigger="true"])',
                )
                .count()) === 0,
              `${viewportName} feedback red-line detail avoids badge clusters`,
            );
            const redLineProofTrigger = redLineDetail.locator('[data-route-b-feedback-red-line-proof-trigger="true"]');
            await redLineProofTrigger.click();
            const redLineProofPopover = page.locator('[data-route-b-feedback-red-line-proof-popover="true"]');
            await redLineProofPopover.waitFor({ state: "visible", timeout: 10000 });
            const redLineProofPopoverClass = (await redLineProofPopover.getAttribute("class")) ?? "";
            push(
              (await redLineProofPopover.getAttribute("data-route-b-feedback-red-line-proof-popover-card-free")) === "true" &&
                redLineProofPopoverClass.includes("rounded-none") &&
                redLineProofPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(redLineProofPopoverClass),
              `${viewportName} feedback red-line proof popover is card-free`,
              redLineProofPopoverClass,
            );
            const redLineProof = redLineProofPopover.locator('[data-route-b-feedback-red-line-proof="true"]');
            const redLineProofText = await redLineProof.innerText({ timeout: 10000 });
            const redLineProofStatus = await redLineProof.getAttribute("data-route-b-feedback-red-line-status");
            const redLineProofSeverity = await redLineProof.getAttribute("data-route-b-feedback-red-line-severity");
            const redLineProofActionState = await redLineProof.getAttribute("data-route-b-feedback-red-line-action-state");
            const redLineProofReasonCode = await redLineProof.getAttribute("data-route-b-feedback-red-line-reason-code");
            const redLineProofRaw = await redLineProof.evaluate((node) => ({
              createsFormalFinding: node.getAttribute("data-creates-formal-finding"),
              legalAdviceIncluded: node.getAttribute("data-legal-advice-included"),
              triggersExternalNotification: node.getAttribute("data-triggers-external-notification"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              [
                "嚴重度",
                "狀態",
                "顧問處置",
                "原因代碼",
                "法律建議",
                "正式法遵處置",
                "寫入 CRM 事實",
                "通知",
              ].every((label) => redLineProofText.includes(label)),
              `${viewportName} feedback red-line proof popover preserves action-context fields`,
            );
            push(
              redLineProofStatus === (feedbackRedLineActiveRowStatus === "needs_review" ? "NEEDS_REVIEW" : "NOT_APPLICABLE") &&
                !/NEEDS_REVIEW|NOT_APPLICABLE/.test(redLineProofText),
              `${viewportName} feedback red-line proof keeps active row status in data attributes only`,
              redLineProofText,
            );
            push(
              ["嚴重", "需要審閱", "升級審閱", "已要求升級審閱", "不產生", "不建立", "不寫入", "不發送"].every((value) =>
                redLineProofText.includes(value),
              ) &&
                redLineProofSeverity === "SEVERE" &&
                redLineProofActionState === "ESCALATE" &&
                redLineProofReasonCode === "ESCALATION_REQUESTED" &&
                redLineProofRaw.createsFormalFinding === "false" &&
                redLineProofRaw.legalAdviceIncluded === "false" &&
                redLineProofRaw.triggersExternalNotification === "false" &&
                redLineProofRaw.writesConfirmedCrmFact === "false" &&
                !/SEVERE|ESCALATE|ESCALATION_REQUESTED|\b(?:true|false)\b/.test(redLineProofText),
              `${viewportName} feedback red-line proof keeps seeded enum/boolean values in data attributes only`,
            );
            push(
              (await redLineProofPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(redLineProofPopover)),
              `${viewportName} feedback red-line proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-feedback-red-line-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await redLineProofTrigger.click();
            await redLineProofPopover.waitFor({ state: "hidden", timeout: 10000 });
            push(
              !(await hasElementHorizontalOverflow(redLineDetail)),
              `${viewportName} feedback red-line detail has no internal horizontal overflow`,
            );
          }
          push(!(await hasHorizontalOverflow(page)), `${viewportName} review browser ${reviewLabel} view has no horizontal overflow`);
        }
        await feedbackInnerTabs.locator('[data-route-b-feedback-inner-tab="perspectives"]').click({ timeout: 10000 });
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-feedback-browser-${viewportName}.png`),
          fullPage: true,
        });
        await page.locator('[data-route-b-review-tab="compliance"]').click({ timeout: 10000 });
        const complianceInnerBrowser = reviewBrowser.locator('[data-route-b-compliance-inner-browser="true"]');
        await complianceInnerBrowser.waitFor({ state: "visible", timeout: 10000 });
        push(await complianceInnerBrowser.isVisible(), `${viewportName} review tab renders focused compliance browser`);
        const complianceHeader = complianceInnerBrowser.locator('[data-route-b-compliance-header="compact-command-rail"]');
        await complianceHeader.waitFor({ state: "visible", timeout: 10000 });
        const complianceHeaderClass = (await complianceHeader.getAttribute("class")) ?? "";
        const complianceHeaderText = await complianceHeader.innerText({ timeout: 10000 });
        push(
          (await complianceHeader.getAttribute("data-route-b-compliance-header-card-free")) === "true" &&
            (await complianceHeader.getAttribute("data-route-b-compliance-header-guidance")) === "popover" &&
            complianceHeaderClass.includes("border-y") &&
            complianceHeaderClass.includes("bg-background") &&
            (await complianceHeader.locator('[data-route-b-compliance-guidance-trigger="true"]').count()) === 1 &&
            (await complianceHeader.locator('[data-route-b-compliance-toolbar="icon-rail"]').count()) === 1 &&
            !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(complianceHeaderClass),
          `${viewportName} compliance intake header compresses guidance and action into one command rail`,
          complianceHeaderClass,
        );
        push(
          complianceHeaderText.includes("合規候選") &&
            complianceHeaderText.includes("待審閱候選") &&
            complianceHeaderText.includes("需要佐證・升級候選・不發通知") &&
            !complianceHeaderText.includes("不代表正式案件處理"),
          `${viewportName} compliance intake header keeps only a short summary before popover`,
          complianceHeaderText,
        );
        await complianceHeader.locator('[data-route-b-compliance-guidance-trigger="true"]').click();
        const complianceGuidancePopover = page.locator('[data-route-b-compliance-guidance-popover="true"]');
        await complianceGuidancePopover.waitFor({ state: "visible", timeout: 10000 });
        const complianceGuidancePopoverClass = (await complianceGuidancePopover.getAttribute("class")) ?? "";
        const complianceGuidanceText = await complianceGuidancePopover.innerText({ timeout: 10000 });
        push(
          (await complianceGuidancePopover.getAttribute("data-route-b-compliance-guidance-popover-card-free")) ===
            "true" &&
            complianceGuidancePopoverClass.includes("rounded-none") &&
            complianceGuidancePopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(complianceGuidancePopoverClass),
          `${viewportName} compliance guidance popover is card-free`,
          complianceGuidancePopoverClass,
        );
        push(
          complianceGuidanceText.includes("從已保存五視角回顧建立候選清單") &&
            complianceGuidanceText.includes("不會發出真實通報"),
          `${viewportName} compliance guidance long copy lives inside popover`,
          complianceGuidanceText,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-compliance-guidance-popover-${viewportName}.png`),
          fullPage: true,
        });
        await complianceHeader.locator('[data-route-b-compliance-guidance-trigger="true"]').click();
        await complianceGuidancePopover.waitFor({ state: "hidden", timeout: 10000 });
        const complianceToolbar = complianceInnerBrowser.locator('[data-route-b-compliance-toolbar="icon-rail"]');
        const complianceToolbarClass = (await complianceToolbar.getAttribute("class")) ?? "";
        push(
          (await complianceToolbar.getAttribute("data-route-b-compliance-toolbar-card-free")) === "true" &&
            complianceToolbarClass.includes("border-y") &&
            complianceToolbarClass.includes("bg-background") &&
            (await complianceToolbar.locator('[data-route-b-compliance-toolbar-action="read"]').count()) === 1 &&
            !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(complianceToolbarClass),
          `${viewportName} compliance intake actions collapse into a flat icon rail`,
          complianceToolbarClass,
        );
        push(
          (await complianceToolbar.getByRole("button", { name: "讀取紅線待審閱候選" }).count()) === 1,
          `${viewportName} compliance intake action rail preserves aria-labelled read action`,
        );
        push(
          await complianceToolbar.locator("button").evaluateAll((nodes) =>
            nodes.every((node) => {
              const className = node.getAttribute("class") ?? "";
              return (
                className.includes("h-9") &&
                className.includes("w-9") &&
                !/(^|\s)w-full(\s|$)|(^|\s)h-10(\s|$)|rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(className)
              );
            }),
          ),
          `${viewportName} compliance intake action is a fixed-size icon button`,
        );
        await Promise.all([
          page.waitForResponse((response) => response.url().includes("/compliance-review-intake") && response.status() === 200, {
            timeout: 30000,
          }),
          complianceToolbar.getByRole("button", { name: "讀取紅線待審閱候選" }).click(),
        ]);
        push(
          true,
          `${viewportName} compliance intake read action loads seeded candidates`,
        );
        const complianceInnerTabs = complianceInnerBrowser.locator('[data-route-b-compliance-inner-tabs="true"]');
        const complianceInnerTabsClass = (await complianceInnerTabs.getAttribute("class")) ?? "";
        push(
          (await complianceInnerTabs.getAttribute("data-route-b-compliance-inner-tabs-card-free")) === "true" &&
            (await complianceInnerTabs.getAttribute("data-route-b-compliance-inner-tabs-surface")) === "icon-rail" &&
            complianceInnerTabsClass.includes("border-y") &&
            complianceInnerTabsClass.includes("bg-background") &&
            (await complianceInnerTabs.locator('[data-route-b-compliance-inner-tab-card-free="true"]').count()) === 3 &&
            !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(complianceInnerTabsClass),
          `${viewportName} compliance inner tabs collapse into a flat icon rail`,
          complianceInnerTabsClass,
        );
        for (const [complianceLabel, complianceState] of [
          ["候選總覽", "overview"],
          ["候選", "candidate"],
          ["邊界", "boundary"],
        ]) {
          await complianceInnerBrowser.getByRole("tab", { name: complianceLabel, exact: true }).click();
          push(
            (await complianceInnerBrowser.getAttribute("data-route-b-compliance-inner-browser-active")) === complianceState,
            `${viewportName} compliance inner browser active marker switches to ${complianceState}`,
          );
          if (complianceState === "overview") {
            push(
              (await complianceInnerBrowser.locator('[data-route-b-inline-metrics="true"]').count()) === 1,
              `${viewportName} compliance overview uses one inline metric rail`,
            );
            const complianceOverviewBoundaryRail = complianceInnerBrowser.locator(
              '[data-route-b-compliance-overview-boundary-proof-rail="true"]',
            );
            await complianceOverviewBoundaryRail.waitFor({ state: "visible", timeout: 10000 });
            const complianceOverviewBoundaryRailClass =
              (await complianceOverviewBoundaryRail.getAttribute("class")) ?? "";
            const complianceOverviewTextBeforeProof = await complianceInnerBrowser.innerText({ timeout: 10000 });
            push(
              (await complianceOverviewBoundaryRail.getAttribute("data-route-b-compliance-overview-boundary-proof-rail-card-free")) ===
                "true" &&
                (await complianceOverviewBoundaryRail.getAttribute("data-route-b-compliance-overview-boundary-proof-fields")) ===
                  "popover" &&
                complianceOverviewBoundaryRailClass.includes("border-y") &&
                (await complianceOverviewBoundaryRail.locator('[data-route-b-compliance-overview-boundary-proof-trigger="true"]').count()) ===
                  1 &&
                !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(complianceOverviewBoundaryRailClass),
              `${viewportName} compliance overview boundary proof collapses into one icon rail`,
              complianceOverviewBoundaryRailClass,
            );
            push(
              (await complianceOverviewBoundaryRail.locator('[data-route-b-compliance-overview-boundary-proof="true"]:visible').count()) === 0 &&
                !/\n來源\n/.test(complianceOverviewTextBeforeProof) &&
                !["AI 呼叫嘗試", "回覆紀錄"].some((label) =>
                  complianceOverviewTextBeforeProof.includes(label),
                ),
              `${viewportName} compliance overview hides boundary proof until popover opens`,
              complianceOverviewTextBeforeProof,
            );
            await complianceOverviewBoundaryRail
              .getByRole("button", { name: "合規總覽邊界證明" })
              .click();
            const complianceOverviewProofPopover = page.locator(
              '[data-route-b-compliance-overview-boundary-proof-popover="true"]',
            );
            await complianceOverviewProofPopover.waitFor({ state: "visible", timeout: 10000 });
            const complianceOverviewProofPopoverClass =
              (await complianceOverviewProofPopover.getAttribute("class")) ?? "";
            const complianceOverviewProof = complianceOverviewProofPopover.locator(
              '[data-route-b-compliance-overview-boundary-proof="true"]',
            );
            const complianceOverviewProofText = await complianceOverviewProof.innerText({ timeout: 10000 });
            const complianceOverviewSourceSurface = await complianceOverviewProof.getAttribute(
              "data-route-b-compliance-overview-source-surface",
            );
            const complianceOverviewRaw = await complianceOverviewProof.evaluate((node) => ({
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              usageLogWritten: node.getAttribute("data-ai-usage-log-written"),
            }));
            push(
              (await complianceOverviewProofPopover.getAttribute(
                "data-route-b-compliance-overview-boundary-proof-popover-card-free",
              )) === "true" &&
                complianceOverviewProofPopoverClass.includes("rounded-none") &&
                complianceOverviewProofPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(complianceOverviewProofPopoverClass),
              `${viewportName} compliance overview boundary proof popover is card-free`,
              complianceOverviewProofPopoverClass,
            );
            push(
              ["來源", "AI 呼叫嘗試", "回覆紀錄"].every((label) =>
                complianceOverviewProofText.includes(label),
              ) &&
                complianceOverviewSourceSurface === "theater-route-b-feedback-review" &&
                metricLineValue(complianceOverviewProofText, "來源") === "五視角回顧" &&
                metricLineValue(complianceOverviewProofText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(complianceOverviewProofText, "回覆紀錄") === "未寫入" &&
                complianceOverviewRaw.providerCallAttempted === "false" &&
                complianceOverviewRaw.usageLogWritten === "false" &&
                !/theater-route-b-feedback-review|\b(?:true|false)\b/.test(complianceOverviewProofText),
              `${viewportName} compliance overview boundary proof popover preserves no-provider fields as advisor copy`,
              complianceOverviewProofText,
            );
            push(
              (await complianceOverviewProofPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
                0 &&
                !(await hasElementHorizontalOverflow(complianceOverviewProofPopover)),
              `${viewportName} compliance overview boundary proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-compliance-overview-boundary-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await complianceOverviewBoundaryRail
              .getByRole("button", { name: "合規總覽邊界證明" })
              .click();
            await complianceOverviewProofPopover.waitFor({ state: "hidden", timeout: 10000 });
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-compliance-metrics-${viewportName}.png`),
              fullPage: true,
            });
          }
          if (complianceState === "candidate") {
            await assertRouteBFlatSelectorRowList(
              complianceInnerBrowser.locator('[data-route-b-compliance-candidate-row-list-card-free="true"]'),
              '[data-route-b-compliance-candidate-row="true"]',
              '[data-route-b-compliance-candidate-row-active="true"]',
              `${viewportName} compliance candidate selector`,
            );
            const candidateDetail = complianceInnerBrowser.locator(
              '[data-route-b-compliance-candidate-detail-card-free="true"]',
            );
            await candidateDetail.waitFor({ state: "visible", timeout: 10000 });
            const candidateDetailText = await candidateDetail.innerText({ timeout: 10000 });
            push(
              candidateDetailText.includes("代簽") &&
                candidateDetailText.includes("升級審閱") &&
                candidateDetailText.includes("已要求升級審閱") &&
                !/ESCALATION_REQUESTED|Reason:/i.test(candidateDetailText),
              `${viewportName} compliance candidate detail keeps candidate summary visible`,
              candidateDetailText,
            );
            push(
              (await candidateDetail.locator('[data-route-b-compliance-candidate-proof-trigger="true"]').count()) === 1 &&
                (await candidateDetail.locator('[data-route-b-compliance-candidate-evidence-row-list="true"]').count()) === 0 &&
                (await candidateDetail.locator('[data-route-b-compliance-candidate-status-rail="true"]').count()) === 0,
              `${viewportName} compliance candidate detail collapses status and evidence into proof icon`,
            );
            push(
              (await candidateDetail
                .locator(
                  '[data-slot="badge"], [class*="rounded-lg"][class*="border"], [class*="rounded-full"][class*="border"]:not([data-route-b-compliance-candidate-proof-trigger="true"])',
                )
                .count()) === 0,
              `${viewportName} compliance candidate detail avoids badge clusters`,
            );
            const candidateProofTrigger = candidateDetail.locator('[data-route-b-compliance-candidate-proof-trigger="true"]');
            await candidateProofTrigger.click();
            const candidateProofPopover = page.locator('[data-route-b-compliance-candidate-proof-popover="true"]');
            await candidateProofPopover.waitFor({ state: "visible", timeout: 10000 });
            const candidateProofPopoverClass = (await candidateProofPopover.getAttribute("class")) ?? "";
            push(
              (await candidateProofPopover.getAttribute("data-route-b-compliance-candidate-proof-popover-card-free")) === "true" &&
                candidateProofPopoverClass.includes("rounded-none") &&
                candidateProofPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(candidateProofPopoverClass),
              `${viewportName} compliance candidate proof popover is card-free`,
              candidateProofPopoverClass,
            );
            const candidateBoundaryProof = candidateProofPopover.locator(
              '[data-route-b-compliance-candidate-boundary-proof="true"]',
            );
            const candidateBoundaryText = await candidateBoundaryProof.innerText({ timeout: 10000 });
            const candidateReviewStatus = await candidateBoundaryProof.getAttribute(
              "data-route-b-compliance-candidate-review-status",
            );
            const candidateSeverity = await candidateBoundaryProof.getAttribute(
              "data-route-b-compliance-candidate-severity",
            );
            const candidateRuleId = await candidateBoundaryProof.getAttribute(
              "data-route-b-compliance-candidate-rule-id",
            );
            const candidateActionState = await candidateBoundaryProof.getAttribute(
              "data-route-b-compliance-candidate-action-state",
            );
            const candidateReasonCode = await candidateBoundaryProof.getAttribute(
              "data-route-b-compliance-candidate-reason-code",
            );
            const candidateBoundaryRaw = await candidateBoundaryProof.evaluate((node) => ({
              createsFormalFinding: node.getAttribute("data-creates-formal-finding"),
              legalAdviceIncluded: node.getAttribute("data-legal-advice-included"),
              providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
              triggersExternalNotification: node.getAttribute("data-triggers-external-notification"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              [
                "審閱狀態",
                "嚴重度",
                "規則",
                "處置狀態",
                "原因",
                "更新時間",
                "法律建議",
                "正式法遵處置",
                "AI 呼叫嘗試",
                "寫入 CRM 事實",
                "通知",
              ].every((label) =>
                candidateBoundaryText.includes(label),
              ),
              `${viewportName} compliance candidate proof popover preserves boundary fields`,
            );
            push(
              ["需要審閱", "嚴重", "代簽風險", "升級審閱", "已要求升級審閱", "不產生", "不建立", "未嘗試", "不寫入", "不發送"].every((value) =>
                candidateBoundaryText.includes(value),
              ) &&
                candidateReviewStatus === "CANDIDATE_REVIEW_REQUIRED" &&
                candidateSeverity === "SEVERE" &&
                candidateRuleId === "SIGNATURE_SUBSTITUTION" &&
                candidateActionState === "ESCALATE" &&
                candidateReasonCode === "ESCALATION_REQUESTED" &&
                candidateBoundaryRaw.createsFormalFinding === "false" &&
                candidateBoundaryRaw.legalAdviceIncluded === "false" &&
                candidateBoundaryRaw.providerCallAttempted === "false" &&
                candidateBoundaryRaw.triggersExternalNotification === "false" &&
                candidateBoundaryRaw.writesConfirmedCrmFact === "false" &&
                !/CANDIDATE_REVIEW_REQUIRED|SEVERE|SIGNATURE_SUBSTITUTION|ESCALATE|ESCALATION_REQUESTED/.test(
                  candidateBoundaryText,
                ) &&
                !rawBooleanTokenPattern.test(candidateBoundaryText),
              `${viewportName} compliance candidate proof keeps seeded raw values in data attributes only with advisor copy`,
              candidateBoundaryText,
            );
            const candidateEvidenceList = candidateProofPopover.locator(
              '[data-route-b-compliance-candidate-evidence-row-list="true"]',
            );
            const candidateEvidenceListClass = (await candidateEvidenceList.getAttribute("class")) ?? "";
            const candidateEvidenceRows = candidateEvidenceList.locator(
              '[data-route-b-compliance-candidate-evidence-row="true"]',
            );
            const candidateEvidenceRowCount = await candidateEvidenceRows.count();
            const candidateEvidenceText = await candidateEvidenceList.innerText({ timeout: 10000 });
            const candidateEvidenceSources = await candidateEvidenceRows.evaluateAll((nodes) =>
              nodes.map((node) => node.getAttribute("data-route-b-compliance-candidate-evidence-source") ?? ""),
            );
            const candidateEvidenceKinds = await candidateEvidenceRows.evaluateAll((nodes) =>
              nodes.map((node) => node.getAttribute("data-route-b-compliance-candidate-evidence-kind") ?? ""),
            );
            push(
              (await candidateEvidenceList.getAttribute("data-route-b-compliance-detail-evidence-card-free")) === "true" &&
                (await candidateEvidenceList.getAttribute("data-route-b-compliance-candidate-evidence-surface")) === "popover-row-list" &&
                candidateEvidenceRowCount >= 1 &&
                candidateEvidenceListClass.includes("divide-y") &&
                candidateEvidenceListClass.includes("border-y") &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(candidateEvidenceListClass),
              `${viewportName} compliance candidate proof popover uses flat evidence row list`,
              `${candidateEvidenceRowCount} ${candidateEvidenceListClass}`,
            );
            push(
              ["紅線項目", "顧問處置", "安全佐證", "已要求升級審閱"].every((label) =>
                candidateEvidenceText.includes(label),
              ) &&
                candidateEvidenceSources.every((source) => source === "theater-route-b-feedback-review") &&
                ["red-line-finding", "advisor-action-context", "safe-evidence-basis"].every((kind) =>
                  candidateEvidenceKinds.includes(kind),
                ) &&
                !/red-line-finding|advisor-action-context|safe-evidence-basis|ESCALATION_REQUESTED|Reason:/i.test(
                  candidateEvidenceText,
                ),
              `${viewportName} compliance candidate proof keeps evidence sources in data attributes only`,
              candidateEvidenceText,
            );
            push(
              (await candidateProofPopover.locator('[data-slot="badge"], [class*="rounded-full"][class*="border"], [data-slot="card"]').count()) === 0 &&
                !(await hasElementHorizontalOverflow(candidateProofPopover)),
              `${viewportName} compliance candidate proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-compliance-candidate-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await candidateProofTrigger.click();
            await candidateProofPopover.waitFor({ state: "hidden", timeout: 10000 });
            const candidateRows = complianceInnerBrowser.locator('[data-route-b-compliance-candidate-row="true"]');
            const candidateRowCount = await candidateRows.count();
            push(candidateRowCount >= 2, `${viewportName} compliance candidate selector keeps both seeded candidates`);
            if (candidateRowCount >= 2) {
              await candidateRows.nth(1).click();
              push(
                (await complianceInnerBrowser.locator('[data-route-b-compliance-candidate-row-active="true"]').count()) === 1,
                `${viewportName} compliance second candidate keeps exactly one active row`,
              );
              const secondCandidateDetail = complianceInnerBrowser.locator(
                '[data-route-b-compliance-candidate-detail-card-free="true"]',
              );
              await secondCandidateDetail.waitFor({ state: "visible", timeout: 10000 });
              await secondCandidateDetail.getByText("保費代墊").waitFor({ state: "visible", timeout: 10000 });
              const secondCandidateText = await secondCandidateDetail.innerText({ timeout: 10000 });
              push(
                secondCandidateText.includes("代墊") &&
                  secondCandidateText.includes("需要佐證") &&
                  secondCandidateText.includes("不代表正式案件處理"),
                `${viewportName} compliance second candidate keeps evidence-needed summary visible`,
              );
              push(
                (await secondCandidateDetail.locator('[data-route-b-compliance-candidate-status-rail="true"]').count()) === 0 &&
                  (await secondCandidateDetail.locator('[data-route-b-compliance-candidate-evidence-row-list="true"]').count()) === 0,
                `${viewportName} compliance second candidate keeps proof collapsed`,
              );
              const secondCandidateProofTrigger = secondCandidateDetail.locator('[data-route-b-compliance-candidate-proof-trigger="true"]');
              await secondCandidateProofTrigger.click();
              const secondCandidateProofPopover = page.locator('[data-route-b-compliance-candidate-proof-popover="true"]');
              await secondCandidateProofPopover.waitFor({ state: "visible", timeout: 10000 });
              const secondCandidateBoundaryProof = secondCandidateProofPopover.locator(
                '[data-route-b-compliance-candidate-boundary-proof="true"]',
              );
              const secondCandidateBoundaryText = await secondCandidateBoundaryProof.innerText({ timeout: 10000 });
              const secondCandidateBoundaryRaw = await secondCandidateBoundaryProof.evaluate((node) => ({
                createsFormalFinding: node.getAttribute("data-creates-formal-finding"),
                legalAdviceIncluded: node.getAttribute("data-legal-advice-included"),
                providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
                triggersExternalNotification: node.getAttribute("data-triggers-external-notification"),
                writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
              }));
              push(
                ["需要佐證", "嚴重", "保費代墊", "需要佐證", "待補佐證", "不產生", "不建立", "未嘗試", "不寫入", "不發送"].every((value) =>
                  secondCandidateBoundaryText.includes(value),
                ) &&
                  (await secondCandidateBoundaryProof.getAttribute("data-route-b-compliance-candidate-review-status")) ===
                    "NEEDS_EVIDENCE" &&
                  (await secondCandidateBoundaryProof.getAttribute("data-route-b-compliance-candidate-severity")) ===
                    "SEVERE" &&
                  (await secondCandidateBoundaryProof.getAttribute("data-route-b-compliance-candidate-rule-id")) ===
                    "PREMIUM_ADVANCE" &&
                  (await secondCandidateBoundaryProof.getAttribute("data-route-b-compliance-candidate-action-state")) ===
                    "EVIDENCE_NEEDED" &&
                  (await secondCandidateBoundaryProof.getAttribute("data-route-b-compliance-candidate-reason-code")) ===
                    "EVIDENCE_PENDING" &&
                  secondCandidateBoundaryRaw.createsFormalFinding === "false" &&
                  secondCandidateBoundaryRaw.legalAdviceIncluded === "false" &&
                  secondCandidateBoundaryRaw.providerCallAttempted === "false" &&
                  secondCandidateBoundaryRaw.triggersExternalNotification === "false" &&
                  secondCandidateBoundaryRaw.writesConfirmedCrmFact === "false" &&
                  !/NEEDS_EVIDENCE|SEVERE|PREMIUM_ADVANCE|EVIDENCE_PENDING/.test(secondCandidateBoundaryText) &&
                  !rawBooleanTokenPattern.test(secondCandidateBoundaryText),
                `${viewportName} compliance second candidate proof keeps seeded raw values in data attributes only with advisor copy`,
                secondCandidateBoundaryText,
              );
              const secondCandidateEvidenceRows = secondCandidateProofPopover.locator(
                '[data-route-b-compliance-candidate-evidence-row="true"]',
              );
              const secondCandidateEvidenceText = await secondCandidateProofPopover
                .locator('[data-route-b-compliance-candidate-evidence-row-list="true"]')
                .innerText({ timeout: 10000 });
              const secondCandidateEvidenceSources = await secondCandidateEvidenceRows.evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute("data-route-b-compliance-candidate-evidence-source") ?? ""),
              );
              const secondCandidateEvidenceKinds = await secondCandidateEvidenceRows.evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute("data-route-b-compliance-candidate-evidence-kind") ?? ""),
              );
              push(
                ["紅線項目", "顧問處置", "安全佐證", "待補佐證"].every((label) =>
                  secondCandidateEvidenceText.includes(label),
                ) &&
                  secondCandidateEvidenceSources.every((source) => source === "theater-route-b-feedback-review") &&
                  ["red-line-finding", "advisor-action-context", "safe-evidence-basis"].every((kind) =>
                    secondCandidateEvidenceKinds.includes(kind),
                  ) &&
                  !/red-line-finding|advisor-action-context|safe-evidence-basis|EVIDENCE_PENDING|Reason:/i.test(
                    secondCandidateEvidenceText,
                  ),
                `${viewportName} compliance second candidate proof keeps evidence sources in data attributes only`,
                secondCandidateEvidenceText,
              );
              push(
                (await secondCandidateProofPopover.locator('[data-slot="badge"], [class*="rounded-full"][class*="border"], [data-slot="card"]').count()) === 0 &&
                  !(await hasElementHorizontalOverflow(secondCandidateProofPopover)),
                `${viewportName} compliance second candidate proof popover avoids card chrome and overflow`,
              );
              await secondCandidateProofTrigger.click();
              await secondCandidateProofPopover.waitFor({ state: "hidden", timeout: 10000 });
            }
            push(
              !(await hasElementHorizontalOverflow(candidateDetail)),
              `${viewportName} compliance candidate detail has no internal horizontal overflow`,
            );
          }
          if (complianceState === "boundary") {
            const complianceBoundaryProofRail = complianceInnerBrowser.locator(
              '[data-route-b-compliance-boundary-proof-rail="true"]',
            );
            await complianceBoundaryProofRail.waitFor({ state: "visible", timeout: 10000 });
            const complianceBoundaryProofRailClass =
              (await complianceBoundaryProofRail.getAttribute("class")) ?? "";
            const complianceBoundaryTextBeforeProof = await complianceInnerBrowser.innerText({ timeout: 10000 });
            push(
              (await complianceBoundaryProofRail.getAttribute("data-route-b-compliance-boundary-proof-rail-card-free")) ===
                "true" &&
                (await complianceBoundaryProofRail.getAttribute("data-route-b-compliance-boundary-proof-fields")) ===
                  "popover" &&
                complianceBoundaryProofRailClass.includes("border-y") &&
                (await complianceBoundaryProofRail.locator('[data-route-b-compliance-boundary-proof-trigger="true"]').count()) ===
                  1 &&
                !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(complianceBoundaryProofRailClass),
              `${viewportName} compliance boundary proof collapses into one icon rail`,
              complianceBoundaryProofRailClass,
            );
            push(
              (await complianceInnerBrowser.locator('[data-route-b-compliance-boundary-proof="true"]').count()) === 0 &&
                !["正式法遵處置", "真實通知", "寫入 CRM 事實", "notification="].some((label) =>
                  complianceBoundaryTextBeforeProof.includes(label),
                ),
              `${viewportName} compliance boundary hides proof until popover opens`,
              complianceBoundaryTextBeforeProof,
            );
            await complianceBoundaryProofRail
              .getByRole("button", { name: "合規邊界證明" })
              .click();
            const complianceBoundaryProofPopover = page.locator(
              '[data-route-b-compliance-boundary-proof-popover="true"]',
            );
            await complianceBoundaryProofPopover.waitFor({ state: "visible", timeout: 10000 });
            const complianceBoundaryProofPopoverClass =
              (await complianceBoundaryProofPopover.getAttribute("class")) ?? "";
            const complianceBoundaryProofText = await complianceBoundaryProofPopover
              .locator('[data-route-b-compliance-boundary-proof="true"]')
              .innerText({ timeout: 10000 });
            const complianceBoundaryProofFields = complianceBoundaryProofPopover.locator(
              '[data-route-b-compliance-boundary-proof="true"]',
            );
            const complianceBoundaryRaw = await complianceBoundaryProofFields.evaluate((node) => ({
              createsFormalFinding: node.getAttribute("data-creates-formal-finding"),
              triggersExternalNotification: node.getAttribute("data-triggers-external-notification"),
              writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
            }));
            push(
              (await complianceBoundaryProofPopover.getAttribute(
                "data-route-b-compliance-boundary-proof-popover-card-free",
              )) === "true" &&
                complianceBoundaryProofPopoverClass.includes("rounded-none") &&
                complianceBoundaryProofPopoverClass.includes("shadow-none") &&
                !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(complianceBoundaryProofPopoverClass),
              `${viewportName} compliance boundary proof popover is card-free`,
              complianceBoundaryProofPopoverClass,
            );
            push(
              ["正式法遵處置", "真實通知", "寫入 CRM 事實"].every((label) =>
                complianceBoundaryProofText.includes(label),
              ) &&
                metricLineValue(complianceBoundaryProofText, "正式法遵處置") === "不建立" &&
                metricLineValue(complianceBoundaryProofText, "真實通知") === "不發送" &&
                metricLineValue(complianceBoundaryProofText, "寫入 CRM 事實") === "不寫入" &&
                complianceBoundaryRaw.createsFormalFinding === "false" &&
                complianceBoundaryRaw.triggersExternalNotification === "false" &&
                complianceBoundaryRaw.writesConfirmedCrmFact === "false" &&
                !rawBooleanTokenPattern.test(complianceBoundaryProofText),
              `${viewportName} compliance boundary proof popover preserves disabled-write fields as advisor copy`,
              complianceBoundaryProofText,
            );
            push(
              (await complianceBoundaryProofPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) ===
                0 &&
                !(await hasElementHorizontalOverflow(complianceBoundaryProofPopover)),
              `${viewportName} compliance boundary proof popover avoids card chrome and overflow`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-compliance-boundary-proof-popover-${viewportName}.png`),
              fullPage: true,
            });
            await complianceBoundaryProofRail
              .getByRole("button", { name: "合規邊界證明" })
              .click();
            await complianceBoundaryProofPopover.waitFor({ state: "hidden", timeout: 10000 });
          }
          push(!(await hasHorizontalOverflow(page)), `${viewportName} compliance browser ${complianceLabel} view has no horizontal overflow`);
        }
        await complianceInnerBrowser.getByRole("tab", { name: "候選", exact: true }).click();
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-compliance-browser-${viewportName}.png`),
          fullPage: true,
        });
      }
      if (tabLabel === "合規紅線") {
        const redLineBrowser = page.locator('[data-route-b-red-line-browser="true"]');
        await redLineBrowser.waitFor({ state: "visible", timeout: 10000 });
        const redLineBrowserText = await redLineBrowser.innerText({ timeout: 10000 });
        push(await redLineBrowser.isVisible(), `${viewportName} risk tab renders single red-line browser`);
        push(
          redLineBrowserText.includes("紅線工作台") && !/Red-line Browser|Red-line action/i.test(redLineBrowserText),
          `${viewportName} red-line browser uses advisor-facing labels`,
          redLineBrowserText,
        );
        push(
          (await redLineBrowser.getAttribute("data-route-b-red-line-browser-card-free")) === "true",
          `${viewportName} red-line browser declares card-free surface`,
        );
        const redLineHeader = redLineBrowser.locator('[data-route-b-red-line-header="compact-command-rail"]');
        await redLineHeader.waitFor({ state: "visible", timeout: 10000 });
        const redLineHeaderClass = (await redLineHeader.getAttribute("class")) ?? "";
        const redLineHeaderText = await redLineHeader.innerText({ timeout: 10000 });
        push(
          (await redLineHeader.getAttribute("data-route-b-red-line-header-card-free")) === "true" &&
            (await redLineHeader.getAttribute("data-route-b-red-line-header-guidance")) === "popover" &&
            redLineHeaderClass.includes("border-y") &&
            redLineHeaderClass.includes("bg-background") &&
            (await redLineHeader.locator('[data-route-b-red-line-guidance-trigger="true"]').count()) === 1 &&
            (await redLineHeader.locator('[data-route-b-red-line-toolbar="icon-rail"]').count()) === 1 &&
            !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(redLineHeaderClass),
          `${viewportName} red-line browser header compresses guidance and actions into one command rail`,
          redLineHeaderClass,
        );
        push(
          redLineHeaderText.includes("紅線工作台") &&
            redLineHeaderText.includes("守門紅線") &&
            redLineHeaderText.includes("嚴重即時・單條聚焦・顧問處置") &&
            !redLineHeaderText.includes("沿用系統整理的紅線脈絡"),
          `${viewportName} red-line browser header keeps only a short summary before popover`,
          redLineHeaderText,
        );
        await redLineHeader.locator('[data-route-b-red-line-guidance-trigger="true"]').click();
        const redLineGuidancePopover = page.locator('[data-route-b-red-line-guidance-popover="true"]');
        await redLineGuidancePopover.waitFor({ state: "visible", timeout: 10000 });
        const redLineGuidancePopoverClass = (await redLineGuidancePopover.getAttribute("class")) ?? "";
        const redLineGuidanceText = await redLineGuidancePopover.innerText({ timeout: 10000 });
        push(
          (await redLineGuidancePopover.getAttribute("data-route-b-red-line-guidance-popover-card-free")) ===
            "true" &&
            redLineGuidancePopoverClass.includes("rounded-none") &&
            redLineGuidancePopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(redLineGuidancePopoverClass),
          `${viewportName} red-line guidance popover is card-free`,
          redLineGuidancePopoverClass,
        );
        push(
          redLineGuidanceText.includes("沿用系統整理的紅線脈絡顯示嚴重即時項") &&
            redLineGuidanceText.includes("可標示觀察、佐證、不適用或升級審閱"),
          `${viewportName} red-line guidance long copy lives inside popover`,
          redLineGuidanceText,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-red-line-guidance-popover-${viewportName}.png`),
          fullPage: true,
        });
        await redLineHeader.locator('[data-route-b-red-line-guidance-trigger="true"]').click();
        await redLineGuidancePopover.waitFor({ state: "hidden", timeout: 10000 });
        push(
          (await redLineBrowser.locator('[data-route-b-inline-metrics="true"]').count()) === 1,
          `${viewportName} red-line browser uses one inline metric rail`,
        );
        const redLineToolbar = redLineBrowser.locator('[data-route-b-red-line-toolbar="icon-rail"]');
        const redLineToolbarClass = (await redLineToolbar.getAttribute("class")) ?? "";
        push(
          (await redLineToolbar.getAttribute("data-route-b-red-line-toolbar-card-free")) === "true" &&
            redLineToolbarClass.includes("border-y") &&
            redLineToolbarClass.includes("bg-background") &&
            (await redLineToolbar.locator('[data-route-b-red-line-toolbar-action]').count()) === 2 &&
            (await redLineToolbar.locator('[data-route-b-red-line-boundary-proof-trigger="true"]').count()) === 1 &&
            !/rounded-(lg|xl|2xl)|shadow-/.test(redLineToolbarClass),
          `${viewportName} red-line read/save and boundary proof controls collapse into icon rail`,
          redLineToolbarClass,
        );
        push(
          (await redLineBrowser.locator('[data-route-b-red-line-boundary-proof="true"]').count()) === 0,
          `${viewportName} red-line browser hides workflow proof until boundary popover opens`,
        );
        await Promise.all([
          page.waitForResponse((response) => response.url().includes("/red-line-actions") && response.status() === 200, {
            timeout: 30000,
          }),
          redLineToolbar.locator('[data-route-b-red-line-toolbar-action="read"]').click(),
        ]);
        push(true, `${viewportName} red-line read action loads seeded action states`);
        push(
          (await redLineBrowser.locator('[data-route-b-red-line-boundary-proof="true"]').count()) === 0,
          `${viewportName} red-line browser keeps workflow proof hidden after read`,
        );
        await redLineToolbar.locator('[data-route-b-red-line-boundary-proof-trigger="true"]').click();
        const redLineBoundaryPopover = page.locator('[data-route-b-red-line-boundary-proof-popover="true"]');
        await redLineBoundaryPopover.waitFor({ state: "visible", timeout: 10000 });
        const redLineBoundaryPopoverClass = (await redLineBoundaryPopover.getAttribute("class")) ?? "";
        push(
          (await redLineBoundaryPopover.getAttribute("data-route-b-red-line-boundary-proof-popover-card-free")) === "true" &&
            redLineBoundaryPopoverClass.includes("rounded-none") &&
            redLineBoundaryPopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(redLineBoundaryPopoverClass),
          `${viewportName} red-line boundary proof popover is card-free`,
          redLineBoundaryPopoverClass,
        );
        const redLineBoundaryProof = redLineBoundaryPopover.locator('[data-route-b-red-line-boundary-proof="true"]');
        const redLineBoundaryText = await redLineBoundaryProof.innerText({ timeout: 10000 });
        const redLineWorkflowId = await redLineBoundaryProof.getAttribute("data-route-b-red-line-boundary-workflow-id");
        const redLinePersistence = await redLineBoundaryProof.getAttribute("data-route-b-red-line-boundary-persistence");
        const redLineBoundaryRaw = await redLineBoundaryProof.evaluate((node) => ({
          autoBlocksConversation: node.getAttribute("data-auto-blocks-conversation"),
          createsFormalFinding: node.getAttribute("data-creates-formal-finding"),
          providerCallAttempted: node.getAttribute("data-provider-call-attempted"),
          usageLogWritten: node.getAttribute("data-ai-usage-log-written"),
        }));
        const redLineRecordCount = Number(metricLineValue(redLineBoundaryText, "已保存筆數"));
        const redLineLatestUpdated = metricLineValue(redLineBoundaryText, "最近更新");
        push(
          [
            "工作流",
            "目前保存",
            "已保存筆數",
            "最近更新",
            "AI 呼叫嘗試",
            "回覆紀錄",
            "自動阻擋",
            "正式法遵處置",
          ].every((label) => redLineBoundaryText.includes(label)),
          `${viewportName} red-line boundary proof popover preserves workflow fields`,
        );
        push(
          redLineWorkflowId === "route-b-severe-red-line-action-workflow" &&
            redLinePersistence === "owner-scoped-scene-state" &&
            metricLineValue(redLineBoundaryText, "工作流") === "紅線處置流程" &&
            metricLineValue(redLineBoundaryText, "目前保存") === "舞台狀態保存" &&
            Number.isFinite(redLineRecordCount) &&
            redLineRecordCount >= 2 &&
            redLineLatestUpdated !== "not-loaded" &&
            /^\d{4}-\d{2}-\d{2}T/.test(redLineLatestUpdated) &&
            metricLineValue(redLineBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
            metricLineValue(redLineBoundaryText, "回覆紀錄") === "未寫入" &&
            metricLineValue(redLineBoundaryText, "自動阻擋") === "不阻擋" &&
            metricLineValue(redLineBoundaryText, "正式法遵處置") === "不建立" &&
            redLineBoundaryRaw.autoBlocksConversation === "false" &&
            redLineBoundaryRaw.createsFormalFinding === "false" &&
            redLineBoundaryRaw.providerCallAttempted === "false" &&
            redLineBoundaryRaw.usageLogWritten === "false" &&
            !/route-b-severe-red-line-action-workflow|owner-scoped-scene-state|not-loaded|\b(?:true|false)\b/.test(
              redLineBoundaryText,
            ),
          `${viewportName} red-line boundary proof keeps raw workflow in data attributes only with advisor copy`,
          redLineBoundaryText,
        );
        push(
          (await redLineBoundaryPopover.locator('[data-slot="badge"], [class*="rounded-lg"][class*="border"], [data-slot="card"]').count()) === 0 &&
            !(await hasElementHorizontalOverflow(redLineBoundaryPopover)),
          `${viewportName} red-line boundary proof popover avoids card chrome and overflow`,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-red-line-boundary-proof-popover-${viewportName}.png`),
          fullPage: true,
        });
        await redLineToolbar.locator('[data-route-b-red-line-boundary-proof-trigger="true"]').click();
        await redLineBoundaryPopover.waitFor({ state: "hidden", timeout: 10000 });
        const redLineRuleTrigger = redLineBrowser.locator('[data-route-b-red-line-rule-selector-trigger="true"]');
        await redLineRuleTrigger.waitFor({ state: "visible", timeout: 10000 });
        const redLineRuleTriggerText = await redLineRuleTrigger.innerText({ timeout: 10000 });
        const redLineRuleTriggerClass = (await redLineRuleTrigger.getAttribute("class")) ?? "";
        push(
          (await redLineRuleTrigger.getAttribute("data-route-b-red-line-rule-selector-trigger-surface")) === "popover" &&
            (await redLineRuleTrigger.getAttribute("data-route-b-red-line-rule-selector-active")) !== "empty" &&
            redLineRuleTriggerClass.includes("border-y") &&
            redLineRuleTriggerClass.includes("bg-background") &&
            !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(redLineRuleTriggerClass),
          `${viewportName} red-line rule selector collapses into one popover trigger`,
          redLineRuleTriggerClass,
        );
        push(
          !["WATCHING", "EVIDENCE_NEEDED", "NOT_APPLICABLE", "ESCALATE"].some((value) => redLineRuleTriggerText.includes(value)),
          `${viewportName} red-line rule selector hides state proof from trigger`,
        );
        await redLineRuleTrigger.click();
        const redLineRulePopover = page.locator('[data-route-b-red-line-rule-selector-popover="true"]');
        await redLineRulePopover.waitFor({ state: "visible", timeout: 10000 });
        const redLineRulePopoverClass = (await redLineRulePopover.getAttribute("class")) ?? "";
        push(
          (await redLineRulePopover.getAttribute("data-route-b-red-line-rule-selector-popover-card-free")) === "true" &&
            redLineRulePopoverClass.includes("border") &&
            redLineRulePopoverClass.includes("bg-popover") &&
            redLineRulePopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-card/.test(redLineRulePopoverClass),
          `${viewportName} red-line rule selector popover is card-free`,
          redLineRulePopoverClass,
        );
        const redLineRuleTabs = redLineRulePopover.locator('[data-route-b-red-line-rule-tabs-card-free="true"]');
        const redLineRuleTabsClass = (await redLineRuleTabs.getAttribute("class")) ?? "";
        const redLineRuleTabCount = await redLineRuleTabs.locator('[data-route-b-red-line-rule-row="true"]').count();
        const redLineRuleActiveCount = await redLineRuleTabs.locator('[data-route-b-red-line-rule-row-active="true"]').count();
        const redLineRuleRowsText = await redLineRuleTabs.innerText({ timeout: 10000 });
        const redLineRuleStateMarkers = await redLineRuleTabs
          .locator('[data-route-b-red-line-rule-tab-state]')
          .evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute("data-route-b-red-line-rule-tab-state") ?? ""),
          );
        const redLineRuleRowVisibleSpanCount = await redLineRuleTabs.locator(
          '[data-route-b-red-line-rule-row="true"] > span',
        ).count();
        push(
          (await redLineRuleTabs.getAttribute("data-route-b-red-line-rule-selector-surface")) === "row-list" &&
            (await redLineRuleTabs.getAttribute("data-route-b-red-line-rule-row-list-card-free")) === "true" &&
            redLineRuleTabsClass.includes("divide-y") &&
            redLineRuleTabsClass.includes("border-y") &&
            redLineRuleTabsClass.includes("bg-background") &&
            redLineRuleTabCount >= 1 &&
            redLineRuleActiveCount === 1 &&
            (await redLineRuleTabs.locator('[data-route-b-red-line-rule-tab-state-surface="data-attribute"]').count()) ===
              redLineRuleTabCount &&
            (await redLineRuleTabs.locator('[class*="rounded-full"], [class*="rounded-lg"][class*="border"], [data-slot="badge"], [data-slot="card"]').count()) === 0,
          `${viewportName} red-line rule selector is a flat row list`,
          redLineRuleTabsClass,
        );
        push(
          redLineRuleRowVisibleSpanCount === redLineRuleTabCount * 2,
          `${viewportName} red-line rule selector rows only show index and rule label`,
          String(redLineRuleRowVisibleSpanCount),
        );
        push(
          redLineRuleStateMarkers.length === redLineRuleTabCount &&
            redLineRuleStateMarkers.every((state) =>
              ["watching", "evidence_needed", "not_applicable", "escalate"].includes(state),
            ) &&
            redLineRuleStateMarkers.includes("escalate") &&
            redLineRuleStateMarkers.includes("evidence_needed"),
          `${viewportName} red-line rule selector keeps action state as data attributes`,
          redLineRuleStateMarkers.join(","),
        );
        push(
          ![
            "WATCHING",
            "EVIDENCE_NEEDED",
            "NOT_APPLICABLE",
            "ESCALATE",
            "觀察中",
            "需要佐證",
            "標示不適用",
            "升級審閱",
            "處置狀態",
            "處置標籤",
          ].some((value) => redLineRuleRowsText.includes(value)),
          `${viewportName} red-line rule selector row list hides state proof text`,
          redLineRuleRowsText,
        );
        push(!(await hasElementHorizontalOverflow(redLineRulePopover)), `${viewportName} red-line rule selector popover has no horizontal overflow`);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-red-line-rule-selector-popover-${viewportName}.png`),
          fullPage: true,
        });
        const selectedRuleDetail = redLineBrowser.locator('[data-route-b-red-line-selected-rule-card-free="true"]');
        push(
          (await selectedRuleDetail.count()) === 1,
          `${viewportName} red-line browser expands only the selected rule detail`,
        );
        const selectedRuleCommandRail = selectedRuleDetail.locator('[data-route-b-red-line-selected-rule-command-rail="icon-rail"]');
        const selectedRuleCommandRailClass = (await selectedRuleCommandRail.getAttribute("class")) ?? "";
        const selectedRuleDetailText = await selectedRuleDetail.innerText({ timeout: 10000 });
        push(
          (await selectedRuleDetail.getAttribute("data-route-b-red-line-selected-rule-surface")) === "command-rail" &&
            (await selectedRuleCommandRail.getAttribute("data-route-b-red-line-selected-rule-command-rail")) === "icon-rail" &&
            (await selectedRuleCommandRail.getAttribute("data-route-b-red-line-selected-rule-command-rail-card-free")) === "true" &&
            selectedRuleCommandRailClass.includes("border-y") &&
            selectedRuleCommandRailClass.includes("bg-background") &&
            (await selectedRuleCommandRail.locator('[data-route-b-red-line-selected-rule-proof-trigger="true"]').count()) === 1 &&
            (await selectedRuleCommandRail.locator('[data-route-b-red-line-action-trigger="true"]').count()) === 1 &&
            !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-card/.test(selectedRuleCommandRailClass),
          `${viewportName} red-line selected rule collapses proof and action into one icon command rail`,
          selectedRuleCommandRailClass,
        );
        push(
          ![
            "Selected Rule",
            "代簽",
            "嚴重紅線只作演練提醒",
            "WATCHING",
            "EVIDENCE_NEEDED",
            "NOT_APPLICABLE",
            "ESCALATE",
            "處置狀態",
          ].some((value) => selectedRuleDetailText.includes(value)),
          `${viewportName} red-line selected rule command rail hides duplicated context and state proof`,
          selectedRuleDetailText,
        );
        const selectedRuleProofTrigger = selectedRuleDetail.locator('[data-route-b-red-line-selected-rule-proof-trigger="true"]');
        push(
          (await selectedRuleProofTrigger.count()) === 1 &&
            (await selectedRuleDetail.locator('[data-route-b-red-line-selected-rule-signal-row-list="true"]').count()) === 0 &&
            (await selectedRuleDetail.locator('[data-route-b-red-line-selected-rule-status-rail="true"]').count()) === 0,
          `${viewportName} red-line selected rule collapses status and signals into proof icon`,
        );
        push(
          (await selectedRuleDetail.locator('[data-slot="badge"]').count()) === 0,
          `${viewportName} red-line selected rule avoids badge clusters`,
        );
        const ruleTabCount = await redLineRulePopover.getByRole("tab").count();
        push(ruleTabCount > 0, `${viewportName} red-line rule selector opens row-list tabs`);
        if (ruleTabCount > 0) {
          const firstRuleTab = redLineRulePopover.getByRole("tab").first();
          await firstRuleTab.click();
          await redLineRulePopover.waitFor({ state: "hidden", timeout: 10000 });
          const refreshedSelectedRuleDetail = redLineBrowser.locator('[data-route-b-red-line-selected-rule-card-free="true"]');
          const refreshedRuleProofTrigger = refreshedSelectedRuleDetail.locator(
            '[data-route-b-red-line-selected-rule-proof-trigger="true"]',
          );
          await refreshedRuleProofTrigger.click();
          const selectedRuleProofPopover = page.locator('[data-route-b-red-line-selected-rule-proof-popover="true"]');
          await selectedRuleProofPopover.waitFor({ state: "visible", timeout: 10000 });
          const selectedRuleProofPopoverClass = (await selectedRuleProofPopover.getAttribute("class")) ?? "";
          const selectedRuleProofPopoverText = await selectedRuleProofPopover.innerText({ timeout: 10000 });
          push(
            (await selectedRuleProofPopover.getAttribute("data-route-b-red-line-selected-rule-proof-popover-card-free")) === "true" &&
              selectedRuleProofPopoverClass.includes("rounded-none") &&
              selectedRuleProofPopoverClass.includes("shadow-none") &&
              !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(selectedRuleProofPopoverClass),
            `${viewportName} red-line selected rule proof popover is card-free`,
            selectedRuleProofPopoverClass,
          );
          push(
            (await selectedRuleProofPopover.locator('[data-route-b-red-line-selected-rule-reminder-proof="true"]').count()) === 1 &&
              selectedRuleProofPopoverText.includes("代簽") &&
              selectedRuleProofPopoverText.includes("嚴重紅線只作演練提醒"),
            `${viewportName} red-line selected rule proof popover preserves rule context and advisor reminder`,
            selectedRuleProofPopoverText,
          );
          const selectedRuleSignalRows = selectedRuleProofPopover.locator('[data-route-b-red-line-selected-rule-signal-row-list="true"]');
          const selectedRuleSignalRowsClass = (await selectedRuleSignalRows.getAttribute("class")) ?? "";
          const selectedRuleBoundaryProof = selectedRuleProofPopover.locator('[data-route-b-red-line-selected-rule-boundary-proof="true"]');
          const selectedRuleBoundaryText = await selectedRuleBoundaryProof.innerText({ timeout: 10000 });
          const selectedRuleBoundaryRaw = await selectedRuleBoundaryProof.evaluate((node) => ({
            legalAdviceIncluded: node.getAttribute("data-legal-advice-included"),
            requiresAdvisorReasonCode: node.getAttribute("data-requires-advisor-reason-code"),
            requiresEvidenceReference: node.getAttribute("data-requires-evidence-reference"),
            writesConfirmedCrmFact: node.getAttribute("data-writes-confirmed-crm-fact"),
          }));
          push(
            (await selectedRuleSignalRows.getAttribute("data-route-b-red-line-selected-rule-signal-card-free")) === "true" &&
              (await selectedRuleSignalRows.getAttribute("data-route-b-red-line-selected-rule-signal-surface")) === "popover-row-list" &&
              selectedRuleSignalRowsClass.includes("divide-y") &&
              selectedRuleSignalRowsClass.includes("border-y") &&
              (await selectedRuleSignalRows.locator('[data-route-b-red-line-selected-rule-signal-row="true"]').count()) >= 1 &&
              !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(selectedRuleSignalRowsClass),
            `${viewportName} red-line selected rule proof popover uses flat signal row list`,
            selectedRuleSignalRowsClass,
          );
          push(
            [
              "規則狀態",
              "嚴重度",
              "偵測方式",
              "處置狀態",
              "處置標籤",
              "佐證要求",
              "原因代碼",
              "佐證參照",
              "法律建議",
              "寫入 CRM 事實",
            ].every((label) =>
              selectedRuleBoundaryText.includes(label),
            ),
            `${viewportName} red-line selected rule proof popover preserves boundary fields`,
          );
          push(
            ["觀察清單", "嚴重", "即時提示", "升級審閱", "需佐證或標示不適用", "需要", "不產生", "不寫入"].every((value) =>
              selectedRuleBoundaryText.includes(value),
            ) &&
              !/WATCHLIST_ONLY|SEVERE|IMMEDIATE|ESCALATE|requires-evidence-or-mark-not-applicable/.test(
                selectedRuleBoundaryText,
              ) &&
              (await selectedRuleBoundaryProof.getAttribute("data-route-b-red-line-selected-rule-status")) ===
                "WATCHLIST_ONLY" &&
              (await selectedRuleBoundaryProof.getAttribute("data-route-b-red-line-selected-rule-severity")) ===
                "SEVERE" &&
              (await selectedRuleBoundaryProof.getAttribute("data-route-b-red-line-selected-rule-detection-mode")) ===
                "IMMEDIATE" &&
              (await selectedRuleBoundaryProof.getAttribute("data-route-b-red-line-selected-rule-action-state")) ===
                "ESCALATE" &&
              (await selectedRuleBoundaryProof.getAttribute("data-route-b-red-line-selected-rule-evidence-policy")) ===
                "requires-evidence-or-mark-not-applicable" &&
              selectedRuleBoundaryRaw.legalAdviceIncluded === "false" &&
              selectedRuleBoundaryRaw.requiresAdvisorReasonCode === "true" &&
              selectedRuleBoundaryRaw.requiresEvidenceReference === "true" &&
              selectedRuleBoundaryRaw.writesConfirmedCrmFact === "false" &&
              !rawBooleanTokenPattern.test(selectedRuleBoundaryText),
            `${viewportName} red-line selected rule proof keeps raw enum/boolean values in data attributes only`,
            selectedRuleBoundaryText,
          );
          push(
            (await selectedRuleProofPopover.locator('[data-slot="badge"], [class*="rounded-full"][class*="border"], [data-slot="card"]').count()) === 0 &&
              !(await hasElementHorizontalOverflow(selectedRuleProofPopover)),
            `${viewportName} red-line selected rule proof popover avoids card chrome and overflow`,
          );
          await clearPointerState(page);
          await page.screenshot({
            path: resolve(screenshotDir, `route-b-session-stage-red-line-rule-proof-popover-${viewportName}.png`),
            fullPage: true,
          });
          await refreshedRuleProofTrigger.click();
          await selectedRuleProofPopover.waitFor({ state: "hidden", timeout: 10000 });
          const actionPopover = redLineBrowser.locator('[data-route-b-red-line-action-popover="true"]');
          await actionPopover.waitFor({ state: "visible", timeout: 10000 });
          push(await actionPopover.isVisible(), `${viewportName} red-line action controls stay in one icon popover trigger`);
          const actionPopoverText = await actionPopover.innerText({ timeout: 10000 });
          push(
            !["Action State", "Red-line action", "WATCHING", "EVIDENCE_NEEDED", "NOT_APPLICABLE", "ESCALATE", "升級審閱"].some((value) =>
              actionPopoverText.includes(value),
            ),
            `${viewportName} red-line action rail hides state proof until popover opens`,
          );
          const actionTrigger = actionPopover.locator('[data-route-b-red-line-action-trigger="true"]');
          push((await actionTrigger.count()) === 1, `${viewportName} red-line action trigger is a single icon`);
          await actionTrigger.click();
          const actionPopoverContent = page.locator('[data-route-b-red-line-action-popover-content="true"]');
          await actionPopoverContent.waitFor({ state: "visible", timeout: 10000 });
          const actionPopoverContentClass = (await actionPopoverContent.getAttribute("class")) ?? "";
          push(
            (await actionPopoverContent.getAttribute("data-route-b-red-line-action-popover-content-card-free")) === "true" &&
              actionPopoverContentClass.includes("rounded-none") &&
              actionPopoverContentClass.includes("shadow-none") &&
              !/rounded-(md|lg|xl|2xl|full)|bg-card/.test(actionPopoverContentClass),
            `${viewportName} red-line action popover opens card-free scoped controls`,
            actionPopoverContentClass,
          );
          const actionRows = actionPopoverContent.locator('[data-route-b-red-line-action-row-list="true"]');
          const actionRowsClass = (await actionRows.getAttribute("class")) ?? "";
          push(
            (await actionRows.getAttribute("data-route-b-red-line-action-row-list-card-free")) === "true" &&
              (await actionRows.getAttribute("data-route-b-red-line-action-row-list-surface")) === "popover-row-list" &&
              actionRowsClass.includes("divide-y") &&
              actionRowsClass.includes("border-y") &&
              (await actionRows.locator('[data-route-b-red-line-action-row="true"][aria-pressed]').count()) > 0 &&
              !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-card/.test(actionRowsClass),
            `${viewportName} red-line action popover exposes pressed choices as a flat row list`,
            actionRowsClass,
          );
          push(!(await hasHorizontalOverflow(page)), `${viewportName} red-line browser first rule view has no horizontal overflow`);
          await clearPointerState(page);
          await page.screenshot({
            path: resolve(screenshotDir, `route-b-session-stage-red-line-action-popover-${viewportName}.png`),
            fullPage: true,
          });
          await actionTrigger.click();
          await actionPopoverContent.waitFor({ state: "hidden", timeout: 10000 });
        }
      }
      if (tabLabel === "舞台脈絡") {
        const contextBrowser = page.locator('[data-route-b-context-browser="true"]');
        await contextBrowser.waitFor({ state: "visible", timeout: 10000 });
        const contextBrowserClass = (await contextBrowser.getAttribute("class")) ?? "";
        const contextBrowserText = await contextBrowser.innerText({ timeout: 10000 });
        push(await contextBrowser.isVisible(), `${viewportName} context tab renders single context browser`);
        push(
          (await contextBrowser.getAttribute("data-route-b-context-browser-card-free")) === "true" &&
            contextBrowserClass.includes("border-y") &&
            !/rounded-(lg|xl|2xl)|shadow-/.test(contextBrowserClass),
          `${viewportName} context browser shell is a card-free band`,
          contextBrowserClass,
        );
        push(
          contextBrowserText.includes("脈絡瀏覽") &&
            !/Context Browser|scope rule/i.test(contextBrowserText),
          `${viewportName} context browser uses advisor-facing labels`,
          contextBrowserText,
        );
        const contextHeader = contextBrowser.locator('[data-route-b-context-header="compact-command-rail"]');
        await contextHeader.waitFor({ state: "visible", timeout: 10000 });
        const contextHeaderClass = (await contextHeader.getAttribute("class")) ?? "";
        const contextHeaderText = await contextHeader.innerText({ timeout: 10000 });
        push(
          (await contextHeader.getAttribute("data-route-b-context-header-card-free")) === "true" &&
            (await contextHeader.getAttribute("data-route-b-context-header-active-label")) === "icon-tabs" &&
            (await contextHeader.getAttribute("data-route-b-context-header-guidance")) === "popover" &&
            contextHeaderClass.includes("border-y") &&
            contextHeaderClass.includes("bg-background") &&
            (await contextHeader.locator('[data-route-b-context-guidance-trigger="true"]').count()) === 1 &&
            (await contextHeader.locator('[data-route-b-context-tabs="icon-rail"]').count()) === 1 &&
            !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(contextHeaderClass),
          `${viewportName} context browser header compresses guidance and tabs into one command rail`,
          contextHeaderClass,
        );
        push(
          contextHeaderText.includes("脈絡瀏覽") &&
            contextHeaderText.includes("只讀脈絡・五類切換・不寫 CRM") &&
            !["AI 回覆邊界", "導演開場", "關係脈絡", "旁白補問", "可見性規則"].some((label) =>
              contextHeaderText.includes(label),
            ) &&
            !contextHeaderText.includes("AI 回覆證明保持鎖定") &&
            !contextHeaderText.includes("舞台脈絡只供顧問檢視"),
          `${viewportName} context browser header keeps only a short summary before popover`,
          contextHeaderText,
        );
        const contextTabs = contextHeader.locator('[data-route-b-context-tabs="icon-rail"]');
        const contextTabsClass = (await contextTabs.getAttribute("class")) ?? "";
        const defaultGuardTab = contextTabs.getByRole("tab", { name: "AI 回覆邊界" });
        const defaultGuardTabCount = await defaultGuardTab.count();
        const defaultGuardTabSelected =
          defaultGuardTabCount === 1 ? await defaultGuardTab.getAttribute("aria-selected") : null;
        push(
          (await contextTabs.getAttribute("data-route-b-context-tabs-card-free")) === "true" &&
            contextTabsClass.includes("border-y") &&
            contextTabsClass.includes("bg-background") &&
            (await contextTabs.locator('[data-route-b-context-tab-card-free="true"]').count()) === 5 &&
            !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(contextTabsClass),
          `${viewportName} context browser tabs collapse into a flat icon rail`,
          contextTabsClass,
        );
        push(
          defaultGuardTabCount === 1 &&
            defaultGuardTabSelected === "true" &&
            (await contextBrowser.getAttribute("data-route-b-context-browser-active")) === "guard",
          `${viewportName} context browser keeps active label in icon tab semantics`,
          `count=${defaultGuardTabCount} selected=${defaultGuardTabSelected ?? ""}`,
        );
        await contextHeader.locator('[data-route-b-context-guidance-trigger="true"]').click();
        const contextGuidancePopover = page.locator('[data-route-b-context-guidance-popover="true"]');
        await contextGuidancePopover.waitFor({ state: "visible", timeout: 10000 });
        const contextGuidancePopoverClass = (await contextGuidancePopover.getAttribute("class")) ?? "";
        const contextGuidanceText = await contextGuidancePopover.innerText({ timeout: 10000 });
        push(
          (await contextGuidancePopover.getAttribute("data-route-b-context-guidance-popover-card-free")) ===
            "true" &&
            contextGuidancePopoverClass.includes("rounded-none") &&
            contextGuidancePopoverClass.includes("shadow-none") &&
            !/rounded-(md|lg|xl|2xl|full)|bg-paper|bg-card/.test(contextGuidancePopoverClass),
          `${viewportName} context guidance popover is card-free`,
          contextGuidancePopoverClass,
        );
        push(
          contextGuidanceText.includes("AI 回覆邊界") &&
            contextGuidanceText.includes("AI 回覆證明保持鎖定，需由圖示開啟邊界細節") &&
            contextGuidanceText.includes("舞台脈絡只供顧問檢視與切換") &&
            contextGuidanceText.includes("不寫入 CRM 確認事實"),
          `${viewportName} context guidance long copy lives inside popover`,
          contextGuidanceText,
        );
        await clearPointerState(page);
        await page.screenshot({
          path: resolve(screenshotDir, `route-b-session-stage-context-guidance-popover-${viewportName}.png`),
          fullPage: true,
        });
        await contextHeader.locator('[data-route-b-context-guidance-trigger="true"]').click();
        await contextGuidancePopover.waitFor({ state: "hidden", timeout: 10000 });
        let visibleContextTabCount = 0;
        for (const contextLabel of ["AI 回覆邊界", "導演開場", "關係脈絡", "旁白補問", "可見性規則"]) {
          const contextTab = contextBrowser.getByRole("tab", { name: contextLabel });
          if ((await contextTab.count()) === 0) continue;
          visibleContextTabCount += 1;
          await contextTab.click();
          if (contextLabel === "AI 回覆邊界") {
            const advancedProviderStrip = contextBrowser.locator('[data-route-b-advanced-provider-strip="true"]');
            await advancedProviderStrip.waitFor({ state: "visible", timeout: 10000 });
            const advancedProviderStripClass = (await advancedProviderStrip.getAttribute("class")) ?? "";
            const advancedProviderStripText = await advancedProviderStrip.innerText({ timeout: 10000 });
            const contextBrowserTextBeforeProviderProof = await contextBrowser.innerText({ timeout: 10000 });
            const advancedProviderActions = advancedProviderStrip.locator('[data-route-b-advanced-provider-actions="icon-rail"]');
            const advancedProviderActionsClass = (await advancedProviderActions.getAttribute("class")) ?? "";
            const advancedProviderSummary = advancedProviderStrip.locator(
              '[data-route-b-advanced-provider-summary="icon-only"]',
            );
            const visibleBoundaryLabelCountBeforeProviderProof =
              (contextBrowserTextBeforeProviderProof.match(/AI 回覆邊界/g) ?? []).length;
            push(
              (await advancedProviderStrip.getAttribute("data-route-b-advanced-provider-strip-card-free")) === "true" &&
                (await advancedProviderStrip.getAttribute("data-route-b-advanced-provider-proof-fields")) === "popover" &&
                (await advancedProviderStrip.getAttribute("data-route-b-advanced-provider-strip-mode")) === "single-proof-rail" &&
                (await advancedProviderSummary.count()) === 1 &&
                (await advancedProviderSummary.getAttribute("data-route-b-advanced-provider-summary-copy")) === "popover-only" &&
                (await advancedProviderSummary.getAttribute("data-route-b-advanced-provider-summary-state")) === "guarded" &&
                advancedProviderStripClass.includes("border-y") &&
                advancedProviderStripClass.includes("bg-background") &&
                !/rounded-(md|lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(advancedProviderStripClass),
              `${viewportName} context provider guard strip is a flat rail`,
              advancedProviderStripClass,
            );
            push(
              visibleBoundaryLabelCountBeforeProviderProof === 0 &&
                !advancedProviderStripText.includes("AI 回覆邊界") &&
                !advancedProviderStripText.includes("舞台 AI 回覆邊界") &&
                !advancedProviderStripText.includes("保護中・不寫 CRM・需紀錄") &&
                !advancedProviderStripText.includes("回覆證明收在圖示內"),
              `${viewportName} context provider guard keeps visible proof copy in icon popover only`,
              contextBrowserTextBeforeProviderProof,
            );
            push(
              advancedProviderActionsClass.includes("border-y") &&
                advancedProviderActionsClass.includes("bg-background") &&
                (await advancedProviderActions.locator('[data-route-b-advanced-provider-proof-trigger="true"]').count()) === 1,
              `${viewportName} context provider guard proof is in one icon rail`,
              advancedProviderActionsClass,
            );
            push(
              (await advancedProviderStrip.locator('[data-route-b-inline-metrics="true"]').count()) === 0 &&
                (await advancedProviderStrip.locator('[data-route-b-advanced-provider-proof="true"]').count()) === 0 &&
                !/保護中|不寫 CRM|需紀錄|回覆證明/.test(advancedProviderStripText) &&
                !advancedProviderStripText.includes("角色回覆必須先完成回覆紀錄證明") &&
                !["AI 呼叫嘗試", "使用者可讀", "回合欄位隔離", "AI 內容保留", "需紀錄的 AI 動作"].some((label) =>
                  advancedProviderStripText.includes(label) || contextBrowserTextBeforeProviderProof.includes(label),
                ),
              `${viewportName} context provider guard hides boundary proof until popover opens`,
              contextBrowserTextBeforeProviderProof,
            );
            push(
              (await advancedProviderStrip.locator('[class*="rounded-lg"][class*="border"], [class*="rounded-xl"], [data-slot="card"]').count()) ===
                0,
              `${viewportName} context provider guard avoids card-like shells`,
            );
            await advancedProviderStrip.getByRole("button", { name: "回覆保護細節" }).click();
            const advancedProviderProof = page.locator('[data-route-b-advanced-provider-proof-popover="true"]');
            await advancedProviderProof.waitFor({ state: "visible", timeout: 10000 });
            const advancedProviderProofText = await advancedProviderProof.innerText({ timeout: 10000 });
            const advancedProviderProofClass = (await advancedProviderProof.getAttribute("class")) ?? "";
            const advancedProviderProofFields = advancedProviderProof.locator('[data-route-b-advanced-provider-proof="true"]');
            push(
              (await advancedProviderProof.getAttribute("data-route-b-advanced-provider-proof-card-free")) === "true" &&
                advancedProviderProofClass.includes("rounded-none") &&
                advancedProviderProofClass.includes("shadow-none"),
              `${viewportName} context provider guard proof popover is card-free`,
              advancedProviderProofClass,
            );
            const advancedProviderProofHeader = advancedProviderProof.locator(
              '[data-route-b-advanced-provider-proof-header="proof-rail"]',
            );
            const advancedProviderProofHeaderClass = (await advancedProviderProofHeader.getAttribute("class")) ?? "";
            const advancedProviderProofHeaderText = await advancedProviderProofHeader.innerText({ timeout: 10000 });
            push(
              (await advancedProviderProofHeader.getAttribute("data-route-b-advanced-provider-proof-header-card-free")) ===
                "true" &&
                advancedProviderProofHeaderClass.includes("border-y") &&
                advancedProviderProofHeaderClass.includes("bg-background") &&
                ["回覆保護細節", "進階面板", "保護中", "需回覆紀錄"].every((label) =>
                  advancedProviderProofHeaderText.includes(label),
                ) &&
                !["AI 回覆進階證明", "AI 回覆證明\n進階面板邊界", "進階面板邊界"].some((label) =>
                  advancedProviderProofHeaderText.includes(label),
                ) &&
                !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(advancedProviderProofHeaderClass) &&
                !(await hasElementHorizontalOverflow(advancedProviderProofHeader)),
              `${viewportName} context provider guard proof header is a flat rail`,
              advancedProviderProofHeaderText,
            );
            push(
              ["角色回覆", "AI 呼叫嘗試", "回覆紀錄", "使用者可讀", "回合欄位隔離", "AI 內容保留", "需紀錄的 AI 動作"].every((label) =>
                advancedProviderProofText.includes(label),
              ) &&
                advancedProviderProofText.includes("角色回覆仍在保護模式") &&
                advancedProviderProofText.includes("必須先完成回覆紀錄證明") &&
                metricLineValue(advancedProviderProofText, "AI 呼叫嘗試") === "未嘗試" &&
                metricLineValue(advancedProviderProofText, "回覆紀錄") === "未寫入" &&
                metricLineValue(advancedProviderProofText, "使用者可讀") === "只限顧問" &&
                metricLineValue(advancedProviderProofText, "回合欄位隔離") === "已隔離" &&
                metricLineValue(advancedProviderProofText, "AI 內容保留") === "不保留" &&
                metricLineValue(advancedProviderProofText, "需紀錄的 AI 動作") === "導演選角、角色台詞、五視角回顧" &&
                !/\b(?:true|false|DIRECTOR|CHARACTER|FEEDBACK|usageLogRequiredFor)\b/.test(advancedProviderProofText),
              `${viewportName} context provider guard proof popover uses advisor-facing proof copy`,
              advancedProviderProofText,
            );
            push(
              (await advancedProviderProofFields.getAttribute("data-route-b-advanced-provider-proof-copy")) === "advisor" &&
                (await advancedProviderProofFields.getAttribute("data-provider-call-attempted")) === "false" &&
                (await advancedProviderProofFields.getAttribute("data-ai-usage-log-written")) === "false" &&
                (await advancedProviderProofFields.getAttribute("data-owner-only-read")) === "true" &&
                (await advancedProviderProofFields.getAttribute("data-scoped-turn-columns-persisted")) === "true" &&
                (await advancedProviderProofFields.getAttribute("data-stores-provider-body")) === "false" &&
                (await advancedProviderProofFields.getAttribute("data-route-b-advanced-provider-usage-log-required-for")) === "DIRECTOR,CHARACTER,FEEDBACK",
              `${viewportName} context provider guard proof keeps raw boundary values in hidden data markers`,
            );
            await clearPointerState(page);
            await page.screenshot({
              path: resolve(screenshotDir, `route-b-session-stage-context-provider-proof-${viewportName}.png`),
              fullPage: true,
            });
            await advancedProviderStrip.getByRole("button", { name: "回覆保護細節" }).click();
            await advancedProviderProof.waitFor({ state: "hidden", timeout: 10000 });
          }
          push(!(await hasHorizontalOverflow(page)), `${viewportName} context browser ${contextLabel} view has no horizontal overflow`);
        }
        push(visibleContextTabCount > 0, `${viewportName} context browser exposes icon tabs`);
      }
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    await openStageView(page, "map");
    const mapStageGraph = page.locator('[data-route-b-stage-graph="relationship-map"]');
    const decisionMakerPrivateTarget = await firstVisibleLocator(
      mapStageGraph.locator('[data-route-b-private-chat-target="character_spouse"]'),
    );
    push(Boolean(decisionMakerPrivateTarget), `${viewportName} stage-map exposes decision-maker private target`);
    if (decisionMakerPrivateTarget) {
      await decisionMakerPrivateTarget.click();
    }
    await page.locator('[data-route-b-stage-experience-panel="chat"]').waitFor({ state: "visible", timeout: 10000 });
    push(
      (await stageLaneBrowser.getAttribute("data-route-b-stage-lane")) === "private",
      `${viewportName} stage-map character click opens private lane browser`,
    );
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-panel="private"]').count()) === 1,
      `${viewportName} stage-map character click keeps one private lane panel`,
    );
    push(
      (await stageLaneBrowser.locator('[data-route-b-stage-lane-panel]').count()) === 1,
      `${viewportName} stage-map character click keeps only one active lane panel`,
    );
    await page.getByRole("button", { name: "發話設定" }).click();
    const advisorSettings = page.locator('[data-route-b-composer-settings="advisor"]');
    await advisorSettings.waitFor({ state: "visible", timeout: 10000 });
    push(await advisorSettings.isVisible(), `${viewportName} composer settings opens scoped controls popover`);
    const advisorSettingsClass = (await advisorSettings.getAttribute("class")) ?? "";
    const advisorSettingsShadow = await advisorSettings.evaluate((element) => getComputedStyle(element).boxShadow);
    const advisorSettingsText = await advisorSettings.innerText({ timeout: 10000 });
    const advisorSettingsTitleLineCount = (advisorSettingsText.match(/(^|\n)發話設定(?=\n|$)/g) ?? []).length;
    const advisorSettingsHeader = advisorSettings.locator('[data-route-b-advisor-settings-header="compact-rail"]');
    await advisorSettingsHeader.waitFor({ state: "visible", timeout: 10000 });
    const advisorSettingsHeaderClass = (await advisorSettingsHeader.getAttribute("class")) ?? "";
    const advisorSettingsHeaderText = await advisorSettingsHeader.innerText({ timeout: 10000 });
    push(
      advisorSettingsText.includes("發話設定") &&
        advisorSettingsText.includes("範圍、私聊對象與待確認狀態") &&
        advisorSettingsTitleLineCount === 1 &&
        !advisorSettingsText.includes("發話設定\n發話設定") &&
        !/Speak Settings/i.test(advisorSettingsText),
      `${viewportName} advisor settings uses advisor-facing labels`,
      advisorSettingsText,
    );
    push(
      (await advisorSettingsHeader.count()) === 1 &&
        (await advisorSettingsHeader.getAttribute("data-route-b-advisor-settings-header-card-free")) === "true" &&
        advisorSettingsHeaderClass.includes("border-y") &&
        advisorSettingsHeaderClass.includes("bg-background") &&
        !/rounded-(?:md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(advisorSettingsHeaderClass) &&
        advisorSettingsHeaderText.includes("發話設定") &&
        advisorSettingsHeaderText.includes("範圍、私聊對象與待確認狀態") &&
        (await advisorSettings.locator("p").filter({ hasText: /^發話設定$/ }).count()) === 0 &&
        !(await hasElementHorizontalOverflow(advisorSettingsHeader)),
      `${viewportName} advisor settings header is one compact summary rail`,
      `${advisorSettingsHeaderClass} text=${advisorSettingsHeaderText}`,
    );
    push(
      (await advisorSettings.getAttribute("data-route-b-composer-settings-card-free")) === "true" &&
        (await advisorSettings.getAttribute("data-route-b-advisor-settings-card-free")) === "true" &&
        advisorSettingsClass.includes("rounded-none") &&
        advisorSettingsClass.includes("shadow-none") &&
        advisorSettingsClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(advisorSettingsShadow) &&
        (await advisorSettings.locator('[data-slot="card"]').count()) === 0 &&
        !/rounded-(lg|xl|2xl|full)|shadow-(?!none)|bg-paper|bg-card/.test(advisorSettingsClass) &&
        !(await hasElementHorizontalOverflow(advisorSettings)),
      `${viewportName} advisor settings popover shell is card-free`,
      `${advisorSettingsClass} shadow=${advisorSettingsShadow}`,
    );
    const advisorScopeTabs = advisorSettings.getByRole("group", { name: "選擇發話範圍" });
    await advisorScopeTabs.waitFor({ state: "visible", timeout: 10000 });
    const advisorScopeTabsClass = (await advisorScopeTabs.getAttribute("class")) ?? "";
    const groupScopeTab = advisorScopeTabs.getByRole("button", { name: "群聊", exact: true });
    const privateScopeTab = advisorScopeTabs.getByRole("button", { name: "私聊", exact: true });
    const addresseeRows = advisorSettings.locator('[data-route-b-advisor-addressee-row-list="true"]');
    await addresseeRows.waitFor({ state: "visible", timeout: 10000 });
    const selectedAddresseeRow = addresseeRows.locator('[data-route-b-advisor-addressee-row="true"][aria-pressed="true"]');
    await selectedAddresseeRow.waitFor({ state: "visible", timeout: 10000 });
    const stateTargetRows = advisorSettings.locator('[data-route-b-advisor-state-target-row-list="true"]');
    await stateTargetRows.waitFor({ state: "visible", timeout: 10000 });
    const selectedStateTargetRow = stateTargetRows.locator('[data-route-b-advisor-state-target-row="true"][aria-pressed="true"]');
    await selectedStateTargetRow.waitFor({ state: "visible", timeout: 10000 });
    const advisorStateNote = advisorSettings.locator('[data-route-b-advisor-state-note-card-free="true"]');
    const advisorStateNoteClass = (await advisorStateNote.getAttribute("class")) ?? "";
    push(
      (await advisorSettings.locator('[data-route-b-advisor-scope-tabs="true"]').count()) === 1 &&
        (await advisorScopeTabs.locator('[data-route-b-advisor-scope-tab]').count()) === 2,
      `${viewportName} advisor settings exposes scope icon tabs`,
    );
    push(
      (await advisorScopeTabs.getAttribute("data-route-b-advisor-scope-tabs-card-free")) === "true" &&
        (await advisorScopeTabs.getAttribute("data-route-b-advisor-scope-tabs-surface")) === "icon-rail" &&
        advisorScopeTabsClass.includes("border-y") &&
        advisorScopeTabsClass.includes("bg-background") &&
        !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(advisorScopeTabsClass) &&
        (await advisorScopeTabs.locator('[data-route-b-advisor-scope-tab-card-free="true"]').count()) === 2,
      `${viewportName} advisor settings scope tabs are a flat icon rail`,
      advisorScopeTabsClass,
    );
    push(
      (await privateScopeTab.getAttribute("aria-pressed")) === "true",
      `${viewportName} stage-map character click switches composer to private scope tab`,
    );
    push(
      (await groupScopeTab.getAttribute("aria-pressed")) === "false",
      `${viewportName} composer group scope tab is not pressed`,
    );
    push(
      (await advisorSettings.locator('select[aria-label="選擇發話範圍"]').count()) === 0,
      `${viewportName} advisor settings removes scope select chrome`,
    );
    push(
      (await addresseeRows.count()) === 1 && (await addresseeRows.locator('[data-route-b-advisor-addressee-row="true"]').count()) >= 2,
      `${viewportName} advisor settings exposes private addressee row selector`,
    );
    push(
      (await addresseeRows.getAttribute("data-route-b-character-selector-rows-card-free")) === "true" &&
        (await addresseeRows.getAttribute("data-route-b-character-selector-rows-surface")) === "row-list" &&
        (await addresseeRows.locator('[data-route-b-character-selector-row="true"]').count()) >= 2 &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test((await addresseeRows.getAttribute("class")) ?? ""),
      `${viewportName} advisor addressee selector is a shared flat row list`,
    );
    push(
      (await selectedAddresseeRow.getAttribute("data-route-b-advisor-addressee-id")) === "character_spouse",
      `${viewportName} stage-map character click selects decision-maker addressee row`,
    );
    push(
      (await advisorSettings.locator('select[aria-label="選擇私聊對象"]').count()) === 0,
      `${viewportName} advisor settings removes private addressee select chrome`,
    );
    push(
      (await stateTargetRows.count()) === 1 && (await stateTargetRows.locator('[data-route-b-advisor-state-target-row="true"]').count()) >= 2,
      `${viewportName} advisor settings exposes state target row selector`,
    );
    push(
      (await stateTargetRows.getAttribute("data-route-b-character-selector-rows-card-free")) === "true" &&
        (await stateTargetRows.getAttribute("data-route-b-character-selector-rows-surface")) === "row-list" &&
        (await stateTargetRows.locator('[data-route-b-character-selector-row="true"]').count()) >= 2 &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test((await stateTargetRows.getAttribute("class")) ?? ""),
      `${viewportName} advisor state target selector is a shared flat row list`,
    );
    push(
      (await selectedStateTargetRow.getAttribute("data-route-b-advisor-state-target-id")) === "character_spouse",
      `${viewportName} stage-map character click syncs state target row`,
    );
    push(
      (await advisorStateNote.count()) === 1 &&
        advisorStateNoteClass.includes("rounded-none") &&
        advisorStateNoteClass.includes("bg-transparent") &&
        advisorStateNoteClass.includes("shadow-none") &&
        !/rounded-(lg|xl|2xl)|bg-paper|bg-card/.test(advisorStateNoteClass),
      `${viewportName} advisor state note is a flat textarea band`,
      advisorStateNoteClass,
    );
    push(
      (await advisorSettings.locator('select[aria-label="選擇狀態更新對象"]').count()) === 0,
      `${viewportName} advisor settings removes state target select chrome`,
    );
    const advisorSettingsBoundary = advisorSettings.locator('[data-route-b-advisor-settings-boundary-copy="advisor"]');
    const advisorSettingsBoundaryText = await advisorSettingsBoundary.innerText({ timeout: 10000 });
    push(
      metricLineValue(advisorSettingsBoundaryText, "需顧問確認") === "需要" &&
        metricLineValue(advisorSettingsBoundaryText, "寫入 CRM 事實") === "不寫入" &&
        !/\b(?:true|false)\b/.test(advisorSettingsBoundaryText) &&
        (await advisorSettingsBoundary.getAttribute("data-requires-confirmation")) === "true" &&
        (await advisorSettingsBoundary.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} advisor settings boundary keeps advisor copy and raw markers`,
    );
    push(!(await hasHorizontalOverflow(page)), `${viewportName} composer settings popover has no horizontal overflow`);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-composer-settings-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "情境注記", exact: true }).click();
    const commentComposer = page.locator('[data-route-b-comment-mode="true"]');
    await commentComposer.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await modeDock.getAttribute("data-route-b-composer-mode")) === "comment" &&
        (await modeTabs.locator('[data-route-b-mode-tab="comment"]').getAttribute("data-route-b-mode-tab-active")) === "true",
      `${viewportName} composer mode active marker switches to comment`,
    );
    push(
      (await commentComposer.getAttribute("data-route-b-comment-card-free")) === "true" &&
        (await commentComposer.getAttribute("data-route-b-comment-surface")) === "inline-flow" &&
        (await commentComposer.getAttribute("data-route-b-comment-annotation-strip")) === "true",
      `${viewportName} comment mode renders card-free annotation strip`,
    );
    push(
      (await commentComposer.locator('[data-route-b-comment-summary-rail="true"]').count()) === 1 &&
        (await commentComposer.locator('[data-route-b-comment-char-count="true"]').count()) === 1,
      `${viewportName} comment composer keeps scope and count in one metadata rail`,
    );
    push(
      (await commentComposer.locator('[class*="rounded-lg"][class*="border"]').count()) === 0 &&
        !((await commentComposer.getAttribute("class")) ?? "").includes("border-y"),
      `${viewportName} comment composer avoids nested card-like controls`,
    );
    const commentModeActions = page.locator('[data-route-b-comment-mode-actions="boundary-only"]');
    await commentModeActions.waitFor({ state: "visible", timeout: 10000 });
    push(
      (await commentModeActions.locator('[data-route-b-comment-provider-guard="true"]').count()) === 1 &&
        (await commentModeActions.locator('[data-route-b-comment-provider-guard-trigger="true"]').count()) === 1 &&
        (await commentModeActions.locator('[data-route-b-composer-action="comment-boundary"]').count()) === 1 &&
        (await modeDock.getByRole("button", { name: "下一回合預覽" }).count()) === 0,
      `${viewportName} comment mode actions collapse to boundary-only proof`,
    );
    const commentProviderGuardTrigger = commentModeActions.locator(
      '[data-route-b-comment-provider-guard-trigger="true"]',
    );
    await commentProviderGuardTrigger.click();
    const commentProviderGuard = page.locator('[data-route-b-comment-provider-guard-popover="true"]');
    await commentProviderGuard.waitFor({ state: "visible", timeout: 10000 });
    const commentProviderGuardText = await commentProviderGuard.innerText({ timeout: 10000 });
    const commentProviderGuardFields = commentProviderGuard.locator('[data-route-b-comment-provider-guard-boundary-copy="advisor"]');
    const commentProviderGuardClass = (await commentProviderGuard.getAttribute("class")) ?? "";
    const commentProviderGuardShadow = await commentProviderGuard.evaluate((element) =>
      window.getComputedStyle(element).getPropertyValue("box-shadow"),
    );
    push(
      metricLineValue(commentProviderGuardText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(commentProviderGuardText, "回覆紀錄") === "未寫入" &&
        metricLineValue(commentProviderGuardText, "需顧問確認") === "需要" &&
        metricLineValue(commentProviderGuardText, "寫入 CRM 事實") === "不寫入" &&
        commentProviderGuardText.includes("注記模式只保存情境與待確認狀態") &&
        commentProviderGuardText.includes("不觸發外部 AI") &&
        commentProviderGuardText.includes("不寫 CRM 確認事實") &&
        !/\b(?:true|false)\b/.test(commentProviderGuardText) &&
        (await commentProviderGuardFields.getAttribute("data-route-b-comment-provider-guard-fields")) === "popover" &&
        (await commentProviderGuardFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await commentProviderGuardFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await commentProviderGuardFields.getAttribute("data-requires-confirmation")) === "true" &&
        (await commentProviderGuardFields.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} comment provider guard proves no provider and no confirmed CRM write`,
    );
    push(
      (await commentProviderGuard.getAttribute("data-route-b-comment-provider-guard-popover-card-free")) === "true" &&
        commentProviderGuardClass.includes("rounded-none") &&
        commentProviderGuardClass.includes("shadow-none") &&
        commentProviderGuardClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(commentProviderGuardShadow) &&
        (await commentProviderGuard.locator('[data-slot="card"]').count()) === 0 &&
        !/rounded-(lg|xl|2xl)|shadow-(?!none)|bg-paper|bg-card/.test(commentProviderGuardClass) &&
        !(await hasElementHorizontalOverflow(commentProviderGuard)),
      `${viewportName} comment provider guard opens as a card-free popover`,
      `${commentProviderGuardClass} shadow=${commentProviderGuardShadow}`,
    );
    const commentProviderGuardHeader = commentProviderGuard.locator(
      '[data-route-b-comment-provider-guard-header="proof-rail"]',
    );
    const commentProviderGuardHeaderClass = (await commentProviderGuardHeader.getAttribute("class")) ?? "";
    const commentProviderGuardHeaderText = await commentProviderGuardHeader.innerText({ timeout: 10000 });
    push(
      (await commentProviderGuardHeader.count()) === 1 &&
        (await commentProviderGuardHeader.getAttribute("data-route-b-comment-provider-guard-header-card-free")) === "true" &&
        commentProviderGuardHeaderClass.includes("border-y") &&
        commentProviderGuardHeaderClass.includes("bg-background") &&
        !/rounded-(?:md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(commentProviderGuardHeaderClass) &&
        commentProviderGuardHeaderText.includes("注記邊界證明") &&
        commentProviderGuardHeaderText.includes("情境注記") &&
        commentProviderGuardHeaderText.includes("不呼叫 AI") &&
        commentProviderGuardHeaderText.includes("不寫 CRM") &&
        !commentProviderGuardHeaderText.includes("注記邊界\nAI 呼叫嘗試") &&
        !(await hasElementHorizontalOverflow(commentProviderGuardHeader)),
      `${viewportName} comment provider guard header is a flat rail`,
      `${commentProviderGuardHeaderClass} text=${commentProviderGuardHeaderText}`,
    );
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-comment-provider-guard-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "注記設定" }).click();
    const commentSettings = page.locator('[data-route-b-composer-settings="comment"]');
    await commentSettings.waitFor({ state: "visible", timeout: 10000 });
    const commentSettingsClass = (await commentSettings.getAttribute("class")) ?? "";
    const commentSettingsShadow = await commentSettings.evaluate((element) => getComputedStyle(element).boxShadow);
    const commentSettingsText = await commentSettings.innerText({ timeout: 10000 });
    const commentSettingsTitleLineCount = (commentSettingsText.match(/(^|\n)注記設定(?=\n|$)/g) ?? []).length;
    const commentSettingsHeader = commentSettings.locator('[data-route-b-comment-settings-header="compact-rail"]');
    await commentSettingsHeader.waitFor({ state: "visible", timeout: 10000 });
    const commentSettingsHeaderClass = (await commentSettingsHeader.getAttribute("class")) ?? "";
    const commentSettingsHeaderText = await commentSettingsHeader.innerText({ timeout: 10000 });
    const commentScopeTabs = commentSettings.getByRole("group", { name: "選擇注記範圍" });
    await commentScopeTabs.waitFor({ state: "visible", timeout: 10000 });
    const commentScopeTabsClass = (await commentScopeTabs.getAttribute("class")) ?? "";
    const commentTargetRows = commentSettings.locator('[data-route-b-comment-target-row-list="true"]');
    await commentTargetRows.waitFor({ state: "visible", timeout: 10000 });
    const selectedCommentTargetRow = commentTargetRows.locator('[data-route-b-comment-target-row="true"][aria-pressed="true"]');
    await selectedCommentTargetRow.waitFor({ state: "visible", timeout: 10000 });
    push(await commentSettings.isVisible(), `${viewportName} comment settings opens scoped controls popover`);
    push(
      commentSettingsText.includes("注記設定") &&
        !commentSettingsText.includes("注記模式只保存情境與待確認狀態") &&
        !commentSettingsText.includes("不觸發外部 AI") &&
        !commentSettingsText.includes("不寫 CRM 確認事實") &&
        commentSettingsTitleLineCount === 1 &&
        !commentSettingsText.includes("注記設定\n注記設定") &&
        !/Comment Settings|Comment mode|Route B comment/i.test(commentSettingsText),
      `${viewportName} comment settings keeps boundary copy in provider popover only`,
      commentSettingsText,
    );
    push(
      (await commentSettingsHeader.count()) === 1 &&
        (await commentSettingsHeader.getAttribute("data-route-b-comment-settings-header-card-free")) === "true" &&
        (await commentSettingsHeader.getAttribute("data-route-b-comment-settings-boundary-copy")) === "provider-popover" &&
        commentSettingsHeaderClass.includes("border-y") &&
        commentSettingsHeaderClass.includes("bg-background") &&
        !/rounded-(?:md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(commentSettingsHeaderClass) &&
        commentSettingsHeaderText.includes("注記設定") &&
        !commentSettingsHeaderText.includes("注記模式只保存情境與待確認狀態") &&
        !commentSettingsHeaderText.includes("不觸發外部 AI") &&
        !commentSettingsHeaderText.includes("不寫 CRM 確認事實") &&
        (await commentSettings.locator("p").filter({ hasText: /^注記設定$/ }).count()) === 0 &&
        !(await hasElementHorizontalOverflow(commentSettingsHeader)),
      `${viewportName} comment settings header is one compact summary rail`,
      `${commentSettingsHeaderClass} text=${commentSettingsHeaderText}`,
    );
    push(
      (await commentSettings.getAttribute("data-route-b-composer-settings-card-free")) === "true" &&
        (await commentSettings.getAttribute("data-route-b-comment-settings-card-free")) === "true" &&
        commentSettingsClass.includes("rounded-none") &&
        commentSettingsClass.includes("shadow-none") &&
        commentSettingsClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(commentSettingsShadow) &&
        (await commentSettings.locator('[data-slot="card"]').count()) === 0 &&
        !/rounded-(lg|xl|2xl|full)|shadow-(?!none)|bg-paper|bg-card/.test(commentSettingsClass) &&
        !(await hasElementHorizontalOverflow(commentSettings)),
      `${viewportName} comment settings popover shell is card-free`,
      `${commentSettingsClass} shadow=${commentSettingsShadow}`,
    );
    push(
      (await commentSettings.getByLabel("選擇注記範圍").count()) === 1 &&
        (await commentSettings.locator('[data-route-b-comment-scope-tabs="true"]').count()) === 1 &&
        (await commentTargetRows.count()) === 1 &&
        (await commentTargetRows.locator('[data-route-b-comment-target-row="true"]').count()) >= 2 &&
        (await commentSettings.locator('[data-route-b-comment-private-target-row-list="true"]').count()) === 1,
      `${viewportName} comment settings keeps annotation controls in one popover`,
    );
    push(
      (await commentScopeTabs.getAttribute("data-route-b-comment-scope-tabs-card-free")) === "true" &&
        (await commentScopeTabs.getAttribute("data-route-b-comment-scope-tabs-surface")) === "icon-rail" &&
        commentScopeTabsClass.includes("border-y") &&
        commentScopeTabsClass.includes("bg-background") &&
        !/rounded-(lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(commentScopeTabsClass) &&
        (await commentScopeTabs.locator('[data-route-b-comment-scope-tab-card-free="true"]').count()) === 2,
      `${viewportName} comment settings scope tabs are a flat icon rail`,
      commentScopeTabsClass,
    );
    push(
      (await selectedCommentTargetRow.getAttribute("data-route-b-comment-target-id")) === "character_spouse",
      `${viewportName} comment settings keeps selected target as decision-maker row`,
    );
    push(
      (await commentTargetRows.getAttribute("data-route-b-character-selector-rows-card-free")) === "true" &&
        (await commentTargetRows.getAttribute("data-route-b-character-selector-rows-surface")) === "row-list" &&
        (await commentTargetRows.locator('[data-route-b-character-selector-row="true"]').count()) >= 2 &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test((await commentTargetRows.getAttribute("class")) ?? ""),
      `${viewportName} comment target selector is a shared flat row list`,
    );
    push(
      (await commentSettings.getByLabel("選擇注記私聊可見對象").count()) === 0,
      `${viewportName} comment settings removes duplicate private target selector`,
    );
    push(
      (await commentSettings.locator('select[aria-label="選擇注記指定人物"]').count()) === 0 &&
        (await commentSettings.locator('select[aria-label="選擇注記對象"]').count()) === 0,
      `${viewportName} comment settings removes target select chrome`,
    );
    const commentSettingsBoundaryText = await commentSettings
      .locator('[data-route-b-comment-settings-boundary="true"]')
      .innerText({ timeout: 10000 });
    const commentSettingsBoundary = commentSettings.locator('[data-route-b-comment-settings-boundary="true"]');
    push(
      metricLineValue(commentSettingsBoundaryText, "需顧問確認") === "需要" &&
        metricLineValue(commentSettingsBoundaryText, "寫入 CRM 事實") === "不寫入" &&
        !/\b(?:true|false)\b|requiresConfirmation|writesConfirmedCrmFact/.test(commentSettingsBoundaryText) &&
        (await commentSettingsBoundary.getAttribute("data-route-b-comment-settings-boundary-copy")) === "advisor" &&
        (await commentSettingsBoundary.getAttribute("data-requires-confirmation")) === "true" &&
        (await commentSettingsBoundary.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} comment settings boundary uses advisor-facing labels`,
    );
    push(!(await hasHorizontalOverflow(page)), `${viewportName} comment settings popover has no horizontal overflow`);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-comment-settings-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");

    const commentText = seededCommentTextsByViewport[viewportName];
    const commentInput = commentComposer.locator('[data-route-b-comment-input="true"]');
    await commentInput.fill(`草稿 ${commentText}`);
    push(
      (await commentInput.inputValue()).includes(commentText),
      `${viewportName} comment composer accepts annotation draft`,
    );
    const uiCommentText = browserCommentTextsByViewport[viewportName];
    await commentInput.fill(uiCommentText);
    const uiCommentResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/theater/route-b/sessions/${createdSessionId}/turns`) &&
        response.request().method() === "POST",
      { timeout: 60000 },
    );
    await commentComposer.locator('[data-route-b-comment-submit="true"]').click();
    const uiCommentResponse = await uiCommentResponsePromise;
    push(
      uiCommentResponse.status() === 201,
      `${viewportName} comment composer saves annotation through the UI without provider action`,
      `status=${uiCommentResponse.status()}`,
    );
    const submittedCommentRow = page.locator('[data-route-b-comment-annotation-row="true"]').filter({ hasText: uiCommentText });
    await submittedCommentRow.waitFor({ state: "visible", timeout: 10000 });
    const submittedCommentRowText = await submittedCommentRow.innerText({ timeout: 10000 });
    push((await commentInput.inputValue()) === "", `${viewportName} comment composer clears after UI save`);
    push(
      submittedCommentRowText.includes("情境注記") &&
        submittedCommentRowText.includes(uiCommentText) &&
        !submittedCommentRowText.includes("【情境注記】"),
      `${viewportName} UI-saved comment renders as annotation row without persistence prefix`,
    );
    push(
      (await submittedCommentRow.getAttribute("data-provider-call-attempted")) === "false" &&
        (await submittedCommentRow.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await submittedCommentRow.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} UI-saved comment row preserves no-provider/no-CRM-write markers`,
    );
    push(!(await hasElementHorizontalOverflow(submittedCommentRow)), `${viewportName} UI-saved comment row has no internal overflow`);
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-comment-submit-${viewportName}.png`),
      fullPage: true,
    });

    const savedCommentRow = page.locator('[data-route-b-comment-annotation-row="true"]').filter({ hasText: commentText });
    await savedCommentRow.waitFor({ state: "visible", timeout: 10000 });
    const savedCommentRowText = await savedCommentRow.innerText({ timeout: 10000 });
    push(
      savedCommentRowText.includes("情境注記") && savedCommentRowText.includes(commentText) && !savedCommentRowText.includes("【情境注記】"),
      `${viewportName} seeded comment renders as annotation row without persistence prefix`,
    );
    push(
      (await savedCommentRow.getAttribute("data-provider-call-attempted")) === "false" &&
        (await savedCommentRow.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await savedCommentRow.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} saved comment row preserves no-provider/no-CRM-write markers`,
    );
    const savedBoundaryTrigger = savedCommentRow.locator('[data-route-b-comment-boundary-popover="true"]');
    push((await savedBoundaryTrigger.count()) === 1, `${viewportName} saved comment row exposes boundary icon popover`);
    await savedBoundaryTrigger.click();
    const savedBoundaryContent = page.locator('[data-route-b-comment-boundary-popover-content="true"]');
    await savedBoundaryContent.waitFor({ state: "visible", timeout: 10000 });
    const savedBoundaryText = await savedBoundaryContent.innerText({ timeout: 10000 });
    const savedBoundaryContentClass = (await savedBoundaryContent.getAttribute("class")) ?? "";
    const savedBoundaryContentShadow = await savedBoundaryContent.evaluate((element) =>
      getComputedStyle(element).boxShadow,
    );
    const savedBoundaryFields = savedBoundaryContent.locator('[data-route-b-comment-boundary-copy="advisor"]');
    push(
        metricLineValue(savedBoundaryText, "AI 呼叫嘗試") === "未嘗試" &&
        metricLineValue(savedBoundaryText, "回覆紀錄") === "未寫入" &&
        metricLineValue(savedBoundaryText, "需顧問確認") === "需要" &&
        metricLineValue(savedBoundaryText, "寫入 CRM 事實") === "不寫入" &&
        !rawBooleanTokenPattern.test(savedBoundaryText) &&
        !/providerCallAttempted|usageLogWritten|writesConfirmedCrmFact/.test(savedBoundaryText) &&
        (await savedBoundaryFields.getAttribute("data-route-b-comment-boundary-fields")) === "popover" &&
        (await savedBoundaryFields.getAttribute("data-provider-call-attempted")) === "false" &&
        (await savedBoundaryFields.getAttribute("data-ai-usage-log-written")) === "false" &&
        (await savedBoundaryFields.getAttribute("data-requires-confirmation")) === "true" &&
        (await savedBoundaryFields.getAttribute("data-writes-confirmed-crm-fact")) === "false",
      `${viewportName} saved comment boundary popover keeps provider and write proof`,
    );
    push(
      (await savedBoundaryContent.getAttribute("data-route-b-comment-boundary-popover-content-card-free")) === "true" &&
        savedBoundaryContentClass.includes("rounded-none") &&
        savedBoundaryContentClass.includes("shadow-none") &&
        savedBoundaryContentClass.includes("ring-0") &&
        hasOnlyZeroBoxShadow(savedBoundaryContentShadow) &&
        (await savedBoundaryContent.locator('[data-slot="card"]').count()) === 0 &&
        !/rounded-(lg|xl|2xl)|shadow-(?!none)|bg-paper|bg-card/.test(savedBoundaryContentClass) &&
        !(await hasElementHorizontalOverflow(savedBoundaryContent)),
      `${viewportName} saved comment boundary popover is card-free`,
      `${savedBoundaryContentClass} shadow=${savedBoundaryContentShadow}`,
    );
    const savedBoundaryHeader = savedBoundaryContent.locator('[data-route-b-comment-boundary-header="proof-rail"]');
    const savedBoundaryHeaderClass = (await savedBoundaryHeader.getAttribute("class")) ?? "";
    const savedBoundaryHeaderText = await savedBoundaryHeader.innerText({ timeout: 10000 });
    push(
      (await savedBoundaryHeader.count()) === 1 &&
        (await savedBoundaryHeader.getAttribute("data-route-b-comment-boundary-header-card-free")) === "true" &&
        savedBoundaryHeaderClass.includes("border-y") &&
        savedBoundaryHeaderClass.includes("bg-background") &&
        !/rounded-(?:md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(savedBoundaryHeaderClass) &&
        savedBoundaryHeaderText.includes("注記邊界證明") &&
        savedBoundaryHeaderText.includes("已存注記") &&
        savedBoundaryHeaderText.includes("不呼叫 AI") &&
        savedBoundaryHeaderText.includes("不寫 CRM") &&
        !savedBoundaryHeaderText.includes("注記邊界\nAI 呼叫嘗試") &&
        !(await hasElementHorizontalOverflow(savedBoundaryHeader)),
      `${viewportName} saved comment boundary header is a flat rail`,
      `${savedBoundaryHeaderClass} text=${savedBoundaryHeaderText}`,
    );
    push(!(await hasElementHorizontalOverflow(savedCommentRow)), `${viewportName} saved comment annotation row has no internal overflow`);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-saved-comment-boundary-${viewportName}.png`),
      fullPage: true,
    });
    await clearPointerState(page);
    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-comment-annotation-${viewportName}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await savedBoundaryContent.waitFor({ state: "hidden", timeout: 10000 });

    await page.getByRole("button", { name: "對話模式" }).click();

    const guardedButton = modeDock.locator('[data-route-b-composer-provider-proof-trigger="true"]');
    await guardedButton.focus();
    push(
      (await guardedButton.count()) === 1 &&
        (await guardedButton.evaluate((element) => document.activeElement === element)) &&
        !(await guardedButton.isDisabled()) &&
        (await guardedButton.getAttribute("data-route-b-composer-action-surface")) === "proof-popover",
      `${viewportName} provider proof action is focusable popover trigger`,
    );
    await guardedButton.press("Enter");
    const keyboardProviderProofPopover = page.locator('[data-route-b-composer-provider-proof-popover="true"]');
    await keyboardProviderProofPopover.waitFor({ state: "visible", timeout: 10000 });
    push(
      metricLineValue(await keyboardProviderProofPopover.innerText({ timeout: 10000 }), "寫入 CRM 事實") === "不寫入",
      `${viewportName} provider proof popover opens from keyboard without CRM write`,
    );
    await page.keyboard.press("Escape");
    await keyboardProviderProofPopover.waitFor({ state: "hidden", timeout: 10000 });
    push(
      await guardedButton.evaluate((element) => document.activeElement === element),
      `${viewportName} provider proof popover returns focus to trigger`,
    );

    const bodyText = await page.locator("body").innerText();
    pushNoPrivateSentinel(bodyText, `${viewportName} stage text has no private sentinel`);
    await page.waitForTimeout(200);

    await page.screenshot({
      path: resolve(screenshotDir, `route-b-session-stage-${viewportName}.png`),
      fullPage: true,
    });
  } finally {
    await context.close();
  }
}

async function hasHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

async function hasElementHorizontalOverflow(locator) {
  return locator.evaluate((element) => element.scrollWidth > element.clientWidth + 1);
}

async function firstVisibleLocator(locator) {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    const candidate = locator.nth(index);
    if (await candidate.isVisible()) return candidate;
  }
  return null;
}

async function assertRouteBFlatSelectorRowList(rowList, rowSelector, activeSelector, label) {
  await rowList.waitFor({ state: "visible", timeout: 10000 });
  const rowListClass = (await rowList.getAttribute("class")) ?? "";
  const rowListSurface =
    (await rowList.getAttribute("data-route-b-feedback-perspective-selector-surface")) ??
    (await rowList.getAttribute("data-route-b-feedback-red-line-selector-surface")) ??
    (await rowList.getAttribute("data-route-b-compliance-candidate-selector-surface")) ??
    (await rowList.getAttribute("data-route-b-feedback-perspective-row-list-surface")) ??
    (await rowList.getAttribute("data-route-b-feedback-red-line-row-list-surface")) ??
    (await rowList.getAttribute("data-route-b-compliance-candidate-row-list-surface"));
  const rows = rowList.locator(rowSelector);
  const rowCount = await rows.count();
  const activeCount = await rowList.locator(activeSelector).count();
  const rowClasses = await rows.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("class") ?? ""));

  push(
    rowListSurface === "row-list" &&
      rowListClass.includes("divide-y") &&
      rowListClass.includes("border-y") &&
      rowListClass.includes("bg-background") &&
      !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card/.test(rowListClass),
    `${label} is a shared flat row list`,
    `${rowListSurface ?? "missing"} ${rowListClass}`,
  );
  push(rowCount >= 1, `${label} renders selectable rows`, `count=${rowCount}`);
  push(activeCount === 1, `${label} keeps exactly one active row`, `active=${activeCount}`);
  push(
    rowClasses.every(
      (className) =>
        className.includes("w-full") &&
        className.includes("text-left") &&
        !/rounded-(md|lg|xl|2xl|full)|shadow-|bg-paper|bg-card|\binline-flex\b|px-3|py-1\.5/.test(className),
    ),
    `${label} rows avoid pill tab chrome`,
    rowClasses.join(" | "),
  );
  push(
    (await rowList.locator('[data-slot="card"], [class*="rounded-lg"][class*="border"], [class*="rounded-full"][class*="border"]').count()) ===
      0,
    `${label} avoids card and pill clusters`,
  );
  push(!(await hasElementHorizontalOverflow(rowList)), `${label} row list has no internal horizontal overflow`);
}

async function assertRouteBStageHeaderRail(page, viewportName) {
  const stageHeader = page.locator('[data-route-b-stage-header="true"]');
  await stageHeader.waitFor({ state: "visible", timeout: 10000 });
  const stageHeaderClass = (await stageHeader.getAttribute("class")) ?? "";
  push(
    (await stageHeader.getAttribute("data-route-b-stage-header-card-free")) === "true" &&
      (await stageHeader.getAttribute("data-route-b-stage-header-density")) === "compact-mobile" &&
      stageHeaderClass.includes("border-b") &&
      !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(stageHeaderClass),
    `${viewportName} stage header declares card-free compact shell`,
    stageHeaderClass,
  );

  const headerRail = stageHeader.locator('[data-route-b-stage-header-rail="true"]');
  await headerRail.waitFor({ state: "visible", timeout: 10000 });
  const headerRailClass = (await headerRail.getAttribute("class")) ?? "";
  const headerRailText = await headerRail.innerText({ timeout: 10000 });
  const summaryTrigger = headerRail.locator('[data-route-b-stage-header-summary-trigger="true"]');
  const providerState = await summaryTrigger.getAttribute("data-route-b-stage-header-provider");
  const providerCopy = await summaryTrigger.getAttribute("data-route-b-stage-header-provider-copy");
  push(
    headerRailClass.includes("border-y") &&
      headerRailClass.includes("bg-background") &&
      (await headerRail.getAttribute("data-route-b-stage-header-rail-density")) === "compact-mobile" &&
      headerRailText.includes("舞台模式") &&
      /\d+\s*角色/.test(headerRailText) &&
      !headerRailText.includes("AI 回覆保護中") &&
      !headerRailText.includes("回覆保護中") &&
      !headerRailText.includes("guarded-disabled") &&
      !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(headerRailClass),
    `${viewportName} stage header metadata is a compact flat rail`,
    headerRailClass,
  );
  push(
    providerState === "guarded-disabled" && providerCopy === "popover-only",
    `${viewportName} stage header keeps raw provider state on the summary trigger`,
  );
  push(
    !/AI 回覆|回覆保護中|guarded-disabled/.test(headerRailText),
    `${viewportName} stage header keeps provider state out of the visible rail`,
    headerRailText,
  );
  push(
    (await stageHeader.locator('[data-slot="badge"], .group\\/badge').count()) === 0,
    `${viewportName} stage header removes visible badge chips`,
  );
  await summaryTrigger.click();
  const summaryPopover = page.locator('[data-route-b-stage-header-summary-popover="true"]');
  await summaryPopover.waitFor({ state: "visible", timeout: 10000 });
  const summaryPopoverClass = (await summaryPopover.getAttribute("class")) ?? "";
  const summaryPopoverText = await summaryPopover.innerText({ timeout: 10000 });
  const summaryTitle = summaryPopover.locator('[data-route-b-stage-header-summary-title-copy="advisor"]');
  await summaryTitle.waitFor({ state: "visible", timeout: 10000 });
  const summaryTitleText = await summaryTitle.innerText({ timeout: 10000 });
  push(
    (await summaryPopover.getAttribute("data-route-b-stage-header-summary-popover-card-free")) === "true" &&
      summaryPopoverClass.includes("rounded-none") &&
      summaryPopoverClass.includes("shadow-none") &&
      summaryPopoverText.includes("角色") &&
      summaryPopoverText.includes("關係") &&
      summaryPopoverText.includes("狀態") &&
      summaryPopoverText.includes("會議") &&
      summaryPopoverText.includes("人物欄位") &&
      summaryPopoverText.includes("線索") &&
      !summaryPopoverText.includes("guarded-disabled") &&
      summaryPopoverText.includes("不呼叫外部 AI"),
    `${viewportName} stage header summary popover is card-free`,
    summaryPopoverClass,
  );
  push(
    summaryTitleText.includes("AI 回覆保護中") && !summaryTitleText.includes("guarded-disabled"),
    `${viewportName} stage header summary uses advisor provider copy`,
    summaryTitleText,
  );
  const summaryMetricRailWrapper = summaryPopover.locator('[data-route-b-stage-header-summary-metrics="inline-rail"]');
  await summaryMetricRailWrapper.waitFor({ state: "visible", timeout: 10000 });
  push(
    (await summaryMetricRailWrapper.getAttribute("data-route-b-stage-header-summary-metrics-card-free")) === "true" &&
      (await summaryMetricRailWrapper.locator('[data-route-b-inline-metrics="true"]').count()) === 1,
    `${viewportName} stage header summary uses one inline metric rail`,
  );
  push(
    (await summaryPopover.locator('[class*="grid-cols-3"]').count()) === 0,
    `${viewportName} stage header summary removes mini metric grids`,
  );
  push(
    !(await hasElementHorizontalOverflow(summaryMetricRailWrapper)),
    `${viewportName} stage header summary metric rail has no internal horizontal overflow`,
  );
  push(!(await hasHorizontalOverflow(page)), `${viewportName} stage header summary has no horizontal overflow`);
  await clearPointerState(page);
  await page.screenshot({
    path: resolve(screenshotDir, `route-b-session-stage-header-summary-${viewportName}.png`),
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await summaryPopover.waitFor({ state: "hidden", timeout: 10000 });
}

async function assertRelationshipStageMapSurface(page, viewportName) {
  const stageGraph = page.locator('[data-route-b-stage-graph="relationship-map"]');
  await stageGraph.waitFor({ state: "visible", timeout: 10000 });
  const stageGraphClass = (await stageGraph.getAttribute("class")) ?? "";
  push(
    (await stageGraph.getAttribute("data-route-b-stage-graph-card-free")) === "true" &&
      (await stageGraph.getAttribute("data-provider-call-attempted")) === "false" &&
      (await stageGraph.getAttribute("data-ai-usage-log-written")) === "false" &&
      (await stageGraph.getAttribute("data-writes-confirmed-crm-fact")) === "false" &&
      !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(stageGraphClass),
    `${viewportName} relationship stage graph declares card-free no-provider surface`,
    stageGraphClass,
  );

  const visibleStageMap = await firstVisibleLocator(stageGraph.locator('[data-route-b-stage-map-card-free="true"]'));
  push(Boolean(visibleStageMap), `${viewportName} relationship stage graph exposes one visible card-free map`);
  if (visibleStageMap) {
    const visibleStageMapClass = (await visibleStageMap.getAttribute("class")) ?? "";
    const visibleMapType = (await visibleStageMap.getAttribute("data-route-b-stage-map")) ?? "";
    push(
      ["desktop", "mobile-stack"].includes(visibleMapType) &&
        visibleStageMapClass.includes("border-y") &&
        visibleStageMapClass.includes("bg-background") &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(visibleStageMapClass),
      `${viewportName} relationship stage graph visible map is a flat band`,
      `${visibleMapType} ${visibleStageMapClass}`,
    );
  }

  const stagePeople = stageGraph.locator('[data-route-b-stage-person-card-free="true"]');
  const stagePeopleCount = await stagePeople.count();
  push(stagePeopleCount >= 2, `${viewportName} relationship stage graph renders card-free person rows`, `count=${stagePeopleCount}`);
  for (let index = 0; index < stagePeopleCount; index += 1) {
    const stagePerson = stagePeople.nth(index);
    const personId = await stagePerson.getAttribute("data-route-b-stage-person");
    const personClass = (await stagePerson.getAttribute("class")) ?? "";
    const hasCounts =
      (await stagePerson.getAttribute("data-route-b-fact-count")) !== null &&
      (await stagePerson.getAttribute("data-route-b-inference-count")) !== null &&
      (await stagePerson.getAttribute("data-route-b-unknown-count")) !== null &&
      (await stagePerson.getAttribute("data-route-b-state-patch-count")) !== null;
    push(
      Boolean(personId) &&
        hasCounts &&
        (await stagePerson.getAttribute("data-route-b-stage-person-metrics-mode")) === "popover" &&
        (await stagePerson.locator(`[data-route-b-private-chat-target="${personId}"]`).count()) === 1 &&
        !/rounded-(lg|xl|2xl)|shadow-|bg-paper|bg-card/.test(personClass),
      `${viewportName} relationship stage graph person row preserves target and count attrs in popover mode`,
      `${personId ?? "missing"} ${personClass}`,
    );
    push(
      (await stagePerson.locator('[aria-label$="證據數量"]').count()) === 0,
      `${viewportName} relationship stage graph person row hides inline metric chrome`,
    );
  }

  push(
    (await stageGraph.locator('[class*="rounded-lg"][class*="border"], [class*="rounded-xl"], [class*="shadow-"], [class*="bg-card"], [class*="bg-paper"], [data-slot="card"]').count()) ===
      0,
    `${viewportName} relationship stage graph avoids card-like shells`,
  );
  push(!(await hasElementHorizontalOverflow(stageGraph)), `${viewportName} relationship stage graph has no internal horizontal overflow`);
  await clearPointerState(page);
  await page.screenshot({
    path: resolve(screenshotDir, `route-b-session-stage-relationship-map-${viewportName}.png`),
    fullPage: true,
  });

  const detailTrigger = await firstVisibleLocator(stageGraph.locator('[data-route-b-stage-person-detail-trigger="true"]'));
  push(Boolean(detailTrigger), `${viewportName} relationship stage graph exposes person detail popover trigger`);
  if (detailTrigger) {
    await detailTrigger.click();
    const detailPopover = page.locator('[data-route-b-stage-person-detail-popover="true"]');
    await detailPopover.waitFor({ state: "visible", timeout: 10000 });
    const detailPopoverClass = (await detailPopover.getAttribute("class")) ?? "";
    const detailPopoverText = await detailPopover.innerText({ timeout: 10000 });
    push(
      (await detailPopover.getAttribute("data-route-b-stage-person-detail-popover-card-free")) === "true" &&
        detailPopoverClass.includes("rounded-none") &&
        detailPopoverClass.includes("shadow-none") &&
        detailPopoverText.includes("已知") &&
        detailPopoverText.includes("推論") &&
        detailPopoverText.includes("未知") &&
        detailPopoverText.includes("狀態") &&
        detailPopoverText.includes("不呼叫") &&
        (await detailPopover.locator('[data-route-b-stage-person-detail-rail="true"]').count()) === 1 &&
        (await detailPopover.locator('[data-route-b-stage-person-detail-boundary="true"]').count()) === 1,
      `${viewportName} relationship stage graph person detail popover is card-free`,
      detailPopoverClass,
    );
    push(
      (await detailPopover.locator("dl, dt, dd").count()) === 0,
      `${viewportName} relationship stage graph person detail avoids table-like definition list`,
    );
    await page.keyboard.press("Escape");
    await detailPopover.waitFor({ state: "hidden", timeout: 10000 });
  }
}

async function openStageView(page, view) {
  const workspace = page.locator('[data-route-b-stage-workspace="single-surface"]');
  await workspace.waitFor({ state: "visible", timeout: 10000 });
  if ((await workspace.getAttribute("data-route-b-stage-experience-active")) === view) return;

  const tab = page.locator(`[data-route-b-stage-view-tab="${view}"]`);
  push((await tab.count()) === 1, `stage experience exposes ${view} tab`);
  await tab.click();
  await page
    .locator(`[data-route-b-stage-experience-panel="${view}"]`)
    .waitFor({ state: "visible", timeout: 10000 });
  push(
    (await workspace.getAttribute("data-route-b-stage-experience-active")) === view,
    `stage experience switches to ${view}`,
  );
}

function metricLineValue(text, label) {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const labelIndex = lines.indexOf(label);
  return labelIndex === -1 ? "" : (lines[labelIndex + 1] ?? "");
}

async function assertStageWorkspaceSurface(page, viewportName) {
  const stageWorkspace = page.locator('[data-route-b-stage-workspace="single-surface"]');
  await stageWorkspace.waitFor({ state: "visible", timeout: 10000 });
  const workspaceClass = await stageWorkspace.getAttribute("class");
  const stageExperienceHeader = stageWorkspace.locator('[data-route-b-stage-experience-header="true"]');
  const stageCommandRail = stageWorkspace.locator('[data-route-b-stage-command-rail="true"]');
  const stageCommandActions = stageWorkspace.locator('[data-route-b-stage-command-actions="true"]');
  const stageViewTabs = stageWorkspace.locator('[data-route-b-stage-view-tabs="true"]');
  const activePanels = stageWorkspace.locator('[data-route-b-stage-experience-panel]');
  push((await stageWorkspace.count()) === 1, `${viewportName} stage workspace renders one shell`);
  push(
    (await stageWorkspace.getAttribute("data-route-b-stage-workspace-card-free")) === "true" &&
      (await stageWorkspace.getAttribute("data-route-b-stage-workspace-surface")) === "stage-band" &&
      (await stageWorkspace.getAttribute("data-route-b-stage-experience")) === "single-tabs",
    `${viewportName} stage workspace declares card-free single-tab surface`,
  );
  push(
    (await stageExperienceHeader.count()) === 1 &&
      (await stageExperienceHeader.getAttribute("data-route-b-stage-experience-header-card-free")) === "true" &&
      (await stageExperienceHeader.getAttribute("data-route-b-stage-experience-header-density")) === "mobile-command-rail" &&
      (await stageCommandRail.count()) === 1,
    `${viewportName} stage workspace uses one mobile command rail`,
  );
  push(
    !(await hasElementHorizontalOverflow(stageExperienceHeader)),
    `${viewportName} stage workspace command rail has no horizontal overflow`,
  );
  push(
    (await stageViewTabs.count()) === 1 &&
      (await stageViewTabs.getAttribute("data-route-b-stage-view-tabs-card-free")) === "true" &&
      (await stageViewTabs.getAttribute("data-route-b-stage-view-tabs-surface")) === "icon-rail" &&
      (await stageViewTabs.locator("[data-route-b-stage-view-tab]").count()) === 2,
    `${viewportName} stage workspace uses one chat/map icon tab rail`,
  );
  push(
    (await stageCommandActions.count()) === 1 &&
      (await stageCommandActions.locator("button").count()) === 4 &&
      !(await hasElementHorizontalOverflow(stageCommandActions)),
    `${viewportName} stage workspace command rail keeps four compact tool actions`,
  );
  push(
    (await activePanels.count()) === 1 &&
      ["chat", "map"].includes((await activePanels.getAttribute("data-route-b-stage-experience-panel")) ?? ""),
    `${viewportName} stage workspace renders one active experience panel`,
  );
  push(
    (await stageWorkspace.locator('[data-slot="card"]').count()) === 0,
    `${viewportName} stage workspace avoids data-slot card surfaces`,
  );
  push(
    Boolean(workspaceClass?.includes("border-y")) &&
      !workspaceClass?.includes("rounded-xl") &&
      !workspaceClass?.includes("shadow"),
    `${viewportName} stage workspace uses border-y band instead of card shell`,
  );
  push(!(await hasElementHorizontalOverflow(stageWorkspace)), `${viewportName} stage workspace has no internal horizontal overflow`);
}

function hasNoRawSourceIdentifiers(text) {
  return !/route_b_family_profile_|stageFieldId|sourceReferenceId|rawProviderPayload|rawPrivateTranscript|providerPayload|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(
    text,
  );
}

function hasOnlyZeroBoxShadow(value) {
  if (!value || value === "none") return true;
  const lengths = [...value.matchAll(/-?\d*\.?\d+px/g)].map((match) => Number(match[0].replace("px", "")));
  return lengths.length > 0 && lengths.every((length) => Math.abs(length) < 0.001);
}

async function clearPointerState(page) {
  await page.mouse.move(8, 8);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.waitForTimeout(150);
}

async function memberPost(path, body) {
  return postJson(path, body, {
    "x-asai-demo-user-email": demoMemberEmail,
  });
}

async function memberGet(path) {
  return getJson(path, {
    "x-asai-demo-user-email": demoMemberEmail,
  });
}

async function managerGet(path) {
  return getJson(path, {
    "x-asai-demo-user-email": demoManagerEmail,
  });
}

async function postJson(path, body, headers = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });

  return {
    status: response.status,
    body: await readJson(response),
  };
}

async function getJson(path, headers = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "GET",
    headers,
  });

  return {
    status: response.status,
    body: await readJson(response),
  };
}

async function countTheaterUsageLogs() {
  if (!db) return null;
  const result = await db.query("SELECT COUNT(*)::int AS count FROM ai_usage_logs WHERE module = 'THEATER'");
  return Number(result.rows[0]?.count ?? 0);
}

async function readJson(response) {
  return response.json().catch(() => null);
}

function pushNoPrivateSentinel(text, label) {
  push(
    !text.includes("@") &&
      !/(^|\D)09\d{8}(\D|$)/.test(text) &&
      !["rawPayload", "providerPayload", "authorization", "cookie", "secret", "token", "otp", "payment"].some((key) =>
        text.toLowerCase().includes(key.toLowerCase()),
      ),
    label,
  );
}

function pushNoApiSeedPayloadSentinel(text, label) {
  push(
    !text.includes("@") &&
      !/(^|\D)09\d{8}(\D|$)/.test(text) &&
      !/"(?:rawPayload|providerPayload|authorization|cookie|secret|token|otp|payment)"\s*:/.test(text),
    label,
  );
}

function push(condition, label, detail = "") {
  checks.push({ status: condition ? "pass" : "fail", label, detail });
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
