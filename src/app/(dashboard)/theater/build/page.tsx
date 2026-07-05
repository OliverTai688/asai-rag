"use client";

import { FormEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  Lightbulb,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PanelRightOpen,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
  Theater,
  StickyNote,
  UsersRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { VoiceRecordingBar } from "@/components/voice/voice-recording-bar";
import { useVoiceRecorder } from "@/lib/voice/use-voice-recorder";
import { theaterFieldBuildOutline } from "@/domains/interview/outlines";
import { buildTheaterFieldBuildContext } from "@/domains/interview/theater-build";
import type { TheaterBuildCharacterSeed, TheaterBuildPacket } from "@/domains/interview/types";
import {
  buildTheaterRouteBHandoff,
  buildTheaterRouteBFamilyProfileGroundingSummary,
  buildTheaterRouteBMeetingSignalGroundingSummary,
  buildTheaterRouteBRelationshipEdgeShadowGroundingSummary,
  type TheaterRouteBFamilyProfileGroundingInput,
  type TheaterRouteBMeetingSignalGroundingInput,
} from "@/domains/theater/route-b-handoff";
import type { RouteBSessionSnapshot } from "@/domains/theater/route-b-session";

type ChatMessage = { role: "user" | "assistant"; content: string };
type ComposerMode = "ANSWER" | "COMMENT";
type InputMode = "TEXT" | "VOICE";
type DataClass = "fact" | "inference" | "unknown";
type MaterialCategory = "focus" | "scenario" | "role" | "relationship" | "objection" | "sensitive" | "note";
type PackageSheetView = "summary" | "characters" | "materials" | "add" | "start";
type VisitTheaterHandoffStatus = "READY" | "NEEDS_MORE_INFO" | "BLOCKED_SENSITIVE";
type HandoffNotice = {
  status: VisitTheaterHandoffStatus;
  warnings: string[];
  missing: string[];
};
type HandoffReview = VisitTheaterHandoffResponse;
type ClientBuildReview = TheaterClientBuildResponse;
type MeetingSignalStageStatus = "confirmed" | "inference" | "unknown";
type MeetingSignalStageCard = TheaterRouteBMeetingSignalGroundingInput;
type FamilyProfileStageStatus = "FACT" | "INFERENCE" | "UNKNOWN";
type FamilyProfileStageField = TheaterRouteBFamilyProfileGroundingInput & {
  id: string;
};
type RelationshipEdgeShadowStageSummary = {
  candidateEdges: number;
  sourceMembers: number;
  edgeTypes: string[];
  factStatus: string[];
  warningCodes: string[];
  unsupportedRelationCount: number;
  clientFacingDraftEdgesReturned: boolean;
  formalSchemaApproved: boolean;
  writesRelationshipGraph: boolean;
  writesVisitPlan: boolean;
  writesConfirmedCrmFact: boolean;
  persistedToDatabase: boolean;
};

const CLASS_PREFIX: Record<DataClass, string> = { fact: "FACT", inference: "INFERENCE", unknown: "UNKNOWN" };
const CLASS_LABEL: Record<DataClass, string> = { fact: "確認事實", inference: "推論", unknown: "待確認" };
const MEETING_SIGNAL_MATERIAL_PREFIX = "meeting_relationship_signal_card=";
const RELATIONSHIP_EDGE_SHADOW_MATERIAL_PREFIX = "relationship_edge_shadow_summary=true";
const FAMILY_PROFILE_MATERIAL_PREFIX = "family_profile_field=true";
const MEETING_SIGNAL_STATUS_LABEL: Record<MeetingSignalStageStatus, string> = {
  confirmed: "FACT 確認事實",
  inference: "INFERENCE 推論",
  unknown: "UNKNOWN 待確認",
};
const FAMILY_PROFILE_STATUS_LABEL: Record<FamilyProfileStageStatus, string> = {
  FACT: "FACT 確認事實",
  INFERENCE: "INFERENCE 推論",
  UNKNOWN: "UNKNOWN 待確認",
};

const CATEGORY_FIELD: Record<MaterialCategory, string | null> = {
  focus: "focus_client",
  scenario: "scenario",
  role: "npc",
  relationship: "relationship",
  objection: "objection",
  sensitive: "sensitive",
  note: null,
};

const CATEGORY_LABEL: Record<MaterialCategory, string> = {
  focus: "焦點客戶",
  scenario: "演練場景",
  role: "陪演角色",
  relationship: "關係張力",
  objection: "可能異議",
  sensitive: "敏感點",
  note: "其他備註",
};

const DATA_CLASS_OPTIONS: Array<{ id: DataClass; Icon: typeof Theater }> = [
  { id: "fact", Icon: CheckCircle2 },
  { id: "inference", Icon: Lightbulb },
  { id: "unknown", Icon: CircleHelp },
];

const CATEGORY_OPTIONS: Array<{ id: MaterialCategory; Icon: typeof Theater }> = [
  { id: "focus", Icon: UsersRound },
  { id: "scenario", Icon: Theater },
  { id: "role", Icon: UsersRound },
  { id: "relationship", Icon: Lightbulb },
  { id: "objection", Icon: AlertTriangle },
  { id: "sensitive", Icon: AlertCircle },
  { id: "note", Icon: ClipboardList },
];

const COMPOSER_MODE_TABS: Array<{
  id: ComposerMode;
  label: string;
  Icon: typeof Theater;
}> = [
  { id: "ANSWER", label: "訪談回答", Icon: MessageSquare },
  { id: "COMMENT", label: "情境註記", Icon: StickyNote },
];

const PACKAGE_SHEET_TABS: Array<{
  id: PackageSheetView;
  label: string;
  Icon: typeof Theater;
}> = [
  { id: "summary", label: "概要", Icon: Theater },
  { id: "characters", label: "角色", Icon: UsersRound },
  { id: "materials", label: "素材", Icon: ClipboardList },
  { id: "add", label: "補素材", Icon: Plus },
  { id: "start", label: "開演", Icon: Sparkles },
];

const ROLE_LABEL: Record<TheaterBuildCharacterSeed["role"], string> = {
  FOCUS_CLIENT: "焦點客戶",
  DECISION_MAKER: "決策者",
  INFLUENCER: "影響者",
  ADVISOR: "顧問／業務",
  NARRATOR: "旁白",
};

const INTRO_MESSAGE: ChatMessage = {
  role: "assistant",
  content: `我們先建出可演練的劇場場域。${theaterFieldBuildOutline.segments[0].coreQuestions[0]?.text ?? "這次想練哪一位客戶、哪個拜訪情境？"}`,
};

// When a client is pre-loaded, the focus client is already known, so the AI should
// confirm that client and only ask about the visit scenario instead of "which client".
function buildClientIntroMessage(clientName: string): ChatMessage {
  return {
    role: "assistant",
    content: `已帶入客戶「${clientName}」的已知資料，我們直接用這位客戶來建場。這次想針對哪個拜訪情境來演練？例如初次見面、保單健檢、理賠說明，或加保溝通？`,
  };
}

function buildVisitHandoffIntroMessage(
  clientName: string,
  scenario: string | undefined,
  status: VisitTheaterHandoffStatus,
): ChatMessage {
  const statusCopy = status === "READY" ? "已可整理成場域建構包" : "仍有待確認項，我會先保留在旁白補問";

  return {
    role: "assistant",
    content: `已讀取「${clientName}」的拜訪準備包。${scenario ? `這次演練場景是「${scenario}」。` : ""}${statusCopy}。你想先確認角色關係，還是直接補充這次拜訪最擔心的異議？`,
  };
}

// The build interview is one continuous conversation. The AI drives segment
// progression itself and signals the segment it is currently focused on with a
// hidden [[SEG:<id>]] marker, which we strip before showing the reply.
function stripSegmentMarker(content: string): string {
  return content.replace(/\[\[SEG:[a-z0-9-]+\]\]/gi, "").trimEnd();
}

function getMeetingSignalStageCards(materials: string[]): MeetingSignalStageCard[] {
  return materials.map(parseMeetingSignalMaterial).filter((card): card is MeetingSignalStageCard => Boolean(card));
}

function parseMeetingSignalMaterial(material: string): MeetingSignalStageCard | null {
  const body = material.replace(/^(FACT|INFERENCE|UNKNOWN):\s*/, "");
  if (!body.includes(MEETING_SIGNAL_MATERIAL_PREFIX)) return null;

  const fields = body
    .split("；")
    .map((field) => field.trim())
    .filter(Boolean);
  const id = getMaterialField(fields, "meeting_relationship_signal_card");
  if (!id) return null;

  return {
    id,
    status: normalizeMeetingSignalStatus(getMaterialField(fields, "status")),
    action: getMaterialField(fields, "action"),
    priority: getMaterialField(fields, "priority"),
    sourceType: getMaterialField(fields, "source_type"),
    sourceLabel: getMaterialField(fields, "source"),
    summary: getMaterialField(fields, "summary") || getMaterialField(fields, "relationship"),
    prompt: getMaterialField(fields, "prompt"),
  };
}

function getMaterialField(fields: string[], key: string) {
  const prefix = `${key}=`;
  return fields.find((field) => field.startsWith(prefix))?.slice(prefix.length).trim() ?? "";
}

function getRelationshipEdgeShadowSummary(materials: string[]): RelationshipEdgeShadowStageSummary | null {
  const material = materials.find((item) => item.includes(RELATIONSHIP_EDGE_SHADOW_MATERIAL_PREFIX));
  if (!material) return null;

  const fields = material
    .replace(/^(FACT|INFERENCE|UNKNOWN):\s*/, "")
    .split("；")
    .map((field) => field.trim())
    .filter(Boolean);

  return {
    candidateEdges: parseMaterialCount(getMaterialField(fields, "candidate_edges")),
    sourceMembers: parseMaterialCount(getMaterialField(fields, "source_members")),
    edgeTypes: parseMaterialList(getMaterialField(fields, "edge_types")),
    factStatus: parseMaterialList(getMaterialField(fields, "fact_status")),
    warningCodes: parseMaterialList(getMaterialField(fields, "warning_codes")),
    unsupportedRelationCount: parseMaterialList(getMaterialField(fields, "unsupported_relations")).length,
    clientFacingDraftEdgesReturned: parseMaterialBoolean(getMaterialField(fields, "client_facing_draft_edges_returned")),
    formalSchemaApproved: parseMaterialBoolean(getMaterialField(fields, "formal_schema_approved")),
    writesRelationshipGraph: parseMaterialBoolean(getMaterialField(fields, "writes_relationship_graph")),
    writesVisitPlan: parseMaterialBoolean(getMaterialField(fields, "writes_visit_plan")),
    writesConfirmedCrmFact: parseMaterialBoolean(getMaterialField(fields, "writes_confirmed_crm_fact")),
    persistedToDatabase: parseMaterialBoolean(getMaterialField(fields, "persisted_to_database")),
  };
}

function getFamilyProfileStageFields(materials: string[]): FamilyProfileStageField[] {
  return materials.map(parseFamilyProfileMaterial).filter((field): field is FamilyProfileStageField => Boolean(field));
}

function parseFamilyProfileMaterial(material: string): FamilyProfileStageField | null {
  const body = material.replace(/^(FACT|INFERENCE|UNKNOWN):\s*/, "");
  if (!body.includes(FAMILY_PROFILE_MATERIAL_PREFIX)) return null;

  const fields = body
    .split("；")
    .map((field) => field.trim())
    .filter(Boolean);
  const field = getMaterialField(fields, "field");
  const person = getMaterialField(fields, "person");
  const value = getMaterialField(fields, "value");
  if (!field || !person || !value) return null;

  return {
    id: `${person}-${field}`,
    field,
    label: getMaterialField(fields, "label") || field,
    person,
    relation: getMaterialField(fields, "relation") || "關係待補",
    value,
    status: normalizeFamilyProfileStatus(getMaterialField(fields, "status")),
    sourceRefs: parseMaterialList(getMaterialField(fields, "source_refs")),
  };
}

function parseMaterialCount(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseMaterialBoolean(value: string) {
  return value === "true";
}

function parseMaterialList(value: string) {
  if (!value || value === "none") return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatMaterialList(items: string[], fallback: string) {
  return items.length ? items.join("、") : fallback;
}

function normalizeMeetingSignalStatus(status: string): MeetingSignalStageStatus {
  if (status === "confirmed" || status === "inference" || status === "unknown") return status;
  return "unknown";
}

function normalizeFamilyProfileStatus(status: string): FamilyProfileStageStatus {
  if (status === "FACT" || status === "INFERENCE" || status === "UNKNOWN") return status;
  return "UNKNOWN";
}

function getMeetingSignalActionLabel(action: string) {
  if (action === "CREATE_CONFIRMATION_CARD") return "建立確認卡";
  if (action === "ASK_IN_NEXT_VISIT") return "下次拜訪補問";
  if (action === "KEEP_AS_CONTEXT") return "保留舞台脈絡";
  return action || "保留舞台脈絡";
}

function getMeetingSignalPriorityLabel(priority: string) {
  if (priority === "high") return "高優先";
  if (priority === "medium") return "中優先";
  if (priority === "low") return "低優先";
  return priority || "未分級";
}

function getMeetingSignalNarratorPreviews(questions: string[]) {
  return questions.filter((question) => question.includes(MEETING_SIGNAL_MATERIAL_PREFIX));
}

export default function TheaterBuildPage() {
  const router = useRouter();
  const sessionId = `tb_${useId()}`;
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState<string | null>(null);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [INTRO_MESSAGE]);
  const [draft, setDraft] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [materials, setMaterials] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [packageSheetView, setPackageSheetView] = useState<PackageSheetView>("summary");
  const [handoffNotice, setHandoffNotice] = useState<HandoffNotice | null>(null);
  const [handoffReview, setHandoffReview] = useState<HandoffReview | null>(null);
  const [clientBuildReview, setClientBuildReview] = useState<ClientBuildReview | null>(null);
  const [isLoadingHandoff, setIsLoadingHandoff] = useState(false);
  const [sourceVisitPlanId, setSourceVisitPlanId] = useState<string | null>(null);
  const [sensitivityReason, setSensitivityReason] = useState("");
  const [riskAccepted, setRiskAccepted] = useState(false);
  const [isApprovingSensitivity, setIsApprovingSensitivity] = useState(false);
  const [sensitivityApprovalError, setSensitivityApprovalError] = useState<string | null>(null);
  const [isStartingRouteB, setIsStartingRouteB] = useState(false);
  const [routeBStartError, setRouteBStartError] = useState<string | null>(null);

  const [composerMode, setComposerMode] = useState<ComposerMode>("ANSWER");
  const [inputMode, setInputMode] = useState<InputMode>("TEXT");
  const [voiceUsed, setVoiceUsed] = useState(false);
  const voice = useVoiceRecorder({
    onTranscript: (text) => {
      setDraft((prev) => (prev ? `${prev}${text}` : text));
    },
  });

  const seededRef = useRef(false);
  const conversationEndRef = useRef<HTMLDivElement>(null);

  const segment = theaterFieldBuildOutline.segments[segmentIndex];
  const segmentLabel = `${segmentIndex + 1}/${theaterFieldBuildOutline.segments.length}`;
  const voiceButtonLabel = voice.status === "DENIED" || voice.status === "UNSUPPORTED"
    ? "重新啟用麥克風"
    : "開始語音錄音";
  const voiceDisabled = voice.status === "DENIED" || voice.status === "UNSUPPORTED";
  const sendButtonLabel = composerMode === "COMMENT" ? "加入情境註記" : "送出回答";
  const showVoiceComposerStatus = inputMode === "VOICE" && (voiceUsed || Boolean(voice.error));
  const localPacket = useMemo<TheaterBuildPacket>(() => {
    return buildTheaterFieldBuildContext({
      organizationId: "local",
      memberId: "local",
      clientId,
      sessionId,
      currentSegmentId: segment.id,
      messages,
      knownMaterials: materials,
    }).packet;
  }, [clientId, sessionId, segment.id, messages, materials]);

  const packet = handoffReview?.handoff.packet ?? clientBuildReview?.build.packet ?? localPacket;
  const handoffBlocked = handoffReview?.handoff.status === "BLOCKED_SENSITIVE";
  const clientBuildBlocked = clientBuildReview?.build.status === "BLOCKED_SENSITIVE";
  const ready =
    packet.readiness === "READY" &&
    packet.routeBCompatibility.canStartSimulation &&
    !handoffBlocked &&
    !clientBuildBlocked;

  // Optionally pre-load a DB-backed visit package handoff, then fall back to
  // client materials for older clientId-only entry points.
  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const paramClientId = params.get("clientId");
    const visitPlanId = params.get("visitPlanId");
    setSourceVisitPlanId(visitPlanId);
    let active = true;

    void (async () => {
      if (visitPlanId) {
        setIsLoadingHandoff(true);
        try {
          const response = await fetch(`/api/visits/${encodeURIComponent(visitPlanId)}/theater-handoff`, {
            cache: "no-store",
          });

          if (response.ok) {
            const data = (await response.json()) as VisitTheaterHandoffResponse;
            if (!active) return;
            applyVisitHandoff(data);
            return;
          }

          if (response.status !== 404 && active) {
            setHandoffNotice({
              status: "NEEDS_MORE_INFO",
              warnings: ["準備包 handoff 暫時無法讀取，已改用客戶資料建場。"],
              missing: [],
            });
          }
        } catch {
          if (active) {
            setHandoffNotice({
              status: "NEEDS_MORE_INFO",
              warnings: ["準備包 handoff 暫時無法讀取，已改用客戶資料建場。"],
              missing: [],
            });
          }
        } finally {
          if (active) setIsLoadingHandoff(false);
        }
      }

      if (!paramClientId || !active) return;

      setClientId(paramClientId);
      try {
        const response = await fetch(`/api/theater/client-builds/${encodeURIComponent(paramClientId)}`, { cache: "no-store" });
        if (!response.ok) {
          if (active) {
            setHandoffNotice({
              status: "NEEDS_MORE_INFO",
              warnings: [response.status === 403 ? "目前角色不能讀取這位客戶明細。" : "客戶建場素材暫時無法讀取。"],
              missing: [],
            });
          }
          return;
        }
        const data = (await response.json()) as TheaterClientBuildResponse;
        if (!active) return;
        applyClientBuild(data);
      } catch {
        if (active) {
          setHandoffNotice({
            status: "NEEDS_MORE_INFO",
            warnings: ["客戶建場素材暫時無法讀取。"],
            missing: [],
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  function applyVisitHandoff(data: VisitTheaterHandoffResponse) {
    setClientId(data.client.id);
    setClientName(data.client.name);
    setMaterials(data.handoff.knownMaterials);
    setHandoffReview(data);
    setClientBuildReview(null);
    setHandoffNotice({
      status: data.handoff.status,
      warnings: data.handoff.warnings,
      missing: data.handoff.missing,
    });
    setMessages((prev) =>
      prev.length === 1 && prev[0] === INTRO_MESSAGE
        ? [buildVisitHandoffIntroMessage(data.client.name, data.handoff.packet.scenario, data.handoff.status)]
        : prev,
    );
  }

  function applyClientBuild(data: TheaterClientBuildResponse) {
    setClientId(data.client.id);
    setClientName(data.client.name);
    setMaterials(data.build.knownMaterials);
    setClientBuildReview(data);
    setHandoffReview(null);
    setHandoffNotice({
      status: data.build.status,
      warnings: data.build.warnings,
      missing: data.build.missing,
    });
    setMessages((prev) =>
      prev.length === 1 && prev[0] === INTRO_MESSAGE ? [buildClientIntroMessage(data.client.name)] : prev,
    );
  }

  async function handleApproveSensitiveHandoff() {
    if (!sourceVisitPlanId) return;

    setIsApprovingSensitivity(true);
    setSensitivityApprovalError(null);
    try {
      const response = await fetch(`/api/visits/${encodeURIComponent(sourceVisitPlanId)}/theater-handoff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: sensitivityReason,
          riskAccepted,
        }),
      });
      const data = (await response.json().catch(() => null)) as VisitTheaterHandoffResponse | { error?: string } | null;

      if (!response.ok || !data || !("handoff" in data)) {
        throw new Error(data && "error" in data && data.error ? data.error : "SENSITIVITY_APPROVAL_FAILED");
      }

      applyVisitHandoff(data);
    } catch (caught) {
      setSensitivityApprovalError(caught instanceof Error ? caught.message : "高敏感資料確認失敗。");
    } finally {
      setIsApprovingSensitivity(false);
    }
  }

  // Scroll only the thread container (not the page) to avoid the window jumping.
  useEffect(() => {
    const container = conversationEndRef.current?.parentElement;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isComposing) return;
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    if (voice.isBusy) voice.cancel();

    if (composerMode === "COMMENT") {
      setMessages((prev) => [...prev, { role: "user", content: `情境註記：${trimmed}` }]);
      setMaterials((prev) => [...prev, `UNKNOWN: scenario_note=${trimmed}`]);
      setDraft("");
      setError(null);
      return;
    }

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setDraft("");
    setError(null);
    setIsStreaming(true);
    // Capture the answer as a material so the draft updates even if the reply is terse.
    setMaterials((prev) => [...prev, `INFERENCE: ${segment.id}=${trimmed}`]);

    try {
      const response = await fetch("/api/ai/theater-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          clientId: clientId ?? undefined,
          currentSegmentId: segment.id,
          messages: nextMessages.slice(-12),
          knownMaterials: materials.slice(-40),
        }),
      });

      if (!response.ok || !response.body) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.message ?? detail?.error ?? "建場訪談暫時無法回覆，請稍後再試。");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      let assistantRaw = "";
      let streaming = true;
      while (streaming) {
        const { done, value } = await reader.read();
        if (done) {
          streaming = false;
          break;
        }
        const chunk = decoder.decode(value, { stream: true });
        assistantRaw += chunk;
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last?.role === "assistant") {
            next[next.length - 1] = { role: "assistant", content: last.content + chunk };
          }
          return next;
        });
      }

      // The AI manages segment progression itself and signals the segment it is
      // currently focused on via a hidden [[SEG:<id>]] marker. Move the position
      // indicator from that signal and strip the marker from the visible reply.
      const segMatches = [...assistantRaw.matchAll(/\[\[SEG:([a-z0-9-]+)\]\]/gi)];
      const lastSeg = segMatches[segMatches.length - 1]?.[1];
      if (lastSeg) {
        const nextIndex = theaterFieldBuildOutline.segments.findIndex((item) => item.id === lastSeg);
        if (nextIndex >= 0) setSegmentIndex(nextIndex);
      }
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last?.role === "assistant") {
          next[next.length - 1] = { role: "assistant", content: stripSegmentMarker(assistantRaw) };
        }
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "建場訪談發生未知錯誤。");
    } finally {
      setIsStreaming(false);
    }
  }

  function handleDraftChange(value: string) {
    setDraft(value);
  }

  function activateComposerMode(mode: ComposerMode, focusTab = false) {
    setComposerMode(mode);
    if (mode === "ANSWER" && inputMode !== "VOICE") setInputMode("TEXT");
    if (focusTab) {
      window.requestAnimationFrame(() => {
        document.getElementById(`theater-build-composer-mode-${mode.toLowerCase()}`)?.focus();
      });
    }
  }

  function handleComposerModeKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, mode: ComposerMode) {
    const currentIndex = COMPOSER_MODE_TABS.findIndex((item) => item.id === mode);
    const nextIndex = currentIndex === 0 ? 1 : 0;

    if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      activateComposerMode(COMPOSER_MODE_TABS[nextIndex]!.id, true);
    }
    if (event.key === "Home") {
      event.preventDefault();
      activateComposerMode(COMPOSER_MODE_TABS[0]!.id, true);
    }
    if (event.key === "End") {
      event.preventDefault();
      activateComposerMode(COMPOSER_MODE_TABS[COMPOSER_MODE_TABS.length - 1]!.id, true);
    }
  }

  function activatePackageSheetView(view: PackageSheetView, focusTab = false) {
    setPackageSheetView(view);
    if (focusTab) {
      window.requestAnimationFrame(() => {
        document.getElementById(`theater-build-package-tab-${view}`)?.focus();
      });
    }
  }

  function handlePackageSheetTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, view: PackageSheetView) {
    const currentIndex = PACKAGE_SHEET_TABS.findIndex((item) => item.id === view);
    const lastIndex = PACKAGE_SHEET_TABS.length - 1;
    let nextIndex = currentIndex;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = currentIndex === lastIndex ? 0 : currentIndex + 1;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = currentIndex === 0 ? lastIndex : currentIndex - 1;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = lastIndex;

    if (nextIndex !== currentIndex) {
      event.preventDefault();
      activatePackageSheetView(PACKAGE_SHEET_TABS[nextIndex]!.id, true);
    }
  }

  // ChatGPT-style: one click starts recording (with animation); the recording
  // bar stops-and-transcribes or cancels. The whole recording is transcribed
  // once, after the user stops.
  function handleMicClick() {
    setInputMode("VOICE");
    setVoiceUsed(true);
    void voice.start();
  }

  function addMaterial(text: string, dataClass: DataClass, category: MaterialCategory) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const field = CATEGORY_FIELD[category];
    let value = trimmed;
    if (field === "npc" && !trimmed.includes("|")) value = `${trimmed}|INFLUENCER`;
    const body = field ? `${field}=${value}` : value;
    setMaterials((prev) => [...prev, `${CLASS_PREFIX[dataClass]}: ${body}`]);
  }

  async function handleStartRouteBSession() {
    if (!ready || isStartingRouteB) return;

    setIsStartingRouteB(true);
    setRouteBStartError(null);
    try {
      const meetingSignalGrounding = handoffReview
        ? buildTheaterRouteBMeetingSignalGroundingSummary(
            getMeetingSignalStageCards(handoffReview.handoff.knownMaterials),
            getMeetingSignalNarratorPreviews(packet.narratorQuestions),
          )
        : undefined;
      const relationshipEdgeShadowGrounding = handoffReview
        ? buildTheaterRouteBRelationshipEdgeShadowGroundingSummary(
            getRelationshipEdgeShadowSummary(handoffReview.handoff.knownMaterials),
          )
        : undefined;
      const familyProfileGrounding = handoffReview
        ? buildTheaterRouteBFamilyProfileGroundingSummary(
            getFamilyProfileStageFields(handoffReview.handoff.knownMaterials),
          )
        : undefined;
      const handoff = buildTheaterRouteBHandoff(packet, {
        routeBEnabled: true,
        meetingRelationshipSignals: meetingSignalGrounding,
        relationshipEdgeShadow: relationshipEdgeShadowGrounding,
        familyProfiles: familyProfileGrounding,
      });
      const response = await fetch("/api/theater/route-b/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handoff,
          clientId: clientId ?? undefined,
          isDemo: false,
          sensitivityApproval:
            riskAccepted && sensitivityReason.trim().length >= 8
              ? {
                  reason: sensitivityReason,
                  riskAccepted: true,
                }
              : undefined,
        }),
      });
      const data = (await response.json().catch(() => null)) as RouteBSessionSnapshot | { error?: string; message?: string } | null;

      if (!response.ok || !data || !("session" in data)) {
        throw new Error(data && "message" in data && data.message ? data.message : "Route B session 建立失敗。");
      }

      setCompleted(true);
      router.push(`/theater/${data.session.id}`);
    } catch (caught) {
      setRouteBStartError(caught instanceof Error ? caught.message : "Route B session 建立失敗。");
    } finally {
      setIsStartingRouteB(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-hairline pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <Link
            href="/theater"
            className="flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-ink focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
          >
            <ArrowLeft className="size-4" />
            返回 AI 劇場演練
          </Link>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-3">Theater field build</p>
          <h1 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">劇場訪綱建場</h1>
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">
            {clientName ? `已帶入客戶「${clientName}」的已知資料，` : ""}用文字或語音，跟著訪綱把場域建出來。
          </p>
          {isLoadingHandoff ? (
            <p className="text-xs font-medium text-muted-foreground">正在讀取拜訪準備包...</p>
          ) : handoffNotice ? (
            <div
              className="max-w-xl border-y border-hairline py-2 text-xs leading-5 text-muted-foreground"
              data-theater-build-handoff-notice="true"
              data-theater-build-handoff-notice-card-free="true"
            >
              <span className="font-semibold text-ink">{getHandoffNoticeLabel(handoffNotice.status)}</span>
              {[...handoffNotice.warnings, ...handoffNotice.missing].slice(0, 2).map((item) => (
                <span key={item} className="ml-2">
                  {item}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-medium text-ink">{clientName ?? "獨立建場"}</p>
            <p className="text-xs text-muted-foreground">{ready ? "可開演" : "待補資料"}</p>
          </div>
          <Button variant="monoOutline" onClick={() => setPanelOpen(true)}>
            <PanelRightOpen className="size-4" />
            場域建構包
          </Button>
        </div>
      </header>

      {handoffReview ? (
        <VisitSourceReviewPanel
          approvalError={sensitivityApprovalError}
          isApproving={isApprovingSensitivity}
          onApprove={handleApproveSensitiveHandoff}
          onReasonChange={setSensitivityReason}
          onRiskAcceptedChange={setRiskAccepted}
          packet={packet}
          reason={sensitivityReason}
          review={handoffReview}
          riskAccepted={riskAccepted}
        />
      ) : null}

      {clientBuildReview ? <ClientBuildSourceReviewPanel packet={packet} review={clientBuildReview} /> : null}

      {/* Conversation hero */}
      <section
        className="flex h-[calc(100dvh-13rem)] min-h-[480px] flex-col overflow-hidden border-y border-hairline bg-background"
        data-theater-build-workspace="true"
        data-theater-build-workspace-card-free="true"
      >
        <div className="flex flex-col gap-3 border-b border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-3">段落 {segmentLabel}</p>
            <h2 className="truncate text-base font-semibold text-ink">{segment.title}</h2>
          </div>
          <TheaterBuildStatusRail ready={ready} />
        </div>

        {/* Thread */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5" data-theater-build-thread="true">
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={message.role === "user" ? "ml-auto max-w-[78%]" : "mr-auto max-w-[82%]"}
              data-theater-build-message-row="true"
              data-theater-build-message-role={message.role}
            >
              <div
                className={
                  message.role === "user"
                    ? "whitespace-pre-wrap border-y border-hairline bg-ink px-3 py-2 text-sm leading-6 text-paper shadow-none"
                    : "whitespace-pre-wrap border-y border-hairline bg-paper px-3 py-2 text-sm leading-6 text-ink shadow-none"
                }
                data-theater-build-message="true"
                data-theater-build-message-card-free="true"
              >
                {stripSegmentMarker(message.content) || (isStreaming ? "思考中…" : "")}
              </div>
            </div>
          ))}
          <div ref={conversationEndRef} />
        </div>

        {error ? (
          <div className="flex items-start gap-2 border-t border-hairline bg-destructive/5 px-5 py-3 text-xs leading-5 text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-hairline px-4 py-3"
          data-theater-build-composer="true"
          data-theater-build-composer-card-free="true"
        >
          {voice.isBusy ? (
            <VoiceRecordingBar
              elapsedMs={voice.elapsedMs}
              transcribing={voice.isTranscribing}
              onCancel={voice.cancel}
              onStop={voice.stop}
            />
          ) : (
          <div
            className="border-y border-hairline bg-paper py-2 transition focus-within:border-ring"
            data-theater-build-command-dock="true"
            data-theater-build-command-dock-card-free="true"
            data-theater-build-command-dock-layout="composer-mode-tabs"
          >
            <div
              className="flex items-center justify-between gap-3 border-b border-hairline px-2 pb-2"
              data-theater-build-composer-mode-rail="true"
            >
              <div
                className="flex items-center gap-1"
                aria-label="建場輸入模式"
                data-theater-build-composer-mode-tabs="true"
                role="tablist"
              >
                {COMPOSER_MODE_TABS.map(({ id, label, Icon }) => {
                  const active = composerMode === id;

                  return (
                    <Tooltip key={id}>
                      <TooltipTrigger
                        render={
                          <Button
                            id={`theater-build-composer-mode-${id.toLowerCase()}`}
                            type="button"
                            variant={active ? "monoOutline" : "ghost"}
                            size="icon-sm"
                            role="tab"
                            aria-label={label}
                            aria-selected={active}
                            tabIndex={active ? 0 : -1}
                            data-theater-build-composer-mode-tab={id.toLowerCase()}
                            data-theater-build-composer-mode-tab-icon-only="true"
                            onClick={() => activateComposerMode(id)}
                            onKeyDown={(event) => handleComposerModeKeyDown(event, id)}
                          />
                        }
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                      </TooltipTrigger>
                      <TooltipContent>{label}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
              <p
                className="truncate text-xs font-medium text-muted-foreground"
                data-theater-build-composer-mode-summary="true"
              >
                {composerMode === "COMMENT" ? "情境註記" : inputMode === "VOICE" ? "語音回答" : "訪談回答"}
              </p>
            </div>
            <Textarea
              value={draft}
              onChange={(event) => handleDraftChange(event.target.value)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.nativeEvent.isComposing || isComposing)) return;
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={
                composerMode === "COMMENT"
                  ? "註記情境、氛圍、顧問提醒；不呼叫 AI…"
                  : inputMode === "VOICE"
                  ? "語音轉寫會出現在這裡，送出前可修正…"
                  : clientName && segmentIndex === 0
                    ? "例如：初次見面、保單健檢、理賠說明…"
                    : segment.coreQuestions[0]?.text ?? "輸入你的回答…"
              }
              disabled={isStreaming}
              aria-label={composerMode === "COMMENT" ? "情境註記" : inputMode === "VOICE" ? "語音轉寫，可手動修正後送出" : "你的回答"}
              className="min-h-20 resize-none rounded-none border-0 bg-transparent px-0 py-2 shadow-none focus-visible:border-transparent focus-visible:ring-0 disabled:bg-transparent"
              data-theater-build-input="true"
            />
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="min-w-0 px-1">
                {showVoiceComposerStatus ? (
                  <p
                    className={
                      "truncate text-xs leading-5 " +
                      (voice.error ? "text-destructive" : "text-ink-3")
                    }
                  >
                    {voice.error ?? "點麥克風開始錄音，說完一次轉成文字；不保存原始語音。"}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="monoOutline"
                        size="icon-lg"
                        aria-label={voiceButtonLabel}
                        onClick={handleMicClick}
                        disabled={isStreaming || voiceDisabled}
                      />
                    }
                  >
                    {voiceDisabled ? (
                      <MicOff className="size-4" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                  </TooltipTrigger>
                  <TooltipContent>{voiceButtonLabel}</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="submit"
                        variant="mono"
                        size="icon-lg"
                        aria-label={sendButtonLabel}
                        disabled={!draft.trim() || isStreaming}
                        data-theater-build-send="true"
                      />
                    }
                  >
                    {isStreaming ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  </TooltipTrigger>
                  <TooltipContent>{sendButtonLabel}</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
          )}
        </form>
      </section>

      {/* Secondary work — progressive disclosure in a right sheet */}
      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>場域建構包</SheetTitle>
            <SheetDescription>角色、關係、已確認/推論/未知與手動補素材都收在這裡，需要時再展開。</SheetDescription>
          </SheetHeader>

          <div
            className="px-4 pb-8"
            data-theater-build-package-sheet="true"
            data-theater-build-package-sheet-card-free="true"
            data-theater-build-package-sheet-layout="icon-tabs-focused-panel"
          >
            <div
              className="grid grid-cols-5 border-y border-hairline"
              aria-label="場域建構包分頁"
              data-theater-build-package-sheet-tabs="true"
              role="tablist"
            >
              {PACKAGE_SHEET_TABS.map(({ id, label, Icon }) => {
                const active = packageSheetView === id;

                return (
                  <button
                    key={id}
                    id={`theater-build-package-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-label={label}
                    aria-controls={`theater-build-package-panel-${id}`}
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    data-active={active ? "true" : undefined}
                    data-theater-build-package-sheet-tab={id}
                    data-theater-build-package-sheet-tab-icon-only="true"
                    className={
                      "inline-flex h-11 items-center justify-center border-b-2 border-b-transparent bg-transparent text-muted-foreground transition-colors hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                      (active ? "bg-background text-ink hover:text-ink" : "")
                    }
                    style={active ? { borderBottomColor: "var(--ring)" } : undefined}
                    onClick={() => activatePackageSheetView(id)}
                    onKeyDown={(event) => handlePackageSheetTabKeyDown(event, id)}
                  >
                    <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div
              id={`theater-build-package-panel-${packageSheetView}`}
              className="pt-5"
              aria-labelledby={`theater-build-package-tab-${packageSheetView}`}
              data-theater-build-package-sheet-panel={packageSheetView}
              role="tabpanel"
            >
              {packageSheetView === "summary" ? (
                <PanelSection icon={<Theater className="size-4 text-[#1A3A6B]" />} title="場域概要">
                  <div
                    className="divide-y divide-hairline border-y border-hairline"
                    data-theater-build-draft-summary-rail="true"
                    data-theater-build-draft-summary-rail-card-free="true"
                  >
                    <DraftRow label="狀態" value={ready ? "可開演" : "待補資料"} tone={ready ? "ok" : "warn"} />
                    <DraftRow label="焦點客戶" value={packet.focusClient ?? "待確認"} />
                    <DraftRow label="演練場景" value={packet.scenario ?? "待確認"} />
                    <DraftRow label="陪演角色" value={`${packet.routeBCompatibility.npcCount}/${packet.routeBCompatibility.maxNpcCount} 位`} />
                  </div>
                </PanelSection>
              ) : null}

              {packageSheetView === "characters" ? (
                <PanelSection title="角色">
                <div
                  className="divide-y divide-hairline border-y border-hairline"
                  data-theater-build-character-rail="true"
                  data-theater-build-character-rail-card-free="true"
                >
                  {packet.characters.length ? packet.characters.map((character) => (
                    <div
                      key={character.id}
                      className="py-2"
                      data-theater-build-character-row="true"
                      data-theater-build-character-row-card-free="true"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{character.displayName}</p>
                        <Badge variant="outline">{ROLE_LABEL[character.role]}</Badge>
                      </div>
                      {character.personaHints.length ? (
                        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                          {character.personaHints.map((hint) => hint.label).join("；")}
                        </p>
                      ) : null}
                    </div>
                  )) : (
                    <p className="py-3 text-sm leading-6 text-muted-foreground">尚未建立角色；可到補素材加入陪演角色。</p>
                  )}
                </div>
                </PanelSection>
            ) : null}

              {packageSheetView === "materials" ? (
                <PanelSection title="素材分層">
                  <div
                    className="divide-y divide-hairline border-y border-hairline"
                    data-theater-build-material-rail="true"
                    data-theater-build-material-rail-card-free="true"
                  >
                    <DraftList icon={<CheckCircle2 className="size-3.5 text-[#2E7D32]" />} title="已確認事實" items={packet.confirmedFacts} empty="尚無可採用的確認事實。" />
                    <DraftList icon={<Lightbulb className="size-3.5 text-amber-600" />} title="推論（保留推論語氣）" items={packet.inferredPersona} empty="尚無推論。" />
                    <DraftList icon={<CircleHelp className="size-3.5 text-sky-600" />} title="待確認 / 旁白補問" items={[...packet.unknowns, ...packet.narratorQuestions]} empty="目前沒有待補問項。" />
                    {packet.objections.length ? <DraftList icon={<AlertTriangle className="size-3.5 text-rose-600" />} title="可能異議" items={packet.objections} empty="" /> : null}
                    {packet.sensitiveNotes.length ? <DraftList icon={<AlertTriangle className="size-3.5 text-rose-600" />} title="敏感點（演練時輕碰）" items={packet.sensitiveNotes} empty="" /> : null}
                  </div>
                </PanelSection>
              ) : null}

              {packageSheetView === "add" ? (
                <PanelSection icon={<Plus className="size-4 text-[#1A3A6B]" />} title="手動補素材">
                  <AddMaterialForm onAdd={addMaterial} />
                </PanelSection>
              ) : null}

              {packageSheetView === "start" ? (
                <PanelSection icon={<Sparkles className="size-4 text-[#1A3A6B]" />} title="完成建場">
                  {completed ? (
                    <p
                      className="border-y border-hairline py-2 text-sm leading-6 text-muted-foreground"
                      data-theater-build-completion-note-card-free="true"
                    >
                      場域建構包已確認，正在進入 Route B 多角色劇場舞台。
                    </p>
                  ) : (
                    <p
                      className="border-y border-hairline py-2 text-sm leading-6 text-muted-foreground"
                      data-theater-build-completion-note-card-free="true"
                    >
                      {ready ? "已具備焦點客戶、場景與確認事實，可以建立 Route B 多角色劇場。" : "仍缺焦點客戶、場景或確認事實，可以繼續訪談或手動補素材。"}
                    </p>
                  )}
                  {routeBStartError ? <p className="mt-2 text-xs font-medium text-destructive">{routeBStartError}</p> : null}
                  <Button
                    variant="mono"
                    className="mt-3 w-full"
                    disabled={!ready || completed || isStartingRouteB}
                    onClick={handleStartRouteBSession}
                  >
                    {isStartingRouteB ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                    建立 Route B 劇場
                  </Button>
                </PanelSection>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function PanelSection({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function TheaterBuildStatusRail({ ready }: { ready: boolean }) {
  const Icon = ready ? CheckCircle2 : AlertTriangle;

  return (
    <div
      className="flex shrink-0 items-center gap-2 border-y border-hairline py-1.5 text-xs font-semibold text-ink"
      data-theater-build-status-rail="true"
      data-theater-build-status-rail-card-free="true"
      data-theater-build-status={ready ? "ready" : "needs-info"}
    >
      <Icon className="size-3.5 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
      <span>{ready ? "可開演" : "待補資料"}</span>
    </div>
  );
}

function VisitSourceReviewPanel({
  approvalError,
  isApproving,
  onApprove,
  onReasonChange,
  onRiskAcceptedChange,
  packet,
  reason,
  review,
  riskAccepted,
}: {
  approvalError: string | null;
  isApproving: boolean;
  onApprove: () => void;
  onReasonChange: (value: string) => void;
  onRiskAcceptedChange: (value: boolean) => void;
  packet: TheaterBuildPacket;
  reason: string;
  review: HandoffReview;
  riskAccepted: boolean;
}) {
  const blocked = review.handoff.status === "BLOCKED_SENSITIVE";
  const sourceCounts = review.handoff.sourceSummary.sourceCounts;
  const canApprove = reason.trim().length >= 8 && riskAccepted && !isApproving;
  const meetingSignalCards = getMeetingSignalStageCards(review.handoff.knownMaterials);
  const meetingSignalNarratorPreviews = getMeetingSignalNarratorPreviews(packet.narratorQuestions);
  const relationshipEdgeShadow = getRelationshipEdgeShadowSummary(review.handoff.knownMaterials);
  const familyProfileFields = getFamilyProfileStageFields(review.handoff.knownMaterials);

  return (
    <section
      className="border-y border-hairline bg-background py-4"
      data-theater-build-source-review="visit"
      data-theater-build-source-review-card-free="true"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={blocked ? "destructive" : review.handoff.status === "READY" ? "success" : "outline"}>
              {getHandoffNoticeLabel(review.handoff.status)}
            </Badge>
            <span className="text-sm font-semibold text-ink">準備包來源審查</span>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            已從 {review.client.name} 的準備包整理角色、關係、提問依據與待確認項；推論與未知會停留在建構包，不會寫回 CRM 事實。
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-left sm:min-w-[34rem] md:grid-cols-6">
          <SourceCountPill label="目標" value={sourceCounts.objectives} />
          <SourceCountPill label="提問" value={sourceCounts.spinQuestions} />
          <SourceCountPill label="依據" value={sourceCounts.questionEvidence} />
          <SourceCountPill label="會議" value={sourceCounts.meetingRelationshipSignals ?? 0} />
          <SourceCountPill label="人物欄位" value={sourceCounts.familyProfileFields ?? familyProfileFields.length} />
          <SourceCountPill
            label="邊候選"
            value={sourceCounts.relationshipEdgeShadowCandidates ?? relationshipEdgeShadow?.candidateEdges ?? 0}
          />
        </div>
      </div>

      {blocked ? (
        <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-destructive">高敏感客戶需先確認使用邊界</p>
              <p className="mt-1 text-sm leading-6 text-destructive/85">
                請記錄本次演練理由，並確認只把準備包內容用於內部訓練，不當成正式客戶溝通紀錄。
              </p>
              <Textarea
                value={reason}
                onChange={(event) => onReasonChange(event.target.value)}
                placeholder="例：內部演練加保溝通，僅使用已確認準備包素材，不外傳、不寫回 CRM。"
                aria-label="高敏感建場理由"
                className="mt-3 min-h-20 resize-none border-destructive/30 bg-background"
              />
              <label className="mt-3 flex items-start gap-2 text-sm leading-6 text-destructive/90">
                <input
                  type="checkbox"
                  checked={riskAccepted}
                  onChange={(event) => onRiskAcceptedChange(event.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-destructive/40"
                />
                <span>我確認本次劇場只作內部訓練，已理解高敏感資料使用風險。</span>
              </label>
              {approvalError ? <p className="mt-2 text-xs font-medium text-destructive">{approvalError}</p> : null}
              <Button type="button" variant="mono" className="mt-3 rounded-lg" onClick={onApprove} disabled={!canApprove}>
                {isApproving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                確認並重新建場
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-x-6 gap-y-3 lg:grid-cols-3">
        <SourcePreviewList title="已知事實" items={packet.confirmedFacts} empty="目前沒有確認事實。" />
        <SourcePreviewList title="推論線索" items={packet.inferredPersona} empty="目前沒有推論線索。" />
        <SourcePreviewList
          title="待確認"
          items={[...packet.unknowns, ...packet.narratorQuestions, ...review.handoff.missing]}
          empty="目前沒有待確認項。"
        />
      </div>

      {meetingSignalCards.length ? (
        <MeetingSignalStageReview cards={meetingSignalCards} narratorQuestions={meetingSignalNarratorPreviews} />
      ) : null}

      {familyProfileFields.length ? <FamilyProfileStageReview fields={familyProfileFields} /> : null}

      {relationshipEdgeShadow ? <RelationshipEdgeShadowReadiness summary={relationshipEdgeShadow} /> : null}

      {review.handoff.warnings.length ? (
        <div className="mt-3 border-t border-hairline pt-3 text-xs leading-5 text-muted-foreground">
          <span className="font-semibold text-ink">注意事項：</span>
          {review.handoff.warnings.slice(0, 3).join("；")}
        </div>
      ) : null}
    </section>
  );
}

function FamilyProfileStageReview({ fields }: { fields: FamilyProfileStageField[] }) {
  const knownFields = fields.filter((field) => field.status !== "UNKNOWN").length;
  const unknownFields = fields.length - knownFields;

  return (
    <div
      className="mt-4 border-y border-hairline py-3"
      data-family-profile-stage-review="true"
      data-theater-build-stage-review-card-free="true"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">人物 profile grounding</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            關係圖人物的職位、財務依賴、狀態與關係脈絡會以 fact / inference / unknown 進入建場包。
          </p>
        </div>
        <Badge variant="outline" className="w-fit tabular-nums">
          {knownFields} 已知 / {unknownFields} 待確認
        </Badge>
      </div>

      <div className="mt-3 grid gap-x-5 gap-y-0 md:grid-cols-2">
        {fields.slice(0, 4).map((field) => (
          <article
            key={field.id}
            className="min-w-0 border-t border-hairline py-2"
            data-theater-build-stage-row-card-free="true"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {FAMILY_PROFILE_STATUS_LABEL[field.status]}
              </Badge>
              <span className="rounded-full border border-hairline bg-paper px-2 py-0.5 text-[10px] text-muted-foreground">
                {field.relation}
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-semibold leading-5 text-ink">
              {field.person}・{field.label}
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{field.value}</p>
            {field.sourceRefs.length ? (
              <p className="mt-2 line-clamp-1 text-[10px] text-muted-foreground">
                來源：{field.sourceRefs.slice(0, 2).join("、")}
              </p>
            ) : null}
          </article>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        Stage-only：只讀 allowlisted metadata.profile；不寫回關係圖、VisitPlan、CRM 事實或 DB，不顯示 raw metadata。
      </p>
    </div>
  );
}

function MeetingSignalStageReview({
  cards,
  narratorQuestions,
}: {
  cards: MeetingSignalStageCard[];
  narratorQuestions: string[];
}) {
  return (
    <div
      className="mt-4 border-y border-hairline py-3"
      data-meeting-signal-stage-cards="true"
      data-theater-build-stage-review-card-free="true"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">會議關係訊號舞台卡</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            AI Meeting 衍生的關係線索會以 fact / inference / unknown chip 進入劇場建場；此區只作舞台 grounding。
          </p>
        </div>
        <Badge variant="outline" className="w-fit tabular-nums">
          {cards.length} 張
        </Badge>
      </div>

      <div className="mt-3 grid gap-x-5 gap-y-0 md:grid-cols-2">
        {cards.slice(0, 4).map((card, index) => (
          <article
            key={card.id ?? `meeting-signal-card-${index}`}
            className="min-w-0 border-t border-hairline py-2"
            data-theater-build-stage-row-card-free="true"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {MEETING_SIGNAL_STATUS_LABEL[card.status]}
              </Badge>
              <span className="rounded-full border border-hairline bg-paper px-2 py-0.5 text-[10px] text-muted-foreground">
                {getMeetingSignalPriorityLabel(card.priority)}
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-semibold leading-5 text-ink">
              {card.summary || "會議關係訊號待補摘要"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
              <span className="rounded-full border border-hairline bg-paper px-2 py-0.5">
                來源：{card.sourceLabel || "AI Meeting"}
              </span>
              {card.sourceType ? (
                <span className="rounded-full border border-hairline bg-paper px-2 py-0.5">
                  類型：{card.sourceType}
                </span>
              ) : null}
              <span className="rounded-full border border-hairline bg-paper px-2 py-0.5">
                動作：{getMeetingSignalActionLabel(card.action)}
              </span>
            </div>
            {card.prompt ? (
              <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">旁白提問：{card.prompt}</p>
            ) : null}
          </article>
        ))}
      </div>

      {narratorQuestions.length ? (
        <div
          className="mt-3 border-t border-hairline pt-3"
          data-meeting-signal-narrator-preview="true"
          data-theater-build-narrator-preview-card-free="true"
        >
          <p className="text-xs font-semibold text-ink">旁白補問 preview</p>
          <ul className="mt-1 space-y-1">
            {narratorQuestions.slice(0, 2).map((question, index) => (
              <li key={`${question}-${index}`} className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                {question}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        Stage-only：不寫回關係圖、VisitPlan 或 CRM 事實；若要持久化確認狀態，仍需 product/schema decision。
      </p>
    </div>
  );
}

function RelationshipEdgeShadowReadiness({ summary }: { summary: RelationshipEdgeShadowStageSummary }) {
  const boundaryOk =
    !summary.clientFacingDraftEdgesReturned &&
    !summary.formalSchemaApproved &&
    !summary.writesRelationshipGraph &&
    !summary.writesVisitPlan &&
    !summary.writesConfirmedCrmFact &&
    !summary.persistedToDatabase;
  const hasWarnings = summary.warningCodes.length > 0 || summary.unsupportedRelationCount > 0;

  return (
    <div
      className="mt-4 border-y border-hairline py-3"
      data-edge-shadow-readiness="true"
      data-theater-build-edge-shadow-card-free="true"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">關係邊 readiness</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            人物關係圖已先整理為劇場可讀的安全摘要；正式 RelationshipEdge schema 尚未核可。
          </p>
        </div>
        <Badge variant={boundaryOk ? "outline" : "destructive"} className="w-fit tabular-nums">
          {summary.candidateEdges} 條候選
        </Badge>
      </div>

      <div className="mt-3 grid gap-x-5 gap-y-0 md:grid-cols-3">
        <div className="border-t border-hairline py-2" data-theater-build-edge-shadow-row-card-free="true">
          <p className="text-[11px] text-muted-foreground">來源人物</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{summary.sourceMembers}</p>
        </div>
        <div className="border-t border-hairline py-2" data-theater-build-edge-shadow-row-card-free="true">
          <p className="text-[11px] text-muted-foreground">關係型別</p>
          <p className="mt-1 line-clamp-2 text-xs font-medium leading-5 text-ink">
            {formatMaterialList(summary.edgeTypes, "尚無候選")}
          </p>
        </div>
        <div className="border-t border-hairline py-2" data-theater-build-edge-shadow-row-card-free="true">
          <p className="text-[11px] text-muted-foreground">事實狀態</p>
          <p className="mt-1 line-clamp-2 text-xs font-medium leading-5 text-ink">
            {formatMaterialList(summary.factStatus, "尚無狀態")}
          </p>
        </div>
      </div>

      {hasWarnings ? (
        <div className="mt-3 border-t border-hairline pt-3 text-xs leading-5 text-muted-foreground">
          <span className="font-semibold text-ink">需後續確認：</span>
          {summary.warningCodes.length ? formatMaterialList(summary.warningCodes, "無 warning code") : "無 warning code"}
          {summary.unsupportedRelationCount ? `；含 ${summary.unsupportedRelationCount} 類尚未支援的關係描述。` : ""}
        </div>
      ) : null}

      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        Readiness-only：不回傳草稿邊內容、不寫回關係圖、VisitPlan 或 CRM 事實、不持久化 DB；正式 schema 仍需 migration
        approval。
      </p>
    </div>
  );
}

function ClientBuildSourceReviewPanel({ packet, review }: { packet: TheaterBuildPacket; review: ClientBuildReview }) {
  const blocked = review.build.status === "BLOCKED_SENSITIVE";
  const sourceCounts = review.build.sourceSummary.sourceCounts;

  return (
    <section
      className="border-y border-hairline bg-background py-4"
      data-theater-build-source-review="client"
      data-theater-build-source-review-card-free="true"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={blocked ? "destructive" : review.build.status === "READY" ? "success" : "outline"}>
              {getClientBuildNoticeLabel(review.build.status)}
            </Badge>
            <span className="text-sm font-semibold text-ink">客戶資料來源審查</span>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            已從 {review.client.name} 的 owner-scoped 客戶資料整理場域素材；推論與未知會停留在建構包，不會寫回 CRM 事實。
          </p>
        </div>
        <div className="grid grid-cols-4 gap-x-4 gap-y-2 text-left sm:min-w-80">
          <SourceCountPill label="關係" value={sourceCounts.familyMembers} />
          <SourceCountPill label="保單" value={sourceCounts.policies} />
          <SourceCountPill label="推論" value={sourceCounts.aiTags} />
          <SourceCountPill label="待補" value={sourceCounts.complianceMissing} />
        </div>
      </div>

      {blocked ? (
        <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-destructive">高敏感客戶不可從客戶清單直建場</p>
              <p className="mt-1 text-sm leading-6 text-destructive/85">
                請先建立拜訪準備包，並在準備包進劇場時填寫 reason/riskAccepted audit；本頁只保留來源審查，不允許確認場域建構包。
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-x-6 gap-y-3 lg:grid-cols-3">
        <SourcePreviewList title="已知事實" items={packet.confirmedFacts} empty="目前沒有確認事實。" />
        <SourcePreviewList title="推論線索" items={packet.inferredPersona} empty="目前沒有推論線索。" />
        <SourcePreviewList
          title="待確認"
          items={[...packet.unknowns, ...packet.narratorQuestions, ...review.build.missing]}
          empty="目前沒有待確認項。"
        />
      </div>

      {review.build.warnings.length ? (
        <div className="mt-3 border-t border-hairline pt-3 text-xs leading-5 text-muted-foreground">
          <span className="font-semibold text-ink">注意事項：</span>
          {review.build.warnings.slice(0, 3).join("；")}
        </div>
      ) : null}
    </section>
  );
}

function SourceCountPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-l border-hairline pl-3" data-theater-build-source-count-card-free="true">
      <p className="text-lg font-semibold tabular-nums text-ink">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function SourcePreviewList({ empty, items, title }: { empty: string; items: string[]; title: string }) {
  return (
    <div className="border-t border-hairline py-3" data-theater-build-source-preview-list-card-free="true">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">{title}</p>
        <span className="text-xs tabular-nums text-muted-foreground">{items.length}</span>
      </div>
      {items.length ? (
        <ul className="mt-2 space-y-1">
          {items.slice(0, 3).map((item, index) => (
            <li key={`${title}-${index}`} className="line-clamp-2 text-xs leading-5 text-muted-foreground">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function DraftRow({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2" data-theater-build-draft-row-card-free="true">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={
          "text-right text-sm font-semibold " +
          (tone === "ok" ? "text-[#2E7D32]" : tone === "warn" ? "text-amber-700" : "text-ink")
        }
      >
        {value}
      </span>
    </div>
  );
}

function DraftList({ icon, title, items, empty }: { icon: React.ReactNode; title: string; items: string[]; empty: string }) {
  if (!items.length && !empty) return null;
  return (
    <div className="py-2" data-theater-build-draft-list-card-free="true">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
        {icon}
        {title}
        <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">{items.length}</span>
      </p>
      {items.length ? (
        <ul className="mt-2 space-y-1">
          {items.map((item, index) => (
            <li key={index} className="text-xs leading-5 text-muted-foreground">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function AddMaterialForm({ onAdd }: { onAdd: (text: string, dataClass: DataClass, category: MaterialCategory) => void }) {
  const [text, setText] = useState("");
  const [dataClass, setDataClass] = useState<DataClass>("fact");
  const [category, setCategory] = useState<MaterialCategory>("focus");

  return (
    <div className="space-y-3" data-theater-build-add-material-form="true" data-theater-build-add-material-layout="compact-popover">
      <div
        className="flex items-center justify-between gap-3 border-y border-hairline py-2"
        data-theater-build-add-material-settings-summary="true"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{CATEGORY_LABEL[category]}</p>
          <p className="truncate text-xs text-muted-foreground">{CLASS_LABEL[dataClass]}</p>
        </div>
        <Popover>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="調整素材分類與可信度"
                data-theater-build-add-material-settings-trigger="true"
              />
            }
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="bottom"
            className="w-80 rounded-md border border-hairline bg-popover p-0 shadow-none ring-0"
            data-theater-build-add-material-settings-popover="true"
          >
            <PopoverHeader className="border-b border-hairline p-3">
              <PopoverTitle className="text-sm">素材設定</PopoverTitle>
            </PopoverHeader>
            <div className="space-y-4 p-3">
              <div data-theater-build-add-material-category-options="true">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">類別</p>
                <div className="mt-2 divide-y divide-hairline border-y border-hairline">
                  {CATEGORY_OPTIONS.map(({ id, Icon }) => {
                    const selected = category === id;

                    return (
                      <button
                        key={id}
                        type="button"
                        className={
                          "flex min-h-9 w-full items-center gap-2 px-1 text-left text-sm transition-colors hover:bg-paper-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                          (selected ? "font-semibold text-ink" : "text-muted-foreground")
                        }
                        aria-pressed={selected}
                        data-selected={selected ? "true" : undefined}
                        data-theater-build-add-material-category-option={id}
                        onClick={() => setCategory(id)}
                      >
                        <Icon className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{CATEGORY_LABEL[id]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div data-theater-build-add-material-class-options="true">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">可信度</p>
                <div className="mt-2 grid grid-cols-3 border-y border-hairline">
                  {DATA_CLASS_OPTIONS.map(({ id, Icon }) => {
                    const selected = dataClass === id;

                    return (
                      <button
                        key={id}
                        type="button"
                        className={
                          "flex min-h-10 flex-col items-center justify-center gap-1 border-r border-hairline px-1 text-center text-[11px] transition-colors last:border-r-0 hover:bg-paper-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                          (selected ? "font-semibold text-ink" : "text-muted-foreground")
                        }
                        aria-pressed={selected}
                        data-selected={selected ? "true" : undefined}
                        data-theater-build-add-material-class-option={id}
                        onClick={() => setDataClass(id)}
                      >
                        <Icon className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{CLASS_LABEL[id]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={category === "role" ? "例：王太太｜或 王太太|DECISION_MAKER" : "輸入內容…"}
        className="min-h-16 resize-none"
        aria-label="素材內容"
      />
      <Button
        type="button"
        variant="monoOutline"
        className="w-full"
        disabled={!text.trim()}
        onClick={() => {
          onAdd(text, dataClass, category);
          setText("");
        }}
      >
        <Plus className="size-4" />
        加入建構包
      </Button>
    </div>
  );
}

type VisitTheaterHandoffResponse = {
  client: {
    id: string;
    name: string;
    sensitivityLevel?: "NORMAL" | "SENSITIVE" | "HIGHLY_SENSITIVE";
    kycStatus?: string;
  };
  visitPlan: {
    id: string;
    purpose: string;
    status: string;
  };
  handoff: {
    status: VisitTheaterHandoffStatus;
    knownMaterials: string[];
    warnings: string[];
    missing: string[];
    sourceSummary: {
      clientId: string;
      visitPlanId: string;
      sourceCounts: {
        objectives: number;
        spinQuestions: number;
        questionEvidence: number;
        familyMembers: number;
        policies: number;
        objections: number;
        visitMaterials: number;
        relationshipConfirmationCards: number;
        meetingRelationshipSignals: number;
        relationshipEdgeShadowCandidates: number;
        familyProfileFields: number;
      };
    };
    packet: TheaterBuildPacket;
  };
};

type TheaterClientBuildResponse = {
  client: {
    id: string;
    name: string;
    occupation: string;
    annualIncome: number;
    status: string;
    sensitivityLevel: "NORMAL" | "SENSITIVE" | "HIGHLY_SENSITIVE";
    kycStatus: string;
  };
  build: {
    status: VisitTheaterHandoffStatus;
    knownMaterials: string[];
    warnings: string[];
    missing: string[];
    sourceSummary: {
      clientId: string;
      sourceCounts: {
        familyMembers: number;
        policies: number;
        aiTags: number;
        complianceMissing: number;
      };
    };
    packet: TheaterBuildPacket;
  };
};

function getHandoffNoticeLabel(status: VisitTheaterHandoffStatus) {
  if (status === "READY") return "準備包已帶入";
  if (status === "BLOCKED_SENSITIVE") return "敏感資料暫停";
  return "準備包需補資料";
}

function getClientBuildNoticeLabel(status: VisitTheaterHandoffStatus) {
  if (status === "READY") return "客戶資料已帶入";
  if (status === "BLOCKED_SENSITIVE") return "敏感資料暫停";
  return "客戶資料需補資料";
}
