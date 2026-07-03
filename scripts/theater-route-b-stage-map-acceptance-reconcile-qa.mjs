#!/usr/bin/env node
import { readFileSync } from "node:fs";

const files = {
  acc: "docs/08_acceptance-and-qa/ACC-006_interview-theater-dual-agent-acceptance-framework-v1.0.md",
  packageJson: "package.json",
  page: "src/app/(dashboard)/theater/[sessionId]/page.tsx",
  pln: "docs/05_execution-plans/PLN-015_interview-theater-dual-agent-batch-tasks-v1.0.md",
  report: "docs/2_agent-input/generated/agent-loop/reports/2026-06-21_lv3-ita-003f-route-b-stage-map.md",
  sessionUiQa: "scripts/theater-route-b-session-ui-qa.mjs",
  stageGraph: "src/components/theater/route-b-stage-graph.tsx",
};

const source = Object.fromEntries(
  Object.entries(files).map(([key, path]) => [key, readFileSync(path, "utf8")]),
);
const checks = [];

checkAccStageMapSection();
checkPackageCommand();
checkStageMapSourceMarkers();
checkSessionUiProofCommand();
checkOwnerEvidence();

for (const check of checks) {
  const icon = check.status === "pass" ? "PASS" : "FAIL";
  console.log(`${icon} ${check.label}${check.detail ? ` — ${check.detail}` : ""}`);
}

if (checks.some((check) => check.status === "fail")) {
  process.exitCode = 1;
}

function checkAccStageMapSection() {
  const section = extractSection(
    source.acc,
    "### 5.1 Route B relationship-graph stage map acceptance",
    "### 5.2 Route B runtime preflight acceptance",
  );
  const checklistLines = [...section.matchAll(/^- \[([ x])\] /gm)].map((match) => match[0]);

  push(checklistLines.length === 12, "ACC-006 stage-map checklist keeps 12 acceptance items", `count=${checklistLines.length}`);
  push(!checklistLines.some((line) => line.startsWith("- [ ]")), "ACC-006 stage-map checklist is reconciled to complete");
  push(
    section.includes("Evidence（2026-06-23 LV3-ROUTE-B-STAGE-MAP-ACCEPTANCE-RECONCILE-001）") &&
      section.includes("DEMO_QA_BASE_URL=http://localhost:3000 pnpm theater:route-b-session-ui-qa") &&
      section.includes("pnpm theater:route-b-stage-map-acceptance-reconcile-qa"),
    "ACC-006 records stage-map evidence and reconciliation command",
  );
}

function checkPackageCommand() {
  push(
    source.packageJson.includes('"theater:route-b-stage-map-acceptance-reconcile-qa"') &&
      source.packageJson.includes("scripts/theater-route-b-stage-map-acceptance-reconcile-qa.mjs"),
    "package.json exposes reconciliation proof command",
  );
}

function checkStageMapSourceMarkers() {
  const requiredPageMarkers = [
    "function RouteBRelationshipStageMap",
    "RouteBStageGraph",
    "Relationship Stage Map",
    "客戶關係舞台",
    "data-route-b-stage-header=\"true\"",
    "data-route-b-stage-header-card-free=\"true\"",
    "data-route-b-stage-header-rail=\"true\"",
    "data-route-b-stage-header-summary-popover=\"true\"",
    "data-route-b-stage-header-summary-popover-card-free=\"true\"",
    "data-route-b-stage-workspace=\"single-surface\"",
    "data-route-b-stage-lane-browser=\"true\"",
    "data-route-b-stage-lane={stageLane.toLowerCase()}",
    "data-route-b-stage-lane-tabs=\"true\"",
    "data-route-b-stage-lane-panel=\"group\"",
    "data-route-b-stage-lane-panel=\"private\"",
    "data-route-b-advanced-tabs=\"true\"",
    "data-route-b-advanced-tab-rail-card-free=\"true\"",
    "data-route-b-advanced-provider-strip=\"true\"",
    "data-route-b-advanced-provider-strip-card-free=\"true\"",
    "data-route-b-advanced-provider-actions=\"icon-rail\"",
    "data-route-b-advanced-provider-proof-popover=\"true\"",
    "data-route-b-source-browser=\"true\"",
    "data-route-b-source-browser-card-free=\"true\"",
    "data-route-b-source-browser-empty-card-free=\"true\"",
    "data-route-b-source-browser-active={selectedSource.id}",
    "data-route-b-meeting-signal-source-types=\"true\"",
    "data-route-b-meeting-signal-row-list=\"true\"",
    "data-route-b-meeting-signal-row=\"true\"",
    "data-route-b-family-profile-row-list=\"true\"",
    "data-route-b-family-profile-row=\"true\"",
    "data-route-b-edge-shadow-row-list=\"true\"",
    "data-route-b-edge-shadow-row=\"true\"",
    "data-route-b-review-browser=\"true\"",
    "data-route-b-review-browser-card-free=\"true\"",
    "data-route-b-review-browser-active={selectedView.id}",
    "data-route-b-review-tabs=\"true\"",
    "data-route-b-review-tabs-card-free=\"true\"",
    "data-route-b-review-tabs-surface=\"icon-rail\"",
    "data-route-b-review-tab-card-free=\"true\"",
    "data-route-b-feedback-inner-browser=\"true\"",
    "data-route-b-feedback-inner-browser-active={selectedFeedbackView.id}",
    "data-route-b-feedback-toolbar=\"icon-rail\"",
    "data-route-b-feedback-toolbar-card-free=\"true\"",
    "data-route-b-feedback-toolbar-action=\"read\"",
    "data-route-b-feedback-toolbar-action=\"generate\"",
    "data-route-b-feedback-inner-tabs=\"true\"",
    "data-route-b-feedback-inner-tabs-card-free=\"true\"",
    "data-route-b-feedback-inner-tabs-surface=\"icon-rail\"",
    "data-route-b-feedback-inner-tab-card-free=\"true\"",
    "data-route-b-feedback-perspective-selector=\"true\"",
    "data-route-b-feedback-perspective-selector-surface=\"row-list\"",
    "data-route-b-feedback-perspective-row-list-card-free=\"true\"",
    "data-route-b-feedback-perspective-row-list-surface=\"row-list\"",
    "data-route-b-feedback-perspective-row=\"true\"",
    "data-route-b-feedback-perspective-row-active={String(isActive)}",
    "data-route-b-feedback-perspective-detail-card-free=\"true\"",
    "data-route-b-feedback-perspective-evidence-rail=\"true\"",
    "data-route-b-feedback-detail-evidence-card-free=\"true\"",
    "data-route-b-feedback-red-line-selector=\"true\"",
    "data-route-b-feedback-red-line-selector-surface=\"row-list\"",
    "data-route-b-feedback-red-line-row-list-card-free=\"true\"",
    "data-route-b-feedback-red-line-row-list-surface=\"row-list\"",
    "data-route-b-feedback-red-line-row=\"true\"",
    "data-route-b-feedback-red-line-row-active={String(isActive)}",
    "data-route-b-feedback-red-line-detail-card-free=\"true\"",
    "data-route-b-feedback-red-line-detail-status-rail=\"true\"",
    "data-route-b-feedback-detail-status-card-free=\"true\"",
    "data-route-b-compliance-inner-browser=\"true\"",
    "data-route-b-compliance-inner-browser-active={selectedComplianceView.id}",
    "data-route-b-compliance-toolbar=\"icon-rail\"",
    "data-route-b-compliance-toolbar-card-free=\"true\"",
    "data-route-b-compliance-toolbar-action=\"read\"",
    "data-route-b-compliance-inner-tabs=\"true\"",
    "data-route-b-compliance-inner-tabs-card-free=\"true\"",
    "data-route-b-compliance-inner-tabs-surface=\"icon-rail\"",
    "data-route-b-compliance-inner-tab-card-free=\"true\"",
    "data-route-b-compliance-candidate-selector=\"true\"",
    "data-route-b-compliance-candidate-selector-surface=\"row-list\"",
    "data-route-b-compliance-candidate-row-list-card-free=\"true\"",
    "data-route-b-compliance-candidate-row-list-surface=\"row-list\"",
    "data-route-b-compliance-candidate-row=\"true\"",
    "data-route-b-compliance-candidate-row-active={String(isActive)}",
    "data-route-b-compliance-candidate-detail-card-free=\"true\"",
    "data-route-b-compliance-candidate-status-rail=\"true\"",
    "data-route-b-compliance-detail-status-card-free=\"true\"",
    "data-route-b-compliance-candidate-evidence-row-list=\"true\"",
    "data-route-b-compliance-detail-evidence-card-free=\"true\"",
    "data-route-b-compliance-candidate-evidence-row=\"true\"",
    "function RouteBInlineMetricRail",
    "data-route-b-inline-metrics=\"true\"",
    "data-route-b-red-line-browser=\"true\"",
    "data-route-b-red-line-browser-active={selectedWarning?.id ?? \"empty\"}",
    "data-route-b-red-line-action-popover=\"true\"",
    "data-route-b-red-line-action-popover-content=\"true\"",
    "data-route-b-context-browser=\"true\"",
    "data-route-b-context-browser-card-free=\"true\"",
    "data-route-b-context-browser-active={selectedContext.id}",
    "data-route-b-next-turn-browser=\"true\"",
    "data-route-b-next-turn-browser-card-free=\"true\"",
    "data-route-b-next-turn-browser-active={selectedView.id}",
    "data-route-b-next-turn-provider-command-rail=\"true\"",
    "data-route-b-next-turn-provider-action=\"generate\"",
    "data-route-b-next-turn-provider-action=\"append\"",
    "data-route-b-next-turn-provider-proof-popover=\"true\"",
    "function RouteBRelationshipEvidencePopover",
    "function RouteBCharacterRow",
    "data-route-b-character-popover=\"true\"",
    "data-route-b-character-row-list=\"true\"",
    "data-route-b-character-row=\"true\"",
    "data-route-b-relationship-evidence-popover=\"true\"",
    "data-route-b-relationship-evidence-row-list=\"true\"",
    "data-route-b-relationship-evidence-row=\"true\"",
    "function RouteBProviderProofPopover",
    "data-route-b-provider-proof-trigger=\"true\"",
    "data-route-b-provider-proof-popover-card-free=\"true\"",
    "label=\"providerCallAttempted\" value={String(provider.callAttempted)}",
    "label=\"usageLogWritten\" value={String(provider.usageLogWritten)}",
    "label=\"requiresConfirmation\" value=\"true\"",
    "label=\"writesConfirmedCrmFact\" value=\"false\"",
    "關係證據",
    "factStatus",
    "visibilityScope",
    "選擇 Route B 發話範圍",
    "選擇 Route B 私聊對象",
    "選擇 Route B 狀態更新對象",
    "data-route-b-composer-settings=\"advisor\"",
    "data-route-b-composer-settings-card-free=\"true\"",
    "data-route-b-composer-settings-trigger=\"advisor\"",
    "data-route-b-advisor-settings-card-free=\"true\"",
    "data-route-b-advisor-scope-tabs-card-free=\"true\"",
    "data-route-b-advisor-scope-tabs-surface=\"icon-rail\"",
    "data-route-b-advisor-scope-tab-card-free=\"true\"",
    "data-route-b-character-selector-rows-card-free=\"true\"",
    "data-route-b-character-selector-rows-surface=\"row-list\"",
    "data-route-b-character-selector-row=\"true\"",
    "data-route-b-advisor-state-note-card-free=\"true\"",
    "Route B 發話設定",
    "data-route-b-composer-dock=\"true\"",
    "data-route-b-mode-dock=\"true\"",
    "data-route-b-mode-dock-card-free=\"true\"",
    "data-route-b-mode-tabs=\"true\"",
    "data-route-b-mode-tabs-card-free=\"true\"",
    "data-route-b-mode-tabs-surface=\"icon-rail\"",
    "function RouteBModeIconButton",
    "data-route-b-mode-button-card-free=\"true\"",
    "data-route-b-mode-tab={tabId}",
    "data-route-b-mode-tab-active={tabId ? String(active) : undefined}",
    "data-route-b-composer-actions=\"true\"",
    "data-route-b-composer-actions-card-free=\"true\"",
    "data-route-b-composer-actions-surface=\"icon-rail\"",
    "data-route-b-composer-action=\"next-turn-preview\"",
    "data-route-b-composer-action=\"provider-proof-locked\"",
    "data-route-b-composer-action=\"comment-boundary\"",
    "data-route-b-next-turn-popover-card-free=\"true\"",
    "data-route-b-game-chat-hud=\"true\"",
    "data-route-b-comment-mode=\"true\"",
    "data-route-b-composer-settings=\"comment\"",
    "data-route-b-composer-settings-card-free=\"true\"",
    "data-route-b-composer-settings-trigger=\"comment\"",
    "data-route-b-comment-settings-card-free=\"true\"",
    "data-route-b-comment-scope-tabs-card-free=\"true\"",
    "data-route-b-comment-scope-tabs-surface=\"icon-rail\"",
    "data-route-b-comment-scope-tab-card-free=\"true\"",
    "Route B comment 設定",
    "選擇 Route B comment 注記範圍",
    "保存 Route B 情境注記",
    "data-route-b-comment-turn",
    "Comment mode 只保存情境與待確認狀態",
  ];

  for (const marker of requiredPageMarkers) {
    push(source.page.includes(marker), `theater session source includes marker: ${marker}`);
  }

  const requiredStageGraphMarkers = [
    "export function RouteBStageGraph",
    "function StageNode",
    "aria-label={`與 ${character.displayName} 私聊`}",
    "data-route-b-stage-graph=\"relationship-map\"",
    "data-route-b-stage-graph-card-free=\"true\"",
    "data-route-b-stage-map=\"desktop\"",
    "data-route-b-stage-map=\"mobile-stack\"",
    "data-route-b-stage-map-card-free=\"true\"",
    "data-route-b-stage-person={character.id}",
    "data-route-b-stage-person-card-free=\"true\"",
    "data-route-b-stage-person-metrics-mode=\"popover\"",
    "data-route-b-stage-person-detail-popover=\"true\"",
    "data-route-b-private-chat-target={character.id}",
    "data-route-b-fact-count={character.knownCount}",
    "data-route-b-inference-count={character.inferenceCount}",
    "data-route-b-unknown-count={character.unknownCount}",
    "data-route-b-state-patch-count={character.statePatchCount}",
    "data-provider-call-attempted=\"false\"",
    "data-ai-usage-log-written=\"false\"",
    "data-writes-confirmed-crm-fact=\"false\"",
    "aria-label=\"客戶關係舞台地圖\"",
    "點選任一人物即可把發話範圍切到私聊",
    "不呼叫 AI、不寫回 CRM 既成事實",
  ];

  for (const marker of requiredStageGraphMarkers) {
    push(source.stageGraph.includes(marker), `RouteBStageGraph source includes marker: ${marker}`);
  }
}

function checkSessionUiProofCommand() {
  const requiredMarkers = [
    "created.body?.session?.provider?.callAttempted === false",
    "created.body?.session?.provider?.usageLogWritten === false",
    "managerRead.status === 404",
    "hasRelationshipStageMap",
    "hasRelationshipEvidence",
    "hasGroupLane",
    "hasPrivateLane",
    "hasProviderGuard",
    "hasNoFakeUsage",
    "hasStateProposalBoundary",
    "hasVisibilityProof",
    "provider proof popover shell is card-free",
    "provider proof popover avoids nested card surfaces",
    "advanced sheet tab rail is card-free",
    "context tab renders single context browser",
    "context browser shell is a card-free band",
    "context browser exposes icon tabs",
    "next-turn preview renders single browser",
    "next-turn browser shell is a card-free band",
    "next-turn browser exposes four icon tabs",
    "next-turn source view renders runtime grounding rail",
    "next-turn runtime source view avoids mini-card shells",
    "source browser shell is a card-free band",
    "source browser meeting source types stay in optional inline metric rail",
    "source browser meeting signals render compact row list",
    "source browser meeting signal rows use inline metric rails",
    "source browser preserves optional card-level source type markers",
    "source browser meeting signal copy avoids card language",
    "source browser meeting signal view avoids pill clusters",
    "source browser meeting signal view avoids mini-card shells",
    "source browser meeting signal rows have no internal horizontal overflow",
    "source browser family profile renders compact row list",
    "source browser family profile rows use inline metric rails",
    "source browser family profile summary and boundary use inline metric rails",
    "source browser family profile keeps source boundary labels",
    "source browser family profile boundary false values stay visible",
    "source browser family profile hides raw source identifiers",
    "source browser family profile view avoids pill clusters",
    "source browser family profile view avoids mini-card shells",
    "source browser family profile rows have no internal horizontal overflow",
    "source browser exposes 會議訊號 source tab",
    "source browser exposes 人物 profile source tab",
    "source browser exposes 關係邊 source tab",
    "source browser edge shadow renders compact row list",
    "source browser edge shadow rows use inline metric rails",
    "source browser edge shadow summary and boundary use inline metric rails",
    "source browser edge shadow keeps source boundary labels",
    "source browser edge shadow boundary false values stay visible",
    "source browser edge shadow hides raw source identifiers",
    "source browser edge shadow view avoids pill clusters",
    "source browser edge shadow view avoids mini-card shells",
    "source browser edge shadow rows have no internal horizontal overflow",
    "source browser exposes all source tabs",
    "review tab renders focused feedback browser",
    "review browser shell is a card-free band",
    "review browser top tabs collapse into a flat icon rail",
    "review tab renders focused compliance browser",
    "feedback inner browser active marker switches to",
    "compliance inner browser active marker switches to",
    "feedback review actions collapse into a flat icon rail",
    "compliance intake actions collapse into a flat icon rail",
    "feedback review action rail preserves aria-labelled actions",
    "feedback review actions are fixed-size icon buttons",
    "compliance intake action rail preserves aria-labelled read action",
    "compliance intake action is a fixed-size icon button",
    "feedback inner tabs collapse into a flat icon rail",
    "compliance inner tabs collapse into a flat icon rail",
    "feedback perspective selector",
    "feedback red-line selector",
    "compliance candidate selector",
    "is a shared flat row list",
    "rows avoid pill tab chrome",
    "avoids card and pill clusters",
    "feedback perspective detail evidence uses inline metric rail",
    "feedback perspective detail avoids badge clusters",
    "feedback red-line detail status uses flat rail",
    "feedback red-line detail avoids badge clusters",
    "compliance candidate detail status uses flat rail",
    "compliance candidate evidence uses flat row list",
    "compliance candidate detail avoids badge clusters",
    "feedback overview uses one inline metric rail",
    "compliance overview uses one inline metric rail",
    "game chat HUD uses one inline metric rail",
    "game chat HUD metric rail has expected labels",
    "game chat HUD metric rail has no internal horizontal overflow",
    "stage lane switcher defaults to group",
    "stage lane switcher exposes private icon",
    "stage lane browser starts in group lane",
    "stage lane browser renders one group panel",
    "stage lane browser renders only one active panel",
    "stage lane switcher opens private lane",
    "stage lane browser renders one private panel",
    "stage lane browser keeps only one active panel after switch",
    "stage lane browser has no internal horizontal overflow",
    "stage lane switcher returns to group lane",
    "composer renders mode dock",
    "composer mode dock declares card-free flow",
    "composer mode tabs are a flat icon rail",
    "composer mode dock exposes three icon tabs",
    "composer mode tabs expose stable mode ids",
    "composer mode active marker starts in converse",
    "composer actions render as a flat icon rail",
    "composer mode dock keeps next-turn actions as icons",
    "composer mode dock has no internal horizontal overflow",
    "composer mode dock switches to card-free observe strip",
    "composer mode dock returns to advisor composer",
    "composer mode active marker switches to comment",
    "next-turn preview popover shell is card-free",
    "character popover renders compact row list",
    "character rows use inline metric rails",
    "character row metrics keep expected labels",
    "character popover avoids nested card rows",
    "character row list has no internal horizontal overflow",
    "relationship evidence renders compact row list",
    "relationship evidence rows use inline metric rails",
    "relationship evidence popover avoids nested card rows",
    "relationship evidence row list has no internal horizontal overflow",
    "red-line browser uses one inline metric rail",
    "red-line browser exposes rule tabs",
    "red-line action popover opens scoped controls",
    "red-line action popover exposes pressed choices",
    "hasHorizontalOverflow",
    "relationship stage graph declares card-free no-provider surface",
    "relationship stage graph visible map is a flat band",
    "relationship stage graph person row preserves target and count attrs in popover mode",
    "relationship stage graph person row hides inline metric chrome",
    "relationship stage graph avoids card-like shells",
    "relationship stage graph person detail popover is card-free",
    "stage-map character click switches composer to private",
    "stage-map character click selects decision-maker addressee",
    "stage-map character click opens private lane browser",
    "stage-map character click keeps one private lane panel",
    "stage-map character click keeps only one active lane panel",
    "composer settings opens scoped controls popover",
    "advisor settings popover shell is card-free",
    "advisor settings scope tabs are a flat icon rail",
    "advisor addressee selector is a shared flat row list",
    "advisor state target selector is a shared flat row list",
    "advisor state note is a flat textarea band",
    "comment settings opens scoped controls popover",
    "comment settings popover shell is card-free",
    "comment settings scope tabs are a flat icon rail",
    "comment target selector is a shared flat row list",
    "Route B session UI proof writes no fake AiUsageLog",
    "stage header declares card-free shell",
    "stage header metadata is a flat rail",
    "stage header removes visible badge chips",
    "stage header summary popover is card-free",
  ];

  for (const marker of requiredMarkers) {
    push(source.sessionUiQa.includes(marker), `session UI QA covers marker: ${marker}`);
  }
}

function checkOwnerEvidence() {
  push(
    source.pln.includes("ITA-003f/S1 stage-map implementation note") &&
      source.pln.includes("pnpm theater:route-b-session-ui-qa") &&
      source.pln.includes("通過 create persisted session"),
    "PLN-015 records completed ITA-003f/S1 implementation proof",
  );
  push(
    source.report.includes("Selected slice: `ITA-003f/S1 Route B relationship-graph stage map (no-provider)`.") &&
      source.report.includes("PASS `DEMO_QA_BASE_URL=http://localhost:3000 pnpm theater:route-b-session-ui-qa`") &&
      source.report.includes("AiUsageLog` count unchanged"),
    "2026-06-21 loop report records DB-backed stage-map proof",
  );
}

function extractSection(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  const end = text.indexOf(endMarker);
  if (start === -1 || end === -1 || end <= start) {
    push(false, "ACC-006 stage-map section can be extracted");
    return "";
  }
  push(true, "ACC-006 stage-map section can be extracted");
  return text.slice(start, end);
}

function push(condition, label, detail = "") {
  checks.push({ status: condition ? "pass" : "fail", label, detail });
}
