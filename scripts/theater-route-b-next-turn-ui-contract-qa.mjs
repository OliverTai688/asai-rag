#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const pagePath = resolve("src/app/(dashboard)/theater/[sessionId]/page.tsx");
const source = readFileSync(pagePath, "utf8");
const checks = [];

function check(condition, label) {
  assert.equal(condition, true, label);
  checks.push(label);
  console.log(`PASS ${label}`);
}

check(
  source.includes('import type { TheaterRouteBNextTurnDraft } from "@/domains/theater/route-b-next-turn"'),
  "Route B next-turn draft type is imported as type-only client boundary",
);
check(
  source.includes("/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/next-turn"),
  "session page fetches owner-scoped next-turn endpoint",
);
check(source.includes("cache: \"no-store\""), "next-turn preview fetch is no-store");
check(source.includes("RouteBNextTurnPreviewPanel"), "next-turn preview panel is rendered in Route B stage");
check(
  source.includes('data-route-b-next-turn-browser-card-free="true"') &&
    source.includes("border-y border-hairline bg-background") &&
    !sliceBetween(
      source,
      "function RouteBNextTurnPreviewPanel",
      "function RouteBNextTurnMeetingSignalRuntimeGroundingPanel",
    ).includes("rounded-lg border border-hairline bg-background"),
  "next-turn browser shell renders as card-free band",
);
check(
  source.includes("data-route-b-next-turn-meeting-signal-runtime-grounding") &&
    source.includes("data-route-b-next-turn-meeting-signal-runtime-grounding-card-free") &&
    source.includes("meetingRelationshipSignalGrounding") &&
    source.includes("sourceReferenceIdsIncluded"),
  "next-turn preview renders safe meeting signal runtime grounding marker",
);
check(
  source.includes("data-route-b-next-turn-edge-shadow-runtime-grounding") &&
    source.includes("data-route-b-next-turn-edge-shadow-runtime-grounding-card-free") &&
    source.includes("relationshipEdgeShadowGrounding") &&
    source.includes("rawDraftEdgesIncluded") &&
    source.includes("formalSchemaApproved"),
  "next-turn preview renders safe relationship edge shadow runtime grounding marker",
);
check(
  source.includes("data-route-b-next-turn-family-profile-runtime-grounding") &&
    source.includes("data-route-b-next-turn-family-profile-runtime-grounding-card-free") &&
    source.includes("familyProfileGrounding") &&
    source.includes("rawMetadataIncluded") &&
    source.includes("sourceReferenceIdsIncluded") &&
    source.includes("writesRelationshipGraph"),
  "next-turn preview renders safe family profile runtime grounding marker",
);
check(source.includes("onAdvisorTurnCommitted={fetchNextTurnDraft}"), "advisor turn write triggers next-turn preview refresh");
check(
  source.includes('data-route-b-next-turn-preview-proof-fields="popover"') &&
    source.includes('data-route-b-next-turn-preview-proof-trigger="true"') &&
    source.includes('data-route-b-next-turn-preview-proof-popover="true"') &&
    source.includes('data-route-b-next-turn-preview-proof-popover-card-free="true"') &&
    source.includes('data-route-b-next-turn-preview-proof="true"') &&
    source.includes('label="Text allowed"') &&
    source.includes("String(draft.nextTurn.generatedTextAllowed)"),
  "UI exposes generatedTextAllowed guard in preview proof popover",
);
check(!source.includes("generatedTextAllowed="), "next-turn preview no longer renders generatedTextAllowed as a pill label");
check(source.includes("draft.providerBoundary.providerCallAttempted"), "UI exposes providerCallAttempted boundary");
check(source.includes("draft.providerBoundary.aiUsageLogWritten"), "UI exposes aiUsageLogWritten boundary");
check(source.includes("draft.providerBoundary.storesRawProviderPayload"), "UI exposes raw provider payload boundary");
check(source.includes("draft.privacyProof.directPrivateDialogReturned"), "UI exposes private dialog boundary");
check(source.includes("draft.persistenceEnvelope.writesConfirmedCrmFact"), "UI exposes writesConfirmedCrmFact boundary");
check(!source.includes("draftEdges.map"), "session UI does not render relationship edge draft internals");
check(!source.includes("sourceReferenceIds.map"), "session UI does not render relationship edge source reference ids");
check(source.includes("nextTurnGuardLines"), "UI renders named-addressee and consecutive-speaker guard evidence");
check(source.includes("data-route-b-next-turn-runtime-grounding-card-free"), "next-turn runtime grounding panels declare card-free marker");
check(source.includes("data-route-b-next-turn-runtime-row-card-free"), "next-turn runtime grounding rows declare card-free marker");
check(
  source.includes("data-route-b-next-turn-runtime-grounding-empty-card-free") &&
    source.includes("border-y border-dashed border-hairline"),
  "next-turn runtime grounding empty state renders as card-free rail",
);
for (const [name, slice] of [
  [
    "RouteBNextTurnMeetingSignalRuntimeGroundingPanel",
    sliceBetween(source, "function RouteBNextTurnMeetingSignalRuntimeGroundingPanel", "function RouteBNextTurnRelationshipEdgeShadowRuntimeGroundingPanel"),
  ],
  [
    "RouteBNextTurnRelationshipEdgeShadowRuntimeGroundingPanel",
    sliceBetween(source, "function RouteBNextTurnRelationshipEdgeShadowRuntimeGroundingPanel", "function RouteBNextTurnFamilyProfileRuntimeGroundingPanel"),
  ],
  [
    "RouteBNextTurnFamilyProfileRuntimeGroundingPanel",
    sliceBetween(source, "function RouteBNextTurnFamilyProfileRuntimeGroundingPanel", "function routeBFamilyProfileRuntimeStatusLabel"),
  ],
]) {
  check(Boolean(slice), `${name} source slice is inspectable`);
  check(slice.includes("RouteBInlineMetricRail"), `${name} renders runtime evidence through inline metric rails`);
  check(!slice.includes("<Badge") && !slice.includes("rounded-full border border-hairline"), `${name} removes runtime badge chip chrome`);
  check(!slice.includes("<ContextLine"), `${name} removes runtime boundary context grids`);
  const fragments = getRuntimeGroundingCardFragments(slice);
  check(fragments.length === 0, `${name} removes nested mini-card fragments`);
}
check(
  source.includes('providerCandidateStatus === "generating"') &&
    source.includes("setProviderCandidateStatus(\"ready\")") &&
    source.includes("setPendingAppendUsageLogId(payload.usageLogId)"),
  "UI tracks provider candidate wait/ready state before append",
);
const nextTurnPanelSlice = sliceBetween(
  source,
  "function RouteBNextTurnPreviewPanel",
  "function RouteBNextTurnMeetingSignalRuntimeGroundingPanel",
);
const nextTurnProviderSlice = sliceBetween(
  nextTurnPanelSlice,
  'data-route-b-next-turn-provider-view="true"',
  '{selectedView.id === "guard"',
);
check(Boolean(nextTurnProviderSlice), "next-turn provider view slice is inspectable");
check(
  nextTurnProviderSlice.includes('data-route-b-next-turn-provider-command-rail="true"') &&
    nextTurnProviderSlice.includes('data-route-b-next-turn-provider-command-rail-card-free="true"') &&
    nextTurnProviderSlice.includes("data-route-b-next-turn-provider-status={providerCandidateStatus}") &&
    nextTurnProviderSlice.includes("data-route-b-next-turn-provider-append-ready={String(canConfirmAppend)}"),
  "next-turn provider view uses command rail state markers",
);
check(
  nextTurnProviderSlice.includes('data-route-b-next-turn-provider-action="generate"') &&
    nextTurnProviderSlice.includes('data-route-b-next-turn-provider-action="append"') &&
    nextTurnProviderSlice.includes('data-route-b-next-turn-provider-proof-trigger="true"') &&
    nextTurnProviderSlice.includes('data-route-b-next-turn-provider-proof-popover="true"') &&
    nextTurnProviderSlice.includes('data-route-b-next-turn-provider-proof-card-free="true"'),
  "next-turn provider view collapses generate/append/proof controls into icon rail",
);
check(
  !nextTurnProviderSlice.includes("grid gap-2 sm:grid-cols-2") &&
    !nextTurnProviderSlice.includes('variant="mono"') &&
    !nextTurnProviderSlice.includes('variant="outline"'),
  "next-turn provider view removes old two-button grid",
);
const nextTurnGuardSlice = sliceBetween(
  nextTurnPanelSlice,
  '{selectedView.id === "guard"',
  "        ) : (",
);
check(Boolean(nextTurnGuardSlice), "next-turn guard view slice is inspectable");
check(
  nextTurnGuardSlice.includes('data-route-b-next-turn-guard-view="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-view-card-free="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-summary-rail="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-proof-fields="popover"') &&
    nextTurnGuardSlice.includes("RouteBInlineMetricRail") &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-row-list="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-row-list-card-free="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-row-list-surface="row-list"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-row="true"') &&
    nextTurnGuardSlice.includes("data-route-b-next-turn-guard-row-kind={row.kind.toLowerCase()}") &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-empty="true"'),
  "next-turn guard view uses summary rail and card-free row list",
);
check(
  nextTurnGuardSlice.includes('data-route-b-next-turn-guard-proof-rail="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-proof-trigger="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-proof-popover="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-proof-popover-card-free="true"') &&
    nextTurnGuardSlice.includes('data-route-b-next-turn-guard-proof="true"') &&
    nextTurnGuardSlice.includes('label="Auto append" value="blocked"') &&
    nextTurnGuardSlice.includes('label="Provider call" value={String(draft.providerBoundary.providerCallAttempted)}') &&
    nextTurnGuardSlice.includes('label="AiUsageLog" value={String(draft.providerBoundary.aiUsageLogWritten)}') &&
    nextTurnGuardSlice.includes('label="Writes CRM fact" value={String(draft.persistenceEnvelope.writesConfirmedCrmFact)}'),
  "next-turn guard view collapses boundary proof into icon popover",
);
check(
  !nextTurnGuardSlice.includes("<Badge") &&
    !nextTurnGuardSlice.includes("[...guardLines.map") &&
    !nextTurnGuardSlice.includes("guard: ${line}") &&
    !nextTurnGuardSlice.includes("rationale: ${line}") &&
    !/rounded-(md|lg|xl|2xl)|shadow-(sm|md|lg|xl|2xl)|bg-paper|bg-card/.test(nextTurnGuardSlice),
  "next-turn guard view removes old loose text and badge chrome",
);
check(
  source.includes("/append-candidate") &&
    source.includes("confirmedByAdvisor: true") &&
    source.includes("appendCandidate") &&
    source.includes("appendUsageLogId") &&
    source.includes("canConfirmAppend"),
  "future character text append requires provider candidate, usageLogId, and advisor confirmation",
);
check(!source.includes("providerPayload"), "session UI source does not introduce raw provider payload rendering");

console.log(
  JSON.stringify(
    {
      checkedFile: pagePath,
      checkedCount: checks.length,
      meetingSignalRuntimeGroundingMarker: true,
      edgeShadowRuntimeGroundingMarker: true,
      familyProfileRuntimeGroundingMarker: true,
      providerCallAttempted: false,
      aiUsageLogWritten: false,
      generatedTextAllowed: false,
      directPrivateDialogReturned: false,
      writesConfirmedCrmFact: false,
    },
    null,
    2,
  ),
);

function sliceBetween(contents, start, end) {
  const startIndex = contents.indexOf(start);
  const endIndex = contents.indexOf(end, startIndex + start.length);
  if (startIndex === -1 || endIndex === -1) return "";
  return contents.slice(startIndex, endIndex);
}

function getRuntimeGroundingCardFragments(contents) {
  return [
    "rounded-md",
    "rounded-lg",
    "rounded-xl",
    "rounded-2xl",
    "shadow-sm",
    "shadow-md",
    "shadow-lg",
    "shadow-xl",
    "bg-paper",
    "bg-card",
    "border border-hairline bg-paper",
  ].filter((fragment) => contents.includes(fragment));
}
