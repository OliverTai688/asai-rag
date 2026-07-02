"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";
import {
  AlertCircle,
  ArrowLeft,
  AudioLines,
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  Lightbulb,
  ListChecks,
  Loader2,
  Mic,
  NotebookPen,
  Pencil,
  Pin,
  Plus,
  RefreshCcw,
  ScrollText,
  Trash2,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Upload,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  MEETING_DATA_CLASS_LABEL,
  type MeetingActionItem,
  type MeetingCitation,
  type MeetingDataClass,
  type MeetingParticipant,
  type MeetingSummaryItem,
} from "@/domains/interview/meeting";
import {
  attachFeedbackAdvisorContextToMeetingWritebackCandidates,
  type MeetingWritebackCandidateReviewContext,
} from "@/domains/interview/meeting-writeback-boundary";
import {
  buildMeetingRouteBStateProposalWritebackBridge,
  type MeetingRouteBStateProposalWritebackBridge,
} from "@/domains/interview/meeting-route-b-state-proposal-writeback-bridge";
import {
  buildMeetingRouteBFeedbackAdvisorWritebackBridge,
  type MeetingRouteBFeedbackAdvisorWritebackBridge,
} from "@/domains/interview/meeting-route-b-feedback-advisor-writeback-bridge";
import type { VisitRouteBRedLineContext } from "@/domains/visit/route-b-red-line-context";
import type { VisitRouteBStateProposalContext } from "@/domains/visit/route-b-state-proposal-context";
import type { VisitRouteBFeedbackAdvisorContext } from "@/domains/visit/route-b-feedback-advisor-context";

type MeetingPhase = "capture" | "summarize" | "act";
type CaptureMode = "meeting" | "note";
type TurnSource = "MANUAL_NOTE" | "VOICE_FINAL_TRANSCRIPT";
type BootstrapState = "loading" | "ready" | "error";
type RequestState = "idle" | "saving" | "summarizing";
type WritebackState = "idle" | "loading" | "saving";
type MeetingWritebackCandidateKind = "CONFIRMED_FACT" | "INFERENCE" | "UNKNOWN" | "ACTION_ITEM";
type MeetingWritebackTarget = "CRM_CANDIDATE" | "INTERVIEW_INSIGHT" | "FOLLOW_UP_TASK" | "BLOCKED";
type MeetingWritebackSensitivity = "NORMAL" | "SENSITIVE" | "HIGHLY_SENSITIVE";

interface MeetingWorkspaceProps {
  planId?: string;
  clientId?: string;
  initialSessionId?: string;
  initialNoteDraft?: string;
  preferExistingSession?: boolean;
  routeBRedLineContext?: MeetingRouteBRedLineContextDto | null;
  routeBRedLineContextError?: string | null;
  routeBRedLineContextLoading?: boolean;
  routeBFeedbackAdvisorContext?: MeetingRouteBFeedbackAdvisorContextDto | null;
  routeBFeedbackAdvisorContextError?: string | null;
  routeBFeedbackAdvisorContextLoading?: boolean;
  routeBStateProposalContext?: MeetingRouteBStateProposalContextDto | null;
  routeBStateProposalContextError?: string | null;
  routeBStateProposalContextLoading?: boolean;
  backHref: string;
  backLabel?: string;
}

export interface MeetingRouteBRedLineContextDto {
  status: "READY" | "NO_ROUTE_B_SESSION" | "NO_FEEDBACK_REVIEW" | "NO_ACTION_CONTEXT";
  routeBRedLineContext?: VisitRouteBRedLineContext;
  summary: VisitRouteBRedLineContext["summary"];
  proof: {
    ownerScopedVisitPlan: true;
    ownerScopedTheaterSessionLookup: true;
    browserSuppliedTheaterSessionId: false;
    browserSuppliedPersonId: false;
    providerCallAttempted: false;
    aiUsageLogWritten: false;
    writesConfirmedCrmFact: false;
    triggersExternalNotification: false;
  };
}

export interface MeetingRouteBStateProposalContextDto {
  status: "READY" | "NO_ROUTE_B_SESSION" | "NO_FEEDBACK_REVIEW" | "NO_STATE_PROPOSALS";
  routeBStateProposalContext?: VisitRouteBStateProposalContext;
  summary: VisitRouteBStateProposalContext["summary"];
  proof: {
    ownerScopedVisitPlan: true;
    ownerScopedTheaterSessionLookup: true;
    browserSuppliedTheaterSessionId: false;
    browserSuppliedPersonId: false;
    providerCallAttempted: false;
    aiUsageLogWritten: false;
    writesConfirmedCrmFact: false;
    writesRelationshipGraph: false;
    writesVisitPlan: false;
  };
}

export interface MeetingRouteBFeedbackAdvisorContextDto {
  status: "READY" | "NO_ROUTE_B_SESSION" | "NO_FEEDBACK_REVIEW" | "NO_FEEDBACK_PROFILE_CONTEXT";
  routeBFeedbackAdvisorContext?: VisitRouteBFeedbackAdvisorContext;
  summary: VisitRouteBFeedbackAdvisorContext["summary"];
  proof: {
    ownerScopedVisitPlan: true;
    ownerScopedTheaterSessionLookup: true;
    browserSuppliedTheaterSessionId: false;
    browserSuppliedPersonId: false;
    providerCallAttempted: false;
    aiUsageLogWritten: false;
    writesRelationshipGraph: false;
    writesVisitPlan: false;
    writesClientProfile: false;
    writesPolicy: false;
    writesConfirmedCrmFact: false;
  };
}

interface MeetingSessionDto {
  id: string;
  clientId: string | null;
  status: string;
  title: string | null;
  startedAt: string;
  updatedAt: string;
}

interface MeetingTurnDto {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  modality: "TEXT" | "VOICE_REALTIME" | "VOICE_TRANSCRIPT_FALLBACK";
  content: string;
  transcriptFinal: boolean;
  outlineSegmentId: string | null;
  occurredAt: string;
  createdAt: string;
}

interface MeetingMemoryDto {
  id: string;
  clientId: string | null;
  turnId: string | null;
  dataClass: string;
  visibilityScope: string;
  text: string;
  evidenceText: string | null;
  importance: number;
  createdAt: string;
}

interface MeetingMemoryRailDto {
  total: number;
  confirmed: number;
  inferences: number;
  unknowns: number;
  memberPrivate: number;
  clientLinked: number;
}

interface MeetingSafetyDto {
  scopeSource: "server_session";
  visibilityScope: "member-private";
  providerCallAttempted: boolean;
  aiUsageLogRequired: boolean;
  rawAudioStored?: false;
  rawProviderPayloadStored?: false;
  rawPrivateTranscriptSidecarStored?: false;
  storesAudioBinary?: false;
  storesRawProviderPayload?: false;
  storesRawPrivateTranscriptSidecar?: false;
  writesConfirmedCrmFact: false;
  aiUsageLogWritten?: false;
}

interface MeetingSessionSnapshotDto {
  session: MeetingSessionDto;
  turns: MeetingTurnDto[];
  memories: MeetingMemoryDto[];
  memoryRail: MeetingMemoryRailDto;
  safety: MeetingSafetyDto;
}

interface PersistedMeetingSummaryDto {
  id: string;
  sessionId: string;
  generatedBy: string;
  headline: string;
  summary: string;
  decisions: MeetingSummaryItem[];
  actionItems: MeetingActionItem[];
  openQuestions: MeetingSummaryItem[];
  participants: MeetingParticipant[];
  citations: MeetingCitation[];
  sourceTurnIds: string[];
  sourceMemoryIds: string[];
  provider: string | null;
  model: string | null;
  usageLogId: string | null;
  guardEvidence: {
    providerCallAttempted: boolean;
    dbWriteAttempted: false;
    storesAudioBinary: false;
    storesPrivateTranscript: false;
    writesConfirmedCrmFact: false;
    generatedBy: "deterministic-skeleton" | "provider-json";
  } | null;
  createdAt: string;
  updatedAt: string;
}

type MeetingSummaryReadResponse =
  | {
      status: "found";
      summary: PersistedMeetingSummaryDto;
      safety: MeetingSafetyDto;
    }
  | {
      status: "empty";
      safety: MeetingSafetyDto;
    };

type MeetingSessionLatestResponse =
  | {
      status: "found";
      snapshot: MeetingSessionSnapshotDto;
    }
  | {
      status: "empty";
      safety: MeetingSafetyDto;
    };

interface MeetingSummaryWriteResponse {
  status: "created" | "updated";
  summary: PersistedMeetingSummaryDto;
  safety: MeetingSafetyDto;
}

interface MeetingWritebackCandidateDto {
  id: string;
  kind: MeetingWritebackCandidateKind;
  sourceType: "MEETING_DECISION" | "MEETING_ACTION_ITEM" | "MEETING_OPEN_QUESTION";
  sourceItemId: string;
  text: string;
  target: MeetingWritebackTarget;
  dataClass: MeetingDataClass;
  sensitivity: MeetingWritebackSensitivity;
  citationTurnIds: string[];
  supportingMemoryIds: string[];
  canSelect: boolean;
  requiresReason: boolean;
  reasonHint?: string;
  blockedReason?: string;
  crmWritebackCandidate: boolean;
  writesConfirmedCrmFact: false;
  reviewContext?: MeetingWritebackCandidateReviewContext[];
}

interface MeetingWritebackSafetyDto {
  scopeSource: "server_session";
  visibilityScope: "member-private";
  providerCallAttempted: false;
  aiUsageLogRequired: false;
  aiUsageLogWritten: false;
  storesAudioBinary: false;
  storesRawProviderPayload: false;
  storesRawPrivateTranscriptSidecar: false;
  writesConfirmedCrmFact: false;
  crmFactRequiresHumanConfirmation: true;
  inferenceNeverCrmFact: true;
  actionItemsCreateTasksOnly: true;
}

interface MeetingWritebackReadyDto {
  status: "ready";
  sessionId: string;
  clientId: string | null;
  clientSensitivity: "NORMAL" | "SENSITIVE" | "HIGHLY_SENSITIVE" | null;
  summary: {
    id: string;
    headline: string;
    schemaVersion: string;
    sourceTurnIds: string[];
    sourceMemoryIds: string[];
  };
  sourceCounts: {
    decisions: number;
    actionItems: number;
    openQuestions: number;
  };
  candidates: MeetingWritebackCandidateDto[];
  safety: MeetingWritebackSafetyDto;
}

interface MeetingWritebackSummaryRequiredDto {
  status: "summary_required";
  sessionId: string;
  clientId: string | null;
  candidates: [];
  safety: MeetingWritebackSafetyDto;
}

type MeetingWritebackPreviewDto = MeetingWritebackReadyDto | MeetingWritebackSummaryRequiredDto;

interface MeetingWritebackResultDto extends Omit<MeetingWritebackReadyDto, "status"> {
  status: "saved";
  createdEvents: {
    id: string;
    candidateId: string;
    target: MeetingWritebackTarget;
    title: string;
    occurredAt: string;
  }[];
  blocked: {
    candidateId: string;
    reason: string;
  }[];
  skipped: string[];
}

interface CandidateApprovalState {
  reason: string;
  riskAccepted: boolean;
}

const EMPTY_SUMMARY_NOTICE = "加入至少一段會議內容後，就能生成可引用的摘要。";
const DEFAULT_NOTE = "客戶確認想先補退休缺口；待確認是否邀請配偶一起評估。";
const DEFAULT_FINAL_TRANSCRIPT =
  "客戶確認目前每月可增加保費約一萬元，仍不確定醫療實支實付與退休現金流的優先順序。";

const requestHeaders = {
  "content-type": "application/json",
};

function normalizeInitialNoteDraft(value?: string): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  return trimmed.length > 800 ? `${trimmed.slice(0, 800)}...` : trimmed;
}

function buildRouteBRedLineNoteDraft(context?: MeetingRouteBRedLineContextDto | null): string | null {
  const routeBContext = context?.status === "READY" ? context.routeBRedLineContext : undefined;
  if (!routeBContext?.items.length) return null;

  const prioritizedItems = routeBContext.items
    .filter((item) => item.actionState === "ESCALATE" || item.actionState === "EVIDENCE_NEEDED")
    .slice(0, 3);
  const items = prioritizedItems.length ? prioritizedItems : routeBContext.items.slice(0, 3);
  const lines = items.map((item) => `- ${item.label}：${item.detail}`);

  return [
    "劇場紅線回帶（顧問提醒，非正式法遵結論）：",
    `待佐證 ${routeBContext.summary.evidenceNeededCount}，需升級審閱 ${routeBContext.summary.escalateCount}。`,
    ...lines,
    "請在會議中補問可佐證資料；不得直接寫成已確認客戶事實，也不觸發外部通知。",
  ].join("\n");
}

function buildRouteBStateProposalNoteDraft(context?: MeetingRouteBStateProposalContextDto | null): string | null {
  const routeBContext = context?.status === "READY" ? context.routeBStateProposalContext : undefined;
  if (!routeBContext?.items.length) return null;

  const prioritizedItems = routeBContext.items
    .filter((item) => item.status === "unknown" || item.cardType === "evidence_needed")
    .slice(0, 3);
  const items = prioritizedItems.length ? prioritizedItems : routeBContext.items.slice(0, 3);
  const lines = items.map((item) => {
    const question = item.followUpQuestion ? `；補問：${item.followUpQuestion}` : "";
    const evidence = item.evidenceNeeded ? `；佐證：${item.evidenceNeeded}` : "";
    return `- ${item.label}：${item.detail}${question}${evidence}`;
  });

  return [
    "劇場狀態回帶（theater state proposal，非已確認關係事實）：",
    `待確認 ${routeBContext.summary.unknownCount}，推論 ${routeBContext.summary.inferenceCount}，需佐證 ${routeBContext.summary.evidenceNeededCount}。`,
    ...lines,
    "請在會議中補問或修正；requiresConfirmation=true，不寫 relationship graph、VisitPlan 或 CRM confirmed fact。",
  ].join("\n");
}

function buildRouteBFeedbackAdvisorNoteDraft(context?: MeetingRouteBFeedbackAdvisorContextDto | null): string | null {
  const routeBContext = context?.status === "READY" ? context.routeBFeedbackAdvisorContext : undefined;
  if (!routeBContext?.items.length) return null;

  const prioritizedItems = routeBContext.items
    .filter((item) => item.status === "unknown" || item.status === "inference")
    .slice(0, 3);
  const items = prioritizedItems.length ? prioritizedItems : routeBContext.items.slice(0, 3);
  const lines = items.map((item) => `- ${item.label}：${item.detail}；補問：${item.followUpQuestion}`);

  return [
    "劇場回饋人物脈絡（family profile advisor context，非已確認 CRM 事實）：",
    `已知 ${routeBContext.summary.confirmedCount}，推論 ${routeBContext.summary.inferenceCount}，待確認 ${routeBContext.summary.unknownCount}。`,
    ...lines,
    "請在會議中確認或修正；requiresConfirmation=true，不寫 relationship graph、VisitPlan、client profile、policy 或 confirmed CRM fact。",
  ].join("\n");
}

function mergeInitialNoteDraft(noteDraft: string | null, ...contextDrafts: Array<string | null>): string | null {
  const parts = [noteDraft, ...contextDrafts].filter((part): part is string => Boolean(part?.trim()));
  return parts.length ? parts.join("\n\n") : null;
}

export function MeetingWorkspace({
  planId,
  clientId,
  initialSessionId,
  initialNoteDraft,
  preferExistingSession = false,
  routeBRedLineContext = null,
  routeBRedLineContextError = null,
  routeBRedLineContextLoading = false,
  routeBFeedbackAdvisorContext = null,
  routeBFeedbackAdvisorContextError = null,
  routeBFeedbackAdvisorContextLoading = false,
  routeBStateProposalContext = null,
  routeBStateProposalContextError = null,
  routeBStateProposalContextLoading = false,
  backHref,
  backLabel,
}: MeetingWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const normalizedInitialNoteDraft = useMemo(
    () => normalizeInitialNoteDraft(initialNoteDraft),
    [initialNoteDraft],
  );
  const routeBNoteDraft = useMemo(
    () => buildRouteBRedLineNoteDraft(routeBRedLineContext),
    [routeBRedLineContext],
  );
  const routeBStateProposalNoteDraft = useMemo(
    () => buildRouteBStateProposalNoteDraft(routeBStateProposalContext),
    [routeBStateProposalContext],
  );
  const routeBFeedbackAdvisorNoteDraft = useMemo(
    () => buildRouteBFeedbackAdvisorNoteDraft(routeBFeedbackAdvisorContext),
    [routeBFeedbackAdvisorContext],
  );
  const mergedInitialNoteDraft = useMemo(
    () =>
      mergeInitialNoteDraft(
        normalizedInitialNoteDraft,
        routeBNoteDraft,
        routeBStateProposalNoteDraft,
        routeBFeedbackAdvisorNoteDraft,
      ),
    [normalizedInitialNoteDraft, routeBFeedbackAdvisorNoteDraft, routeBNoteDraft, routeBStateProposalNoteDraft],
  );
  const [bootstrapState, setBootstrapState] = useState<BootstrapState>("loading");
  const [requestState, setRequestState] = useState<RequestState>("idle");
  const [snapshot, setSnapshot] = useState<MeetingSessionSnapshotDto | null>(null);
  const [summary, setSummary] = useState<PersistedMeetingSummaryDto | null>(null);
  const [writebackPreview, setWritebackPreview] = useState<MeetingWritebackPreviewDto | null>(null);
  const [writebackResult, setWritebackResult] = useState<MeetingWritebackResultDto | null>(null);
  const [writebackSelections, setWritebackSelections] = useState<string[]>([]);
  const [writebackApprovals, setWritebackApprovals] = useState<Record<string, CandidateApprovalState>>({});
  const [writebackState, setWritebackState] = useState<WritebackState>("idle");
  const [writebackError, setWritebackError] = useState<string | null>(null);
  const [editedNoteDraft, setEditedNoteDraft] = useState(DEFAULT_NOTE);
  const [hasTouchedNoteDraft, setHasTouchedNoteDraft] = useState(false);
  const [finalTranscriptDraft, setFinalTranscriptDraft] = useState(DEFAULT_FINAL_TRANSCRIPT);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState("正在連接會議工作台");
  const [mode, setMode] = useState<CaptureMode>("meeting");
  const [pinnedNoteIds, setPinnedNoteIds] = useState<Set<string>>(() => new Set());
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const sessionId = snapshot?.session.id ?? initialSessionId ?? "";
  const phase: MeetingPhase =
    (snapshot?.turns.length ?? 0) === 0 ? "capture" : summary ? "act" : "summarize";
  const isSaving = requestState === "saving";
  const isSummarizing = requestState === "summarizing";
  const canSubmit = Boolean(snapshot) && !isSaving && !isSummarizing;
  const turnCount = snapshot?.turns.length ?? 0;
  const transcriptTurns = useMemo(
    () => snapshot?.turns.filter((turn) => turn.transcriptFinal) ?? [],
    [snapshot?.turns],
  );
  const noteTurns = useMemo(
    () => snapshot?.turns.filter((turn) => !turn.transcriptFinal) ?? [],
    [snapshot?.turns],
  );
  const sortedNoteTurns = useMemo(() => {
    const pinned = noteTurns.filter((turn) => pinnedNoteIds.has(turn.id));
    const rest = noteTurns.filter((turn) => !pinnedNoteIds.has(turn.id));
    return [...pinned, ...rest];
  }, [noteTurns, pinnedNoteIds]);
  const memoryRail = snapshot?.memoryRail;
  const workspaceScopeLabel = planId ? "準備包會議" : "客戶會議";
  const resolvedBackLabel = backLabel ?? (planId ? "回準備包" : "回客戶總覽");
  const workspaceDescription = planId
    ? "從這份準備包建立會議 session，捕捉手動筆記與 final transcript，並生成可引用摘要。"
    : "從客戶工作台直接建立會議 session，捕捉手動筆記與 final transcript，並生成可引用摘要。";
  const noteDraft = hasTouchedNoteDraft
    ? editedNoteDraft
    : mergedInitialNoteDraft ?? DEFAULT_NOTE;
  const routeBStateProposalWritebackBridge = useMemo(
    () => buildMeetingRouteBStateProposalWritebackBridge({
      context: routeBStateProposalContext?.status === "READY"
        ? routeBStateProposalContext.routeBStateProposalContext ?? null
        : null,
      hasPersistedSummary: Boolean(summary),
    }),
    [routeBStateProposalContext, summary],
  );
  const routeBFeedbackAdvisorWritebackBridge = useMemo(
    () => buildMeetingRouteBFeedbackAdvisorWritebackBridge({
      context: routeBFeedbackAdvisorContext?.status === "READY"
        ? routeBFeedbackAdvisorContext.routeBFeedbackAdvisorContext ?? null
        : null,
      hasPersistedSummary: Boolean(summary),
    }),
    [routeBFeedbackAdvisorContext, summary],
  );
  const enrichedWritebackPreview = useMemo<MeetingWritebackPreviewDto | null>(() => {
    if (writebackPreview?.status !== "ready") return writebackPreview;

    return {
      ...writebackPreview,
      candidates: attachFeedbackAdvisorContextToMeetingWritebackCandidates(
        writebackPreview.candidates,
        routeBFeedbackAdvisorWritebackBridge.status === "READY_FOR_ADVISOR_REVIEW"
          ? routeBFeedbackAdvisorWritebackBridge.cards
          : [],
      ),
    };
  }, [routeBFeedbackAdvisorWritebackBridge, writebackPreview]);

  const resetWritebacks = useCallback(() => {
    setWritebackPreview(null);
    setWritebackResult(null);
    setWritebackSelections([]);
    setWritebackApprovals({});
    setWritebackError(null);
  }, []);

  const updateSessionUrl = useCallback(
    (nextSessionId: string) => {
      const params = new URLSearchParams(window.location.search);
      params.set("sessionId", nextSessionId);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router],
  );

  const loadWritebacks = useCallback(async (nextSessionId: string, signal?: AbortSignal) => {
    setWritebackState("loading");
    setWritebackError(null);

    try {
      const nextPreview = await readMeetingWritebacks(nextSessionId, signal);
      const validCandidateIds =
        nextPreview.status === "ready" ? new Set(nextPreview.candidates.map((candidate) => candidate.id)) : new Set<string>();

      setWritebackPreview(nextPreview);
      setWritebackResult(null);
      setWritebackSelections((current) => current.filter((candidateId) => validCandidateIds.has(candidateId)));
      setWritebackApprovals((current) => {
        const nextApprovals: Record<string, CandidateApprovalState> = {};
        for (const [candidateId, approval] of Object.entries(current)) {
          if (validCandidateIds.has(candidateId)) nextApprovals[candidateId] = approval;
        }
        return nextApprovals;
      });
      return nextPreview;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      setWritebackError(error instanceof Error ? error.message : "MEETING_WRITEBACK_READ_FAILED");
      throw error;
    } finally {
      setWritebackState("idle");
    }
  }, []);

  const loadSummary = useCallback(
    async (nextSessionId: string, signal?: AbortSignal) => {
      const nextSummary = await readMeetingSummary(nextSessionId, signal);
      setSummary(nextSummary);

      if (nextSummary) {
        try {
          await loadWritebacks(nextSessionId, signal);
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") throw error;
        }
      } else {
        resetWritebacks();
      }
    },
    [loadWritebacks, resetWritebacks],
  );

  const refreshSnapshot = useCallback(
    async (nextSessionId: string, signal?: AbortSignal) => {
      const nextSnapshot = await readMeetingSession(nextSessionId, signal);
      setSnapshot(nextSnapshot);
      await loadSummary(nextSnapshot.session.id, signal);
      return nextSnapshot;
    },
    [loadSummary],
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function bootstrap() {
      setBootstrapState("loading");
      setErrorMessage(null);

      try {
        let sessionAction: "read" | "reused" | "created" = "read";
        let nextSnapshot: MeetingSessionSnapshotDto;

        if (initialSessionId) {
          nextSnapshot = await readMeetingSession(initialSessionId, controller.signal);
        } else if (preferExistingSession) {
          const latestSnapshot = await readLatestMeetingSession({ planId, clientId }, controller.signal);

          if (latestSnapshot) {
            nextSnapshot = latestSnapshot;
            sessionAction = "reused";
          } else {
            nextSnapshot = await createMeetingSession({ planId, clientId }, controller.signal);
            sessionAction = "created";
          }
        } else {
          nextSnapshot = await createMeetingSession({ planId, clientId }, controller.signal);
          sessionAction = "created";
        }

        if (cancelled) return;

        setSnapshot(nextSnapshot);
        setBootstrapState("ready");
        setLastAction(
          sessionAction === "read"
            ? "已讀回既有會議"
            : sessionAction === "reused"
              ? "已接回這份準備包的既有會議"
              : "已建立新的會議 session",
        );

        if (!initialSessionId) {
          updateSessionUrl(nextSnapshot.session.id);
        }

        await loadSummary(nextSnapshot.session.id, controller.signal);
      } catch (error) {
        if (cancelled) return;
        setBootstrapState("error");
        setErrorMessage(error instanceof Error ? error.message : "MEETING_WORKSPACE_BOOTSTRAP_FAILED");
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [clientId, initialSessionId, loadSummary, planId, preferExistingSession, updateSessionUrl]);

  const handleNoteDraftChange = useCallback((value: string) => {
    setHasTouchedNoteDraft(true);
    setEditedNoteDraft(value);
  }, []);

  const handleAppendTurn = useCallback(
    async (source: TurnSource) => {
      if (!snapshot) return;

      const content = source === "MANUAL_NOTE" ? noteDraft.trim() : finalTranscriptDraft.trim();
      if (!content) {
        setErrorMessage("請先輸入要加入會議的內容。");
        return;
      }

      setRequestState("saving");
      setErrorMessage(null);

      try {
        await appendMeetingTurn(snapshot.session.id, source, content);
        const nextSnapshot = await refreshSnapshot(snapshot.session.id);
        setLastAction(source === "MANUAL_NOTE" ? "已加入手動筆記" : "已加入 final transcript");
        if (source === "MANUAL_NOTE") {
          setHasTouchedNoteDraft(true);
          setEditedNoteDraft("");
        }
        if (source === "VOICE_FINAL_TRANSCRIPT") setFinalTranscriptDraft("");
        if (summary && nextSnapshot.turns.length > turnCount) {
          setSummary(null);
          resetWritebacks();
        }
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "MEETING_TURN_APPEND_FAILED");
      } finally {
        setRequestState("idle");
      }
    },
    [finalTranscriptDraft, noteDraft, refreshSnapshot, resetWritebacks, snapshot, summary, turnCount],
  );

  const handleGenerateSummary = useCallback(async () => {
    if (!snapshot) return;

    setRequestState("summarizing");
    setErrorMessage(null);

    try {
      const nextSummary = await generateMeetingSummary(snapshot.session.id);
      setSummary(nextSummary);
      setLastAction("已生成 deterministic/no-provider 會議摘要與寫回候選");
      await refreshSnapshot(snapshot.session.id);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "MEETING_SUMMARY_GENERATION_FAILED");
    } finally {
      setRequestState("idle");
    }
  }, [refreshSnapshot, snapshot]);

  const handleReloadWritebacks = useCallback(async () => {
    if (!sessionId) return;

    try {
      await loadWritebacks(sessionId);
    } catch (error) {
      setWritebackError(error instanceof Error ? error.message : "MEETING_WRITEBACK_READ_FAILED");
    }
  }, [loadWritebacks, sessionId]);

  const handleToggleWritebackCandidate = useCallback((candidateId: string) => {
    setWritebackSelections((current) =>
      current.includes(candidateId) ? current.filter((id) => id !== candidateId) : [...current, candidateId],
    );
  }, []);

  const handleSelectAllWritebackCandidates = useCallback(() => {
    if (writebackPreview?.status !== "ready") return;
    setWritebackSelections(writebackPreview.candidates.filter((candidate) => candidate.canSelect).map((candidate) => candidate.id));
  }, [writebackPreview]);

  const handleClearWritebackCandidates = useCallback(() => {
    setWritebackSelections([]);
    setWritebackResult(null);
    setWritebackError(null);
  }, []);

  const handleUpdateWritebackApproval = useCallback((candidateId: string, patch: Partial<CandidateApprovalState>) => {
    setWritebackApprovals((current) => ({
      ...current,
      [candidateId]: {
        reason: current[candidateId]?.reason ?? "",
        riskAccepted: current[candidateId]?.riskAccepted ?? false,
        ...patch,
      },
    }));
  }, []);

  const handleSaveWritebacks = useCallback(async () => {
    if (!sessionId || writebackPreview?.status !== "ready") return;

    if (writebackSelections.length === 0) {
      setWritebackError("請先勾選至少一個會議寫回候選。");
      return;
    }

    setWritebackState("saving");
    setWritebackError(null);

    try {
      const result = await saveMeetingWritebacks(sessionId, {
        candidateIds: writebackSelections,
        approvals: writebackSelections.map((candidateId) => ({
          candidateId,
          reason: writebackApprovals[candidateId]?.reason?.trim() || undefined,
          riskAccepted: writebackApprovals[candidateId]?.riskAccepted === true,
        })),
      });

      if (result.status === "summary_required") {
        setWritebackPreview(result);
        setWritebackResult(null);
        setWritebackSelections([]);
        return;
      }

      setWritebackResult(result);
      setWritebackPreview(toWritebackPreview(result));
      setWritebackSelections([]);
      setLastAction("已保存會議寫回確認結果");
    } catch (error) {
      setWritebackError(error instanceof Error ? error.message : "MEETING_WRITEBACK_SAVE_FAILED");
    } finally {
      setWritebackState("idle");
    }
  }, [sessionId, writebackApprovals, writebackPreview, writebackSelections]);

  const handleManualRefresh = useCallback(async () => {
    if (!snapshot) return;

    setRequestState("saving");
    setErrorMessage(null);

    try {
      await refreshSnapshot(snapshot.session.id);
      setLastAction("已重新讀取會議資料");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "MEETING_REFRESH_FAILED");
    } finally {
      setRequestState("idle");
    }
  }, [refreshSnapshot, snapshot]);

  const handleTogglePinNote = useCallback((turnId: string) => {
    setPinnedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(turnId)) next.delete(turnId);
      else next.add(turnId);
      return next;
    });
  }, []);

  const handleEditNote = useCallback(
    async (turnId: string, content: string) => {
      if (!sessionId) return;

      setRequestState("saving");
      setErrorMessage(null);

      try {
        const next = await updateMeetingNote(sessionId, turnId, content);
        setSnapshot(next);
        setLastAction("已更新隨筆");
        if (summary) {
          setSummary(null);
          resetWritebacks();
        }
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "MEETING_NOTE_UPDATE_FAILED");
      } finally {
        setRequestState("idle");
      }
    },
    [resetWritebacks, sessionId, summary],
  );

  const handleDeleteNote = useCallback(
    async (turnId: string) => {
      if (!sessionId) return;

      setRequestState("saving");
      setErrorMessage(null);

      try {
        const next = await deleteMeetingNote(sessionId, turnId);
        setSnapshot(next);
        setLastAction("已刪除隨筆");
        setPinnedNoteIds((prev) => {
          if (!prev.has(turnId)) return prev;
          const updated = new Set(prev);
          updated.delete(turnId);
          return updated;
        });
        if (summary) {
          setSummary(null);
          resetWritebacks();
        }
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "MEETING_NOTE_DELETE_FAILED");
      } finally {
        setRequestState("idle");
      }
    },
    [resetWritebacks, sessionId, summary],
  );

  const handleTranscribeAudio = useCallback(
    async (file: File) => {
      if (!sessionId) return;

      setIsTranscribing(true);
      setErrorMessage(null);
      setAudioNotice(null);

      try {
        const result = await transcribeMeetingAudio(sessionId, file);

        if (result.status === "disabled") {
          setAudioNotice("語音轉文字服務尚未啟用，請改為貼上逐字稿。");
          return;
        }

        await refreshSnapshot(sessionId);
        setLastAction("已從音檔擷取逐字稿");
        if (summary) {
          setSummary(null);
          resetWritebacks();
        }
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "MEETING_TRANSCRIBE_FAILED");
      } finally {
        setIsTranscribing(false);
      }
    },
    [refreshSnapshot, resetWritebacks, sessionId, summary],
  );

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setAudioNotice("此瀏覽器不支援錄音，請改用上傳音檔或貼上逐字稿。");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        const type = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (blob.size > 0) {
          void handleTranscribeAudio(new File([blob], "meeting-recording.webm", { type }));
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setAudioNotice(null);
    } catch {
      setAudioNotice("無法取得麥克風權限，請改用上傳音檔或貼上逐字稿。");
    }
  }, [handleTranscribeAudio]);

  if (bootstrapState === "loading") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="mt-4 text-sm font-medium text-muted-foreground">正在開啟 AI 會議工作台...</p>
      </div>
    );
  }

  if (bootstrapState === "error") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 text-center">
        <AlertCircle className="size-7 text-destructive" aria-hidden="true" />
        <h1 className="mt-4 text-lg font-semibold text-ink">AI 會議暫時無法開啟</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{errorMessage}</p>
        <Button type="button" variant="mono" className="mt-5 rounded-lg" onClick={() => router.push(backHref)}>
          {resolvedBackLabel}
        </Button>
      </div>
    );
  }

  return (
    <div data-testid="meeting-workspace" className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <div data-testid="meeting-session-id" data-session-id={sessionId} className="sr-only">
        會議 session 已就緒
      </div>

      <header className="flex items-center justify-between gap-4 border-b border-hairline pb-5">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-ml-1 rounded-lg text-muted-foreground"
            onClick={() => router.push(backHref)}
            aria-label={resolvedBackLabel}
            title={resolvedBackLabel}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Button>
          <h1 className="flex items-center gap-3">
            <span
              className="flex size-10 items-center justify-center rounded-2xl bg-[#1A3A6B]/10 text-[#1A3A6B]"
              title={`會議工作台 · ${workspaceScopeLabel}`}
            >
              <Mic className="size-5" aria-hidden="true" />
            </span>
            <span className="sr-only">
              會議工作台 · {workspaceScopeLabel} · {workspaceDescription}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <StatChip icon={<ScrollText className="size-4" aria-hidden="true" />} label="會議段落" value={turnCount} testId="meeting-turn-count" />
          <StatChip icon={<Lightbulb className="size-4" aria-hidden="true" />} label="已擷取重點" value={memoryRail?.total ?? 0} />
          <span className="hidden h-6 w-px bg-hairline sm:block" aria-hidden="true" />
          <StageTracker phase={phase} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,380px)]">
        <section className="min-w-0 space-y-4">
          <Tabs value={mode} onValueChange={(value) => setMode(value as CaptureMode)}>
            <div className="flex items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="meeting">
                  <Mic className="size-4" aria-hidden="true" />
                  會議
                </TabsTrigger>
                <TabsTrigger value="note">
                  <StickyNote className="size-4" aria-hidden="true" />
                  隨筆
                </TabsTrigger>
              </TabsList>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="rounded-lg text-muted-foreground"
                onClick={handleManualRefresh}
                disabled={!canSubmit}
                aria-label="重新讀取會議"
                title={`重新讀取 · ${lastAction}`}
              >
                {requestState === "saving" ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCcw className="size-4" aria-hidden="true" />
                )}
              </Button>
            </div>

            <TabsContent value="meeting" className="mt-4">
              <div
                data-testid="meeting-capture-dock"
                data-meeting-capture-dock-card-free="true"
                className="border-y border-hairline px-3"
              >
              <section data-meeting-capture-audio-card-free="true" className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-ink">
                    <AudioLines className="size-4 text-[#1A3A6B]" aria-hidden="true" />
                    錄製或上傳會議音檔
                  </span>
                  {isTranscribing ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      轉寫中…
                    </span>
                  ) : isRecording ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#1A3A6B]">
                      <span className="size-2 animate-pulse rounded-full bg-[#1A3A6B]" aria-hidden="true" />
                      錄製中
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={isRecording ? "mono" : "outline"}
                    size="sm"
                    className="rounded-lg"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={!canSubmit || isTranscribing}
                    aria-label={isRecording ? "停止錄製並轉寫" : "錄製會議"}
                    title={isRecording ? "停止錄製並轉寫" : "錄製會議"}
                  >
                    <Mic className="mr-1.5 size-4" aria-hidden="true" />
                    {isRecording ? "停止並轉寫" : "錄製會議"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                    onClick={() => audioInputRef.current?.click()}
                    disabled={!canSubmit || isTranscribing || isRecording}
                    aria-label="上傳音檔"
                    title="上傳音檔"
                  >
                    <Upload className="mr-1.5 size-4" aria-hidden="true" />
                    上傳音檔
                  </Button>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void handleTranscribeAudio(file);
                      event.target.value = "";
                    }}
                  />
                </div>
                <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
                  {audioNotice ?? "音檔只會轉成逐字稿、不保存錄音；轉寫後會加入下方會議記錄。"}
                </p>
              </section>

              <section data-meeting-capture-transcript-card-free="true" className="border-t border-hairline py-3">
                <CaptureLane
                  icon={<Mic className="size-4" aria-hidden="true" />}
                  label="逐字稿"
                  value={finalTranscriptDraft}
                  placeholder="貼上或匯入會議逐字稿（不保存錄音）…"
                  disabled={!canSubmit}
                  isBusy={requestState === "saving"}
                  buttonLabel="加入逐字稿"
                  buttonAriaLabel="加入 final transcript"
                  onChange={setFinalTranscriptDraft}
                  onSubmit={() => handleAppendTurn("VOICE_FINAL_TRANSCRIPT")}
                  testId="meeting-transcript-input"
                />
              </section>

              <section data-meeting-turn-list-card-free="true" className="border-t border-hairline py-3">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="inline-flex text-muted-foreground" title="會議逐字段落 · 自動儲存">
                    <ScrollText className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground" title="逐字段落數">
                    {transcriptTurns.length}
                  </span>
                </div>
                {transcriptTurns.length ? (
                  <ol className="divide-y divide-hairline border-y border-hairline">
                    {transcriptTurns.map((turn) => (
                      <li key={turn.id}>
                        <TurnCard turn={turn} memories={snapshot?.memories ?? []} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <EmptyState
                    icon={<ScrollText className="size-5" aria-hidden="true" />}
                    title="尚無逐字段落"
                    description="貼上逐字稿，或稍後啟用語音服務。"
                  />
                )}
              </section>
              </div>
            </TabsContent>

            <TabsContent value="note" className="mt-4">
              <div
                data-testid="meeting-note-dock"
                data-meeting-note-dock-card-free="true"
                className="border-y border-hairline px-3"
              >
              <section data-meeting-note-input-card-free="true" className="py-3">
                <CaptureLane
                  icon={<StickyNote className="size-4" aria-hidden="true" />}
                  label="隨筆"
                  value={noteDraft}
                  placeholder="隨手記下觀察、決策或待確認…"
                  disabled={!canSubmit}
                  isBusy={requestState === "saving"}
                  buttonLabel="加入筆記"
                  onChange={handleNoteDraftChange}
                  onSubmit={() => handleAppendTurn("MANUAL_NOTE")}
                  testId="meeting-note-input"
                />
              </section>

              <section className="border-t border-hairline py-3">
              {sortedNoteTurns.length ? (
                <div
                  data-meeting-note-list-card-free="true"
                  className="divide-y divide-hairline border-y border-hairline"
                >
                  {sortedNoteTurns.map((turn) => (
                    <KeepNoteCard
                      key={turn.id}
                      turn={turn}
                      memories={snapshot?.memories ?? []}
                      pinned={pinnedNoteIds.has(turn.id)}
                      disabled={!canSubmit}
                      onTogglePin={handleTogglePinNote}
                      onEdit={handleEditNote}
                      onDelete={handleDeleteNote}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<StickyNote className="size-5" aria-hidden="true" />}
                  title="還沒有隨筆"
                  description="在上方寫下想法，會像便利貼一樣收藏在這裡。"
                />
              )}
              </section>
              </div>
            </TabsContent>
          </Tabs>

          {errorMessage ? (
            <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>{errorMessage}</p>
            </div>
          ) : null}
        </section>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start">
          <section
            data-testid="meeting-memory-rail"
            data-meeting-memory-rail-card-free="true"
            className="flex items-center justify-between gap-3 border-y border-hairline bg-background px-3 py-3"
          >
            <span className="inline-flex text-[#1A3A6B]" title="會議重點只保留在你的私人工作區">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-4">
              <DotStat tone="confirmed" label="已確認" value={memoryRail?.confirmed ?? 0} />
              <DotStat tone="inference" label="推論" value={memoryRail?.inferences ?? 0} />
              <DotStat tone="unknown" label="待確認" value={memoryRail?.unknowns ?? 0} />
            </div>
          </section>

          <RouteBMeetingContextDock
            redLineContext={routeBRedLineContext}
            redLineError={routeBRedLineContextError}
            redLineLoading={routeBRedLineContextLoading}
            feedbackContext={routeBFeedbackAdvisorContext}
            feedbackError={routeBFeedbackAdvisorContextError}
            feedbackLoading={routeBFeedbackAdvisorContextLoading}
            stateContext={routeBStateProposalContext}
            stateError={routeBStateProposalContextError}
            stateLoading={routeBStateProposalContextLoading}
          />

          <MeetingActionDock
            phase={phase}
            turnCount={turnCount}
            summary={summary}
            canSubmit={canSubmit}
            isSummarizing={isSummarizing}
            onGenerateSummary={handleGenerateSummary}
            feedbackBridge={routeBFeedbackAdvisorWritebackBridge}
            stateBridge={routeBStateProposalWritebackBridge}
            preview={enrichedWritebackPreview}
            result={writebackResult}
            state={writebackState}
            error={writebackError}
            selectedIds={writebackSelections}
            approvals={writebackApprovals}
            onRefresh={handleReloadWritebacks}
            onSelectAll={handleSelectAllWritebackCandidates}
            onClear={handleClearWritebackCandidates}
            onToggleCandidate={handleToggleWritebackCandidate}
            onUpdateApproval={handleUpdateWritebackApproval}
            onSubmit={handleSaveWritebacks}
          />

        </aside>
      </div>

      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hairline pt-4 text-[11px] text-muted-foreground">
        <span className="inline-flex text-[#1A3A6B]" title="隱私保護">
          <ShieldCheck className="size-4" aria-hidden="true" />
        </span>
        <span data-testid="meeting-safety-provider" className="inline-flex items-center gap-1">
          <CheckCircle2 className="size-3 text-[#1A3A6B]" aria-hidden="true" />
          不呼叫外部 AI（未嘗試）
        </span>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="size-3 text-[#1A3A6B]" aria-hidden="true" />
          不保存錄音
        </span>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="size-3 text-[#1A3A6B]" aria-hidden="true" />
          不會自動寫入客戶資料
        </span>
      </footer>
    </div>
  );
}

type RouteBMeetingContextDockTab = "red-line" | "feedback" | "state-proposal";

function RouteBMeetingContextDock({
  redLineContext,
  redLineError,
  redLineLoading,
  feedbackContext,
  feedbackError,
  feedbackLoading,
  stateContext,
  stateError,
  stateLoading,
}: {
  redLineContext?: MeetingRouteBRedLineContextDto | null;
  redLineError?: string | null;
  redLineLoading: boolean;
  feedbackContext?: MeetingRouteBFeedbackAdvisorContextDto | null;
  feedbackError?: string | null;
  feedbackLoading: boolean;
  stateContext?: MeetingRouteBStateProposalContextDto | null;
  stateError?: string | null;
  stateLoading: boolean;
}) {
  const redLineVisible = redLineLoading || Boolean(redLineError) || Boolean(redLineContext);
  const feedbackVisible = feedbackLoading || Boolean(feedbackError) || Boolean(feedbackContext);
  const stateVisible = stateLoading || Boolean(stateError) || Boolean(stateContext);

  const redLineSignalCount =
    redLineContext?.status === "READY"
      ? redLineContext.summary.evidenceNeededCount +
        redLineContext.summary.escalateCount +
        redLineContext.summary.watchingCount
      : 0;
  const feedbackSignalCount =
    feedbackContext?.status === "READY"
      ? feedbackContext.summary.confirmedCount +
        feedbackContext.summary.inferenceCount +
        feedbackContext.summary.unknownCount
      : 0;
  const stateSignalCount =
    stateContext?.status === "READY"
      ? stateContext.summary.unknownCount +
        stateContext.summary.inferenceCount +
        stateContext.summary.evidenceNeededCount
      : 0;
  const totalSignalCount = redLineSignalCount + feedbackSignalCount + stateSignalCount;
  const activeLoadingCount = [redLineLoading, feedbackLoading, stateLoading].filter(Boolean).length;
  const hasError = Boolean(redLineError || feedbackError || stateError);
  const preferredTab: RouteBMeetingContextDockTab =
    redLineVisible && (redLineLoading || Boolean(redLineError) || redLineSignalCount > 0)
      ? "red-line"
      : feedbackVisible && (feedbackLoading || Boolean(feedbackError) || feedbackSignalCount > 0)
        ? "feedback"
        : stateVisible
          ? "state-proposal"
          : "red-line";
  const [selectedTab, setSelectedTab] = useState<RouteBMeetingContextDockTab>(preferredTab);
  const activeTab =
    (selectedTab === "red-line" && redLineVisible) ||
    (selectedTab === "feedback" && feedbackVisible) ||
    (selectedTab === "state-proposal" && stateVisible)
      ? selectedTab
      : preferredTab;

  if (!redLineVisible && !feedbackVisible && !stateVisible) return null;

  return (
    <section
      data-testid="meeting-route-b-context-dock"
      data-route-b-meeting-context-dock
      data-route-b-meeting-context-card-free="true"
      className="overflow-hidden border-y border-hairline bg-background"
    >
      <div className="flex items-start justify-between gap-3 px-3 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 inline-flex text-[#1A3A6B]" title="劇場回帶">
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">劇場回帶</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Route B 紅線、人物與狀態只作會議補問脈絡，不直接寫入 CRM fact。
            </p>
          </div>
        </div>
        <Badge variant={hasError ? "destructive" : totalSignalCount ? "warning" : "outline"}>
          {activeLoadingCount ? `${activeLoadingCount} loading` : `${totalSignalCount} signals`}
        </Badge>
      </div>

      <div className="grid grid-cols-3 divide-x divide-hairline border-t border-hairline text-[11px] text-muted-foreground">
        <div className="px-3 py-2">
          <p className="font-medium text-ink">紅線</p>
          <p className="mt-1 tabular-nums">{redLineSignalCount}</p>
        </div>
        <div className="px-3 py-2">
          <p className="font-medium text-ink">人物</p>
          <p className="mt-1 tabular-nums">{feedbackSignalCount}</p>
        </div>
        <div className="px-3 py-2">
          <p className="font-medium text-ink">狀態</p>
          <p className="mt-1 tabular-nums">{stateSignalCount}</p>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setSelectedTab(value as RouteBMeetingContextDockTab)}
        className="gap-0 border-t border-hairline"
      >
        <TabsList
          variant="line"
          data-route-b-meeting-context-tab-rail-card-free="true"
          className="grid h-10 w-full grid-cols-3 gap-0 rounded-none p-0"
        >
          <TabsTrigger
            value="red-line"
            disabled={!redLineVisible}
            aria-label="劇場紅線回帶"
            title="劇場紅線回帶"
            className="rounded-none border-0 px-2 text-xs"
          >
            <AlertCircle className="size-3.5" aria-hidden="true" />
            <span>紅線</span>
            <span className="tabular-nums text-muted-foreground">{redLineSignalCount}</span>
          </TabsTrigger>
          <TabsTrigger
            value="feedback"
            disabled={!feedbackVisible}
            aria-label="劇場回饋人物脈絡"
            title="劇場回饋人物脈絡"
            className="rounded-none border-0 px-2 text-xs"
          >
            <Lightbulb className="size-3.5" aria-hidden="true" />
            <span>人物</span>
            <span className="tabular-nums text-muted-foreground">{feedbackSignalCount}</span>
          </TabsTrigger>
          <TabsTrigger
            value="state-proposal"
            disabled={!stateVisible}
            aria-label="劇場狀態回帶"
            title="劇場狀態回帶"
            className="rounded-none border-0 px-2 text-xs"
          >
            <ListChecks className="size-3.5" aria-hidden="true" />
            <span>狀態</span>
            <span className="tabular-nums text-muted-foreground">{stateSignalCount}</span>
          </TabsTrigger>
        </TabsList>

        <div className="px-3">
          <TabsContent value="red-line" className="mt-0">
            <RouteBRedLineContextPanel context={redLineContext} error={redLineError} isLoading={redLineLoading} />
          </TabsContent>
          <TabsContent value="feedback" className="mt-0">
            <RouteBFeedbackAdvisorContextPanel
              context={feedbackContext}
              error={feedbackError}
              isLoading={feedbackLoading}
            />
          </TabsContent>
          <TabsContent value="state-proposal" className="mt-0">
            <RouteBStateProposalContextPanel context={stateContext} error={stateError} isLoading={stateLoading} />
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
}

function RouteBRedLineContextPanel({
  context,
  error,
  isLoading,
}: {
  context?: MeetingRouteBRedLineContextDto | null;
  error?: string | null;
  isLoading: boolean;
}) {
  if (!isLoading && !error && !context) return null;

  const routeBContext = context?.status === "READY" ? context.routeBRedLineContext : undefined;
  const items = routeBContext?.items ?? [];
  const highlightedItems = items
    .filter((item) => item.actionState === "ESCALATE" || item.actionState === "EVIDENCE_NEEDED")
    .slice(0, 3);
  const visibleItems = highlightedItems.length ? highlightedItems : items.slice(0, 3);

  return (
    <section
      data-testid="meeting-route-b-red-line-context"
      data-route-b-meeting-context-panel-card-free="true"
      className="space-y-3 py-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">劇場紅線回帶</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            只作會議前提醒與待佐證清單；不顯示劇場 session 或人物 raw ID。
          </p>
        </div>
        <Badge variant={context?.status === "READY" ? "warning" : "outline"}>
          {isLoading ? "LOADING" : context?.status ?? "NONE"}
        </Badge>
      </div>

      {isLoading ? (
        <div className="border-y border-hairline py-3 text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
          正在讀取 owner-scoped 劇場紅線脈絡...
        </div>
      ) : error ? (
        <div className="flex gap-2 border-y border-destructive/30 bg-destructive/5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : routeBContext ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline text-sm">
            <ContextRailMetric label="待佐證" value={routeBContext.summary.evidenceNeededCount} />
            <ContextRailMetric label="升級" value={routeBContext.summary.escalateCount} />
            <ContextRailMetric label="觀察" value={routeBContext.summary.watchingCount} />
          </div>
          <div className="divide-y divide-hairline border-y border-hairline">
            {visibleItems.map((item) => (
              <article key={item.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.actionState === "ESCALATE" ? "warning" : "outline"}>{item.actionState}</Badge>
                  <Badge variant="outline">{item.status === "unknown" ? "待確認" : "推論"}</Badge>
                  {item.writesConfirmedCrmFact === false ? <Badge variant="success">不寫 CRM fact</Badge> : null}
                </div>
                <p className="mt-2 text-sm font-medium leading-6 text-ink">{item.label}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
              </article>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">provider: none</Badge>
            <Badge variant="secondary">notification: none</Badge>
            <Badge variant="secondary">formal finding: none</Badge>
          </div>
        </div>
      ) : (
        <RouteBContextEmpty
          icon={<ShieldCheck className="size-5" aria-hidden="true" />}
          title="尚無可回帶紅線"
          description="目前沒有 owner-scoped Route B feedback review 或 action context；會議筆記仍可照常建立。"
        />
      )}
    </section>
  );
}

function RouteBStateProposalContextPanel({
  context,
  error,
  isLoading,
}: {
  context?: MeetingRouteBStateProposalContextDto | null;
  error?: string | null;
  isLoading: boolean;
}) {
  if (!isLoading && !error && !context) return null;

  const routeBContext = context?.status === "READY" ? context.routeBStateProposalContext : undefined;
  const items = routeBContext?.items ?? [];
  const highlightedItems = items
    .filter((item) => item.status === "unknown" || item.cardType === "evidence_needed")
    .slice(0, 3);
  const visibleItems = highlightedItems.length ? highlightedItems : items.slice(0, 3);

  return (
    <section
      data-testid="meeting-route-b-state-proposal-context"
      data-route-b-state-proposal-context
      data-route-b-meeting-context-panel-card-free="true"
      className="space-y-3 py-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">劇場狀態回帶</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            theater state proposal 只作會議補問脈絡；不顯示劇場 session、人物或 source packet raw ID。
          </p>
        </div>
        <Badge variant={context?.status === "READY" ? "warning" : "outline"}>
          {isLoading ? "LOADING" : context?.status ?? "NONE"}
        </Badge>
      </div>

      {isLoading ? (
        <div className="border-y border-hairline py-3 text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
          正在讀取 owner-scoped 劇場狀態提案...
        </div>
      ) : error ? (
        <div className="flex gap-2 border-y border-destructive/30 bg-destructive/5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : routeBContext ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline text-sm">
            <ContextRailMetric label="待確認" value={routeBContext.summary.unknownCount} />
            <ContextRailMetric label="推論" value={routeBContext.summary.inferenceCount} />
            <ContextRailMetric label="需佐證" value={routeBContext.summary.evidenceNeededCount} />
          </div>
          <div className="divide-y divide-hairline border-y border-hairline">
            {visibleItems.map((item) => (
              <article key={item.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.status === "unknown" ? "warning" : "outline"}>
                    {item.status === "unknown" ? "待確認" : "推論"}
                  </Badge>
                  <Badge variant="outline">{item.cardType === "evidence_needed" ? "需佐證" : "下一題"}</Badge>
                  <Badge variant="success">requiresConfirmation=true</Badge>
                </div>
                <p className="mt-2 text-sm font-medium leading-6 text-ink">{item.label}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
                {item.followUpQuestion || item.evidenceNeeded ? (
                  <div className="mt-2 border-t border-hairline pt-2 text-xs leading-5 text-muted-foreground">
                    {item.followUpQuestion ? <p>補問：{item.followUpQuestion}</p> : null}
                    {item.evidenceNeeded ? <p>佐證：{item.evidenceNeeded}</p> : null}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">provider: none</Badge>
            <Badge variant="secondary">relationship graph: none</Badge>
            <Badge variant="secondary">VisitPlan write: none</Badge>
            <Badge variant="secondary">CRM fact: no direct write</Badge>
          </div>
        </div>
      ) : (
        <RouteBContextEmpty
          icon={<ShieldCheck className="size-5" aria-hidden="true" />}
          title="尚無可回帶狀態提案"
          description="目前沒有 owner-scoped Route B state proposal；會議筆記仍可照常建立。"
        />
      )}
    </section>
  );
}

function RouteBFeedbackAdvisorContextPanel({
  context,
  error,
  isLoading,
}: {
  context?: MeetingRouteBFeedbackAdvisorContextDto | null;
  error?: string | null;
  isLoading: boolean;
}) {
  if (!isLoading && !error && !context) return null;

  const routeBContext = context?.status === "READY" ? context.routeBFeedbackAdvisorContext : undefined;
  const items = routeBContext?.items ?? [];
  const highlightedItems = items
    .filter((item) => item.status === "unknown" || item.status === "inference")
    .slice(0, 3);
  const visibleItems = highlightedItems.length ? highlightedItems : items.slice(0, 3);

  return (
    <section
      data-testid="meeting-route-b-feedback-advisor-context"
      data-route-b-feedback-advisor-context
      data-route-b-meeting-context-panel-card-free="true"
      className="space-y-3 py-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">劇場回饋人物脈絡</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Route B feedback family profile 只作會議補問脈絡；不顯示劇場 session、人物或 source packet raw ID。
          </p>
        </div>
        <Badge variant={context?.status === "READY" ? "warning" : "outline"}>
          {isLoading ? "LOADING" : context?.status ?? "NONE"}
        </Badge>
      </div>

      {isLoading ? (
        <div className="border-y border-hairline py-3 text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
          正在讀取 owner-scoped 劇場回饋人物脈絡...
        </div>
      ) : error ? (
        <div className="flex gap-2 border-y border-destructive/30 bg-destructive/5 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : routeBContext ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline text-sm">
            <ContextRailMetric label="已知" value={routeBContext.summary.confirmedCount} />
            <ContextRailMetric label="推論" value={routeBContext.summary.inferenceCount} />
            <ContextRailMetric label="待確認" value={routeBContext.summary.unknownCount} />
          </div>
          <div className="divide-y divide-hairline border-y border-hairline">
            {visibleItems.map((item) => (
              <article key={item.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.status === "unknown" ? "warning" : "outline"}>
                    {MEETING_DATA_CLASS_LABEL[item.status === "confirmed" ? "CONFIRMED" : item.status === "inference" ? "INFERENCE" : "UNKNOWN"]}
                  </Badge>
                  <Badge variant="success">requiresConfirmation=true</Badge>
                </div>
                <p className="mt-2 text-sm font-medium leading-6 text-ink">{item.label}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
                <div className="mt-2 border-t border-hairline pt-2 text-xs leading-5 text-muted-foreground">
                  <p>補問：{item.followUpQuestion}</p>
                  <p>advisor confirmation required；這不是 relationship graph、client profile 或 CRM fact 寫入。</p>
                </div>
              </article>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">provider: none</Badge>
            <Badge variant="secondary">relationship graph: none</Badge>
            <Badge variant="secondary">VisitPlan write: none</Badge>
            <Badge variant="secondary">client profile: none</Badge>
            <Badge variant="secondary">policy: none</Badge>
            <Badge variant="secondary">CRM fact: no direct write</Badge>
          </div>
        </div>
      ) : (
        <RouteBContextEmpty
          icon={<ShieldCheck className="size-5" aria-hidden="true" />}
          title="尚無可回帶人物脈絡"
          description="目前沒有 owner-scoped Route B feedback family profile context；會議筆記仍可照常建立。"
        />
      )}
    </section>
  );
}

type MeetingActionDockTab = "summary" | "evidence" | "writeback";

function MeetingActionDock({
  phase,
  turnCount,
  summary,
  canSubmit,
  isSummarizing,
  onGenerateSummary,
  feedbackBridge,
  stateBridge,
  preview,
  result,
  state,
  error,
  selectedIds,
  approvals,
  onRefresh,
  onSelectAll,
  onClear,
  onToggleCandidate,
  onUpdateApproval,
  onSubmit,
}: {
  phase: MeetingPhase;
  turnCount: number;
  summary: PersistedMeetingSummaryDto | null;
  canSubmit: boolean;
  isSummarizing: boolean;
  onGenerateSummary: () => void;
  feedbackBridge: MeetingRouteBFeedbackAdvisorWritebackBridge;
  stateBridge: MeetingRouteBStateProposalWritebackBridge;
  preview: MeetingWritebackPreviewDto | null;
  result: MeetingWritebackResultDto | null;
  state: WritebackState;
  error: string | null;
  selectedIds: string[];
  approvals: Record<string, CandidateApprovalState>;
  onRefresh: () => void;
  onSelectAll: () => void;
  onClear: () => void;
  onToggleCandidate: (candidateId: string) => void;
  onUpdateApproval: (candidateId: string, patch: Partial<CandidateApprovalState>) => void;
  onSubmit: () => void;
}) {
  const feedbackVisible =
    feedbackBridge.status !== "NO_CONTEXT" && feedbackBridge.status !== "NO_FEEDBACK_PROFILE_ITEMS";
  const stateVisible = stateBridge.status !== "NO_CONTEXT" && stateBridge.status !== "NO_STATE_PROPOSALS";
  const bridgeVisible = feedbackVisible || stateVisible;
  const readyPreview = preview?.status === "ready" ? preview : null;
  const evidenceCount =
    (feedbackVisible ? feedbackBridge.summary.cardCount : 0) + (stateVisible ? stateBridge.summary.cardCount : 0);
  const preferredTab: MeetingActionDockTab = !summary || phase === "summarize" ? "summary" : "writeback";
  const [selectedTab, setSelectedTab] = useState<MeetingActionDockTab>(preferredTab);
  const activeTab = selectedTab === "evidence" && !bridgeVisible ? preferredTab : selectedTab;

  return (
    <section
      data-testid="meeting-action-dock"
      data-meeting-action-dock-card-free="true"
      className="overflow-hidden border-y border-hairline bg-background"
    >
      <div className="flex items-start justify-between gap-3 px-3 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 inline-flex text-[#1A3A6B]" title="會議行動">
            <ListChecks className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">會議行動</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              摘要、劇場旁證與寫回確認收在同一流程；人工確認前不直接寫入正式 CRM 事實。
            </p>
          </div>
        </div>
        <Badge variant={summary ? "success" : "outline"}>{summary ? "summary ready" : `${turnCount} turns`}</Badge>
      </div>

      <div className="grid grid-cols-3 divide-x divide-hairline border-t border-hairline text-[11px] text-muted-foreground">
        <div className="px-3 py-2">
          <p className="font-medium text-ink">摘要</p>
          <p className="mt-1 tabular-nums">{summary ? 1 : 0}</p>
        </div>
        <div className="px-3 py-2">
          <p className="font-medium text-ink">旁證</p>
          <p className="mt-1 tabular-nums">{evidenceCount}</p>
        </div>
        <div className="px-3 py-2">
          <p className="font-medium text-ink">寫回</p>
          <p className="mt-1 tabular-nums">{readyPreview?.candidates.length ?? 0}</p>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setSelectedTab(value as MeetingActionDockTab)}
        className="gap-0 border-t border-hairline"
      >
        <TabsList
          variant="line"
          data-meeting-action-dock-tab-rail-card-free="true"
          className="grid h-10 w-full grid-cols-3 gap-0 rounded-none p-0"
        >
          <TabsTrigger
            value="summary"
            aria-label="會議摘要"
            title="會議摘要"
            className="rounded-none border-0 px-2 text-xs"
          >
            <FileText className="size-3.5" aria-hidden="true" />
            <span>摘要</span>
          </TabsTrigger>
          <TabsTrigger
            value="evidence"
            disabled={!bridgeVisible}
            aria-label="劇場旁證"
            title="劇場旁證"
            className="rounded-none border-0 px-2 text-xs"
          >
            <ClipboardList className="size-3.5" aria-hidden="true" />
            <span>旁證</span>
            <span className="tabular-nums text-muted-foreground">{evidenceCount}</span>
          </TabsTrigger>
          <TabsTrigger
            value="writeback"
            aria-label="確認寫回"
            title="確認寫回"
            className="rounded-none border-0 px-2 text-xs"
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>寫回</span>
            <span className="tabular-nums text-muted-foreground">{readyPreview?.candidates.length ?? 0}</span>
          </TabsTrigger>
        </TabsList>

        <div className="px-3">
          <TabsContent value="summary" className="mt-0" keepMounted>
            <MeetingSummaryActionPanel
              phase={phase}
              turnCount={turnCount}
              summary={summary}
              canSubmit={canSubmit}
              isSummarizing={isSummarizing}
              onGenerateSummary={onGenerateSummary}
            />
          </TabsContent>
          <TabsContent value="evidence" className="mt-0" keepMounted>
            <RouteBWritebackBridgeDock feedbackBridge={feedbackBridge} stateBridge={stateBridge} />
          </TabsContent>
          <TabsContent value="writeback" className="mt-0" keepMounted>
            <WritebackPanel
              summary={summary}
              preview={preview}
              result={result}
              state={state}
              error={error}
              selectedIds={selectedIds}
              approvals={approvals}
              onRefresh={onRefresh}
              onSelectAll={onSelectAll}
              onClear={onClear}
              onToggleCandidate={onToggleCandidate}
              onUpdateApproval={onUpdateApproval}
              onSubmit={onSubmit}
            />
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
}

function MeetingSummaryActionPanel({
  phase,
  turnCount,
  summary,
  canSubmit,
  isSummarizing,
  onGenerateSummary,
}: {
  phase: MeetingPhase;
  turnCount: number;
  summary: PersistedMeetingSummaryDto | null;
  canSubmit: boolean;
  isSummarizing: boolean;
  onGenerateSummary: () => void;
}) {
  return (
    <section
      data-testid="meeting-summary-panel"
      data-meeting-action-dock-section="summary"
      data-meeting-action-dock-panel-card-free="true"
      className={cn("space-y-3 py-3 transition-colors", phase === "summarize" && "border-l-2 border-[#1A3A6B] pl-3")}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex text-[#1A3A6B]" title="會議摘要：自動整理決策、行動與待確認，並標註引用">
          <FileText className="size-5" aria-hidden="true" />
        </span>
        <Button
          type="button"
          variant="mono"
          size="icon"
          className="rounded-lg"
          onClick={onGenerateSummary}
          disabled={!canSubmit || turnCount === 0}
          aria-label="生成摘要"
          title="生成摘要"
        >
          {isSummarizing ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      {summary ? (
        <SummaryPanel summary={summary} />
      ) : (
        <RouteBContextEmpty
          icon={<FileText className="size-5" aria-hidden="true" />}
          title={turnCount === 0 ? "先加入會議內容" : "整理這場會議"}
          description={
            turnCount === 0
              ? EMPTY_SUMMARY_NOTICE
              : `已有 ${turnCount} 段記錄，點「生成摘要」整理出決策、行動與待確認。`
          }
        />
      )}
    </section>
  );
}

type RouteBWritebackBridgeDockTab = "feedback" | "state-proposal";

function RouteBWritebackBridgeDock({
  feedbackBridge,
  stateBridge,
}: {
  feedbackBridge: MeetingRouteBFeedbackAdvisorWritebackBridge;
  stateBridge: MeetingRouteBStateProposalWritebackBridge;
}) {
  const feedbackVisible =
    feedbackBridge.status !== "NO_CONTEXT" && feedbackBridge.status !== "NO_FEEDBACK_PROFILE_ITEMS";
  const stateVisible = stateBridge.status !== "NO_CONTEXT" && stateBridge.status !== "NO_STATE_PROPOSALS";

  const feedbackCount = feedbackVisible ? feedbackBridge.summary.cardCount : 0;
  const stateCount = stateVisible ? stateBridge.summary.cardCount : 0;
  const readyCount = [
    feedbackVisible && feedbackBridge.status === "READY_FOR_ADVISOR_REVIEW",
    stateVisible && stateBridge.status === "READY_FOR_ADVISOR_REVIEW",
  ].filter(Boolean).length;
  const preferredTab: RouteBWritebackBridgeDockTab = feedbackVisible ? "feedback" : "state-proposal";
  const [selectedTab, setSelectedTab] = useState<RouteBWritebackBridgeDockTab>(preferredTab);
  const activeTab =
    (selectedTab === "feedback" && feedbackVisible) || (selectedTab === "state-proposal" && stateVisible)
      ? selectedTab
      : preferredTab;

  if (!feedbackVisible && !stateVisible) return null;

  return (
    <section
      data-testid="meeting-route-b-writeback-bridge-dock"
      data-route-b-writeback-bridge-dock
      data-route-b-writeback-bridge-card-free="true"
      data-meeting-action-dock-section="evidence"
      className="overflow-hidden border-y border-hairline bg-background"
    >
      <div className="flex items-start justify-between gap-3 px-3 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 inline-flex text-[#1A3A6B]" title="寫回預覽旁證">
            <ClipboardList className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">寫回預覽旁證</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Route B 人物與狀態只進 MEETING_WRITEBACK_PREVIEW_CONTEXT；摘要與人工確認前不建立寫回候選。
            </p>
          </div>
        </div>
        <Badge variant={readyCount ? "success" : "warning"}>
          {readyCount ? `${readyCount} ready` : "summary required"}
        </Badge>
      </div>

      <div className="grid grid-cols-2 divide-x divide-hairline border-t border-hairline text-[11px] text-muted-foreground">
        <div className="px-3 py-2">
          <p className="font-medium text-ink">人物旁證</p>
          <p className="mt-1 tabular-nums">{feedbackCount}</p>
        </div>
        <div className="px-3 py-2">
          <p className="font-medium text-ink">狀態旁證</p>
          <p className="mt-1 tabular-nums">{stateCount}</p>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setSelectedTab(value as RouteBWritebackBridgeDockTab)}
        className="gap-0 border-t border-hairline"
      >
        <TabsList
          variant="line"
          data-route-b-writeback-bridge-tab-rail-card-free="true"
          className="grid h-10 w-full grid-cols-2 gap-0 rounded-none p-0"
        >
          <TabsTrigger
            value="feedback"
            disabled={!feedbackVisible}
            aria-label="人物脈絡到寫回預覽"
            title="人物脈絡到寫回預覽"
            className="rounded-none border-0 px-2 text-xs"
          >
            <Lightbulb className="size-3.5" aria-hidden="true" />
            <span>人物</span>
            <span className="tabular-nums text-muted-foreground">{feedbackCount}</span>
          </TabsTrigger>
          <TabsTrigger
            value="state-proposal"
            disabled={!stateVisible}
            aria-label="劇場狀態到寫回預覽"
            title="劇場狀態到寫回預覽"
            className="rounded-none border-0 px-2 text-xs"
          >
            <ListChecks className="size-3.5" aria-hidden="true" />
            <span>狀態</span>
            <span className="tabular-nums text-muted-foreground">{stateCount}</span>
          </TabsTrigger>
        </TabsList>

        <div className="px-3">
          <TabsContent value="feedback" className="mt-0">
            <RouteBFeedbackAdvisorWritebackBridgePanel bridge={feedbackBridge} />
          </TabsContent>
          <TabsContent value="state-proposal" className="mt-0">
            <RouteBStateProposalWritebackBridgePanel bridge={stateBridge} />
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
}

function RouteBStateProposalWritebackBridgePanel({
  bridge,
}: {
  bridge: MeetingRouteBStateProposalWritebackBridge;
}) {
  if (bridge.status === "NO_CONTEXT" || bridge.status === "NO_STATE_PROPOSALS") return null;

  const highlightedCards = bridge.cards
    .filter((card) => card.status === "unknown" || card.cardType === "writeback_context_evidence_needed")
    .slice(0, 3);
  const visibleCards = highlightedCards.length ? highlightedCards : bridge.cards.slice(0, 3);
  const isReady = bridge.status === "READY_FOR_ADVISOR_REVIEW";

  return (
    <section
      data-testid="meeting-route-b-state-proposal-writeback-bridge"
      data-route-b-state-proposal-writeback-bridge
      data-route-b-writeback-bridge-panel-card-free="true"
      className="space-y-3 py-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">劇場狀態到寫回預覽</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            theater state proposal 只進 MEETING_WRITEBACK_PREVIEW_CONTEXT；摘要與人工確認前不建立寫回候選。
          </p>
        </div>
        <Badge variant={isReady ? "success" : "warning"}>{bridge.status}</Badge>
      </div>

      <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline text-sm">
        <ContextRailMetric label="預覽脈絡" value={bridge.summary.cardCount} />
        <ContextRailMetric label="待確認" value={bridge.summary.unknownCount} />
        <ContextRailMetric label="需佐證" value={bridge.summary.evidenceNeededCount} />
      </div>

      {bridge.status === "SUMMARY_REQUIRED" ? (
        <div className="border-y border-hairline py-3 text-xs leading-5 text-muted-foreground">
          persisted summary required：先生成並保存會議摘要，之後這些狀態提案才可作為寫回候選審查的旁證脈絡。
        </div>
      ) : null}

      <div className="divide-y divide-hairline border-y border-hairline">
        {visibleCards.map((card) => (
          <article key={card.id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={card.status === "unknown" ? "warning" : "outline"}>
                {card.status === "unknown" ? "待確認" : "推論"}
              </Badge>
              <Badge variant="outline">{card.target}</Badge>
              <Badge variant="success">requiresConfirmation=true</Badge>
            </div>
            <p className="mt-2 text-sm font-medium leading-6 text-ink">{card.label}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{card.detail}</p>
            <div className="mt-2 border-t border-hairline pt-2 text-xs leading-5 text-muted-foreground">
              <p>補問：{card.followUpQuestion}</p>
              <p>advisor confirmation required；這不是 relationship graph 或 CRM fact 寫入。</p>
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">provider: none</Badge>
        <Badge variant="secondary">AiUsageLog: no-provider</Badge>
        <Badge variant="secondary">relationship graph: none</Badge>
        <Badge variant="secondary">VisitPlan write: none</Badge>
        <Badge variant="secondary">CRM fact: no direct write</Badge>
      </div>
    </section>
  );
}

function RouteBFeedbackAdvisorWritebackBridgePanel({
  bridge,
}: {
  bridge: MeetingRouteBFeedbackAdvisorWritebackBridge;
}) {
  if (bridge.status === "NO_CONTEXT" || bridge.status === "NO_FEEDBACK_PROFILE_ITEMS") return null;

  const highlightedCards = bridge.cards
    .filter((card) => card.status === "unknown" || card.status === "inference")
    .slice(0, 3);
  const visibleCards = highlightedCards.length ? highlightedCards : bridge.cards.slice(0, 3);
  const isReady = bridge.status === "READY_FOR_ADVISOR_REVIEW";

  return (
    <section
      data-testid="meeting-route-b-feedback-advisor-writeback-bridge"
      data-route-b-feedback-advisor-writeback-bridge
      data-route-b-writeback-bridge-panel-card-free="true"
      className="space-y-3 py-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">人物脈絡到寫回預覽</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            theater feedback family profile 只進 MEETING_WRITEBACK_PREVIEW_CONTEXT；摘要與人工確認前不建立寫回候選。
          </p>
        </div>
        <Badge variant={isReady ? "success" : "warning"}>{bridge.status}</Badge>
      </div>

      <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline text-sm">
        <ContextRailMetric label="預覽脈絡" value={bridge.summary.cardCount} />
        <ContextRailMetric label="推論" value={bridge.summary.inferenceCount} />
        <ContextRailMetric label="待確認" value={bridge.summary.unknownCount} />
      </div>

      {bridge.status === "SUMMARY_REQUIRED" ? (
        <div className="border-y border-hairline py-3 text-xs leading-5 text-muted-foreground">
          persisted summary required：先生成並保存會議摘要，之後這些人物脈絡才可作為寫回候選審查的旁證脈絡。
        </div>
      ) : null}

      <div className="divide-y divide-hairline border-y border-hairline">
        {visibleCards.map((card) => (
          <article key={card.id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={card.status === "confirmed" ? "success" : card.status === "inference" ? "outline" : "warning"}>
                {card.status === "confirmed" ? "已知" : card.status === "inference" ? "推論" : "待確認"}
              </Badge>
              <Badge variant="outline">{card.target}</Badge>
              <Badge variant="outline">{card.fieldLabel}</Badge>
              <Badge variant="success">requiresConfirmation=true</Badge>
            </div>
            <p className="mt-2 text-sm font-medium leading-6 text-ink">{card.label}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{card.detail}</p>
            <div className="mt-2 border-t border-hairline pt-2 text-xs leading-5 text-muted-foreground">
              <p>補問：{card.followUpQuestion}</p>
              <p>advisor confirmation required；這不是 relationship graph、VisitPlan、client profile、policy 或 CRM fact 寫入。</p>
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">provider: none</Badge>
        <Badge variant="secondary">AiUsageLog: no-provider</Badge>
        <Badge variant="secondary">relationship graph: none</Badge>
        <Badge variant="secondary">VisitPlan write: none</Badge>
        <Badge variant="secondary">client profile: none</Badge>
        <Badge variant="secondary">policy: none</Badge>
        <Badge variant="secondary">CRM fact: no direct write</Badge>
      </div>
    </section>
  );
}

const MEETING_STAGES: { id: MeetingPhase; label: string }[] = [
  { id: "capture", label: "捕捉" },
  { id: "summarize", label: "摘要" },
  { id: "act", label: "行動" },
];

function StageTracker({ phase }: { phase: MeetingPhase }) {
  const currentIndex = MEETING_STAGES.findIndex((stage) => stage.id === phase);

  return (
    <ol className="flex items-center" aria-label="會議進度">
      {MEETING_STAGES.map((stage, index) => {
        const status = index < currentIndex ? "done" : index === currentIndex ? "active" : "upcoming";

        return (
          <li key={stage.id} className="flex items-center">
            <span
              title={stage.label}
              aria-label={stage.label}
              aria-current={status === "active" ? "step" : undefined}
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors",
                status === "active" && "border-[#1A3A6B] bg-[#1A3A6B] text-white",
                status === "done" && "border-ink bg-ink text-paper",
                status === "upcoming" && "border-hairline bg-card text-muted-foreground",
              )}
            >
              {status === "done" ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : index + 1}
            </span>
            {index < MEETING_STAGES.length - 1 ? (
              <span
                className={cn("h-px w-4", index < currentIndex ? "bg-ink" : "bg-hairline")}
                aria-hidden="true"
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function StatChip({
  icon,
  label,
  value,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  testId?: string;
}) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-card px-2.5 py-1 text-muted-foreground"
      title={label}
      aria-label={`${label} ${value}`}
    >
      {icon}
      <span data-testid={testId} className="text-sm font-semibold tabular-nums text-ink">
        {value}
      </span>
    </span>
  );
}

function DotStat({
  tone,
  label,
  value,
}: {
  tone: "confirmed" | "inference" | "unknown";
  label: string;
  value: number;
}) {
  return (
    <span className="inline-flex items-center gap-1.5" title={label} aria-label={`${label} ${value}`}>
      <span
        aria-hidden="true"
        className={cn(
          "size-2 rounded-full",
          tone === "confirmed" && "bg-[#1A3A6B]",
          tone === "inference" && "bg-muted-foreground",
          tone === "unknown" && "bg-amber-500",
        )}
      />
      <span className="text-sm font-semibold tabular-nums text-ink">{value}</span>
    </span>
  );
}

function CaptureLane({
  icon,
  label,
  value,
  placeholder,
  disabled,
  isBusy,
  buttonLabel,
  buttonAriaLabel,
  onChange,
  onSubmit,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  placeholder: string;
  disabled: boolean;
  isBusy: boolean;
  buttonLabel: string;
  buttonAriaLabel?: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  testId: string;
}) {
  return (
    <div data-meeting-capture-lane-card-free="true" className="flex flex-col">
      <Textarea
        data-testid={testId}
        className="min-h-32 flex-1 resize-y rounded-none border-hairline bg-background text-sm leading-6"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[#1A3A6B]" title={label} aria-label={label}>
          {icon}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="rounded-lg"
          onClick={onSubmit}
          disabled={disabled || !value.trim()}
          aria-label={buttonAriaLabel ?? buttonLabel}
          title={buttonLabel}
        >
          {isBusy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
        </Button>
      </div>
    </div>
  );
}

function TurnCard({ turn, memories }: { turn: MeetingTurnDto; memories: MeetingMemoryDto[] }) {
  const relatedMemories = memories.filter((memory) => memory.turnId === turn.id);

  const isTranscript = turn.transcriptFinal;

  return (
    <article
      data-meeting-turn-row-card-free="true"
      className={cn(
        "border-l-2 py-3 pl-3",
        isTranscript ? "border-l-[#1A3A6B]" : "border-l-hairline",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex"
          title={isTranscript ? "逐字轉寫" : "手動筆記"}
          aria-label={isTranscript ? "逐字轉寫" : "手動筆記"}
        >
          {isTranscript ? (
            <Mic className="size-3.5 text-[#1A3A6B]" aria-hidden="true" />
          ) : (
            <NotebookPen className="size-3.5 text-muted-foreground" aria-hidden="true" />
          )}
        </span>
        <time className="text-xs tabular-nums text-muted-foreground" dateTime={turn.occurredAt}>
          {formatDateTime(turn.occurredAt)}
        </time>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink">{turn.content}</p>
      {relatedMemories.length ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {relatedMemories.slice(0, 4).map((memory) => (
            <Badge key={memory.id} variant="outline">
              {displayDataClass(memory.dataClass)}
            </Badge>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function KeepNoteCard({
  turn,
  memories,
  pinned,
  disabled,
  onTogglePin,
  onEdit,
  onDelete,
}: {
  turn: MeetingTurnDto;
  memories: MeetingMemoryDto[];
  pinned: boolean;
  disabled: boolean;
  onTogglePin: (turnId: string) => void;
  onEdit: (turnId: string, content: string) => void;
  onDelete: (turnId: string) => void;
}) {
  const relatedMemories = memories.filter((memory) => memory.turnId === turn.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(turn.content);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const saveEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === turn.content) {
      setEditing(false);
      return;
    }
    onEdit(turn.id, trimmed);
    setEditing(false);
  };

  if (editing) {
    return (
      <article
        data-meeting-note-row-card-free="true"
        data-meeting-note-edit-row-card-free="true"
        className="break-inside-avoid border-l-2 border-[#1A3A6B] py-3 pl-3"
      >
        <Textarea
          className="min-h-24 resize-y rounded-none border-hairline bg-background text-sm leading-6"
          value={draft}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          aria-label="編輯隨筆"
        />
        <div className="mt-2 flex justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="rounded-lg text-muted-foreground"
            onClick={() => setEditing(false)}
            aria-label="取消編輯"
            title="取消"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className="rounded-lg"
            onClick={saveEdit}
            disabled={disabled || !draft.trim()}
            aria-label="儲存隨筆"
            title="儲存"
          >
            <Check className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </article>
    );
  }

  return (
    <article
      data-meeting-note-row-card-free="true"
      className={cn(
        "break-inside-avoid py-3",
        pinned && "border-l-2 border-[#1A3A6B] pl-3",
      )}
    >
      <p className="whitespace-pre-wrap text-sm leading-6 text-ink">{turn.content}</p>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <time className="text-[11px] tabular-nums text-muted-foreground" dateTime={turn.occurredAt}>
          {formatDateTime(turn.occurredAt)}
        </time>
        {relatedMemories.length ? (
          <div className="flex flex-wrap justify-end gap-1">
            {relatedMemories.slice(0, 2).map((memory) => (
              <Badge key={memory.id} variant="outline">
                {displayDataClass(memory.dataClass)}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex items-center justify-end gap-0.5 border-t border-hairline pt-2">
        {confirmingDelete ? (
          <>
            <span className="mr-auto text-[11px] text-muted-foreground">刪除這則隨筆？</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-lg text-muted-foreground"
              onClick={() => setConfirmingDelete(false)}
              aria-label="取消刪除"
              title="取消"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-lg text-destructive"
              onClick={() => {
                setConfirmingDelete(false);
                onDelete(turn.id);
              }}
              disabled={disabled}
              aria-label="確認刪除"
              title="確認刪除"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={cn("rounded-lg", pinned ? "text-[#1A3A6B]" : "text-muted-foreground")}
              onClick={() => onTogglePin(turn.id)}
              aria-label={pinned ? "取消釘選" : "釘選"}
              title={pinned ? "取消釘選" : "釘選"}
            >
              <Pin className={cn("size-4", pinned && "fill-current")} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-lg text-muted-foreground"
              onClick={() => {
                setDraft(turn.content);
                setEditing(true);
              }}
              disabled={disabled}
              aria-label="編輯隨筆"
              title="編輯"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-lg text-muted-foreground"
              onClick={() => setConfirmingDelete(true)}
              disabled={disabled}
              aria-label="刪除隨筆"
              title="刪除"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
    </article>
  );
}

function SummaryPanel({ summary }: { summary: PersistedMeetingSummaryDto }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      className="space-y-4"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <div className="rounded-lg border border-hairline bg-paper p-3">
        <p data-testid="meeting-summary-headline" className="text-base font-semibold leading-6 text-ink">
          {summary.headline}
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{summary.summary}</p>
        {summary.citations.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline">{summary.citations.length} 則引用</Badge>
          </div>
        ) : null}
      </div>
      <SummaryList title="決策" items={summary.decisions} />
      <ActionList items={summary.actionItems} />
      <SummaryList title="待確認問題" items={summary.openQuestions} />
    </motion.div>
  );
}

function WritebackPanel({
  summary,
  preview,
  result,
  state,
  error,
  selectedIds,
  approvals,
  onRefresh,
  onSelectAll,
  onClear,
  onToggleCandidate,
  onUpdateApproval,
  onSubmit,
}: {
  summary: PersistedMeetingSummaryDto | null;
  preview: MeetingWritebackPreviewDto | null;
  result: MeetingWritebackResultDto | null;
  state: WritebackState;
  error: string | null;
  selectedIds: string[];
  approvals: Record<string, CandidateApprovalState>;
  onRefresh: () => void;
  onSelectAll: () => void;
  onClear: () => void;
  onToggleCandidate: (candidateId: string) => void;
  onUpdateApproval: (candidateId: string, patch: Partial<CandidateApprovalState>) => void;
  onSubmit: () => void;
}) {
  const isLoading = state === "loading";
  const isSaving = state === "saving";
  const readyPreview = preview?.status === "ready" ? preview : null;
  const selectedCount = selectedIds.length;

  return (
    <section
      data-testid="meeting-writeback-panel"
      data-meeting-action-dock-section="writeback"
      data-meeting-action-dock-panel-card-free="true"
      className="space-y-3 py-3"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex text-[#1A3A6B]" title="寫回確認：選擇摘要項目成為 CRM 候選、洞察或追蹤任務">
          <ListChecks className="size-5" aria-hidden="true" />
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-lg text-muted-foreground"
          onClick={onRefresh}
          disabled={!summary || isLoading || isSaving}
          aria-label="更新候選"
          title="更新候選"
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCcw className="size-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      {!summary ? (
        <EmptyState
          icon={<ClipboardList className="size-5" aria-hidden="true" />}
          title="先生成摘要"
          description="寫回候選只會從已持久化、可引用的會議摘要產生。"
        />
      ) : preview?.status === "summary_required" ? (
        <EmptyState
          icon={<FileText className="size-5" aria-hidden="true" />}
          title="摘要尚未就緒"
          description="請先生成會議摘要，再回來確認可寫回的項目。"
        />
      ) : isLoading && !readyPreview ? (
        <div className="border-y border-hairline py-3 text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
          正在讀取寫回候選...
        </div>
      ) : readyPreview ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline text-sm">
            <ContextRailMetric label="決策" value={readyPreview.sourceCounts.decisions} />
            <ContextRailMetric label="行動" value={readyPreview.sourceCounts.actionItems} />
            <ContextRailMetric label="待確認" value={readyPreview.sourceCounts.openQuestions} />
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="rounded-lg"
              onClick={onSelectAll}
              disabled={isSaving || readyPreview.candidates.every((candidate) => !candidate.canSelect)}
              aria-label="全選可寫回"
              title="全選可寫回"
            >
              <ListChecks className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-lg"
              onClick={onClear}
              disabled={isSaving || selectedCount === 0}
              aria-label="清除選取"
              title="清除選取"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
            <span className="text-xs tabular-nums text-muted-foreground" title="已選取">
              {selectedCount}
            </span>
          </div>

          {readyPreview.candidates.length ? (
            <div
              data-meeting-writeback-candidate-list-card-free="true"
              className="divide-y divide-hairline border-y border-hairline"
            >
              {readyPreview.candidates.map((candidate) => (
                <WritebackCandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  selected={selectedIds.includes(candidate.id)}
                  approval={approvals[candidate.id] ?? { reason: "", riskAccepted: false }}
                  disabled={isSaving}
                  onToggle={() => onToggleCandidate(candidate.id)}
                  onApprovalChange={(patch) => onUpdateApproval(candidate.id, patch)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<ClipboardList className="size-5" aria-hidden="true" />}
              title="沒有可寫回候選"
              description="目前摘要沒有決策、行動項或待確認問題。"
            />
          )}

          {error ? (
            <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>{error}</p>
            </div>
          ) : null}

          {result ? <WritebackResultSummary result={result} /> : null}

          <Button
            data-testid="meeting-writeback-submit"
            type="button"
            variant="mono"
            className="h-10 w-full rounded-lg"
            onClick={onSubmit}
            disabled={isSaving || selectedCount === 0}
            aria-label="確認寫回"
            title="確認寫回"
          >
            {isSaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      ) : (
        <EmptyState
          icon={<ClipboardList className="size-5" aria-hidden="true" />}
          title="尚未讀取寫回候選"
          description="摘要生成後會自動載入，也可以手動更新。"
        />
      )}
    </section>
  );
}

function WritebackCandidateCard({
  candidate,
  selected,
  approval,
  disabled,
  onToggle,
  onApprovalChange,
}: {
  candidate: MeetingWritebackCandidateDto;
  selected: boolean;
  approval: CandidateApprovalState;
  disabled: boolean;
  onToggle: () => void;
  onApprovalChange: (patch: Partial<CandidateApprovalState>) => void;
}) {
  return (
    <article
      data-testid="meeting-writeback-candidate"
      data-meeting-writeback-candidate-card-free="true"
      className={cn("py-3", selected && "border-l-2 border-[#1A3A6B] pl-3")}
    >
      <div className="flex items-start gap-3">
        <input
          data-testid="meeting-writeback-checkbox"
          type="checkbox"
          className="mt-1 size-4 rounded border-hairline accent-[#1A3A6B]"
          checked={selected}
          disabled={disabled || !candidate.canSelect}
          aria-label={`選取${displayCandidateKind(candidate.kind)}`}
          onChange={onToggle}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={candidate.kind === "CONFIRMED_FACT" ? "default" : "outline"}>{displayCandidateKind(candidate.kind)}</Badge>
            <Badge variant={candidate.target === "CRM_CANDIDATE" ? "blue" : "secondary"}>{displayWritebackTarget(candidate.target)}</Badge>
            <Badge variant={candidate.sensitivity === "HIGHLY_SENSITIVE" ? "warning" : "outline"}>{displayCandidateSensitivity(candidate.sensitivity)}</Badge>
            {candidate.reviewContext?.length ? (
              <Popover>
                <PopoverTrigger
                  aria-label="查看劇場回饋旁證"
                  title="查看劇場回饋旁證"
                  className="inline-flex h-7 items-center gap-1 rounded-none border border-hairline bg-background px-2 text-xs text-ink transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-meeting-writeback-review-context-trigger-card-free="true"
                >
                  <Lightbulb className="size-3.5" aria-hidden="true" />
                  <span className="tabular-nums">{candidate.reviewContext.length}</span>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="max-h-[min(70vh,520px)] w-[min(360px,calc(100vw-2rem))] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                  data-testid="meeting-writeback-feedback-advisor-review-context"
                  data-meeting-writeback-feedback-advisor-review-context-card-free="true"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">劇場回饋旁證</Badge>
                    <Badge variant="outline">MEETING_WRITEBACK_PREVIEW_CONTEXT</Badge>
                    <Badge variant="success">人工確認必要</Badge>
                  </div>
                  <div className="mt-3 divide-y divide-hairline border-y border-hairline">
                    {candidate.reviewContext.map((context) => (
                      <div key={context.contextCardId} className="py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={context.status === "confirmed" ? "success" : context.status === "unknown" ? "warning" : "outline"}>
                            {displayFeedbackAdvisorReviewStatus(context.status)}
                          </Badge>
                          <Badge variant="outline">{context.targetLabel}</Badge>
                          <Badge variant="outline">{context.fieldLabel}</Badge>
                        </div>
                        <p className="mt-2 text-xs font-medium leading-5 text-ink">{context.label}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{context.detail}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">補問：{context.followUpQuestion}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge variant="secondary">provider: none</Badge>
                    <Badge variant="secondary">relationship graph: none</Badge>
                    <Badge variant="secondary">VisitPlan: none</Badge>
                    <Badge variant="secondary">client profile: none</Badge>
                    <Badge variant="secondary">policy: none</Badge>
                    <Badge variant="secondary">CRM fact: no direct write</Badge>
                  </div>
                </PopoverContent>
              </Popover>
            ) : null}
          </div>
          <p className="mt-2 break-words text-sm leading-6 text-ink">{candidate.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline">{MEETING_DATA_CLASS_LABEL[candidate.dataClass]}</Badge>
            <Badge variant="outline">{candidate.citationTurnIds.length} 則引用</Badge>
          </div>
          {candidate.blockedReason ? <p className="mt-2 text-xs leading-5 text-destructive">{candidate.blockedReason}</p> : null}
        </div>
      </div>

      {selected && candidate.requiresReason ? (
        <div data-meeting-writeback-confirmation-strip-card-free="true" className="mt-3 border-y border-hairline py-3">
          <label className="text-xs font-medium text-ink" htmlFor={`meeting-writeback-reason-${candidate.id}`}>
            確認理由
          </label>
          <Textarea
            id={`meeting-writeback-reason-${candidate.id}`}
            data-testid="meeting-writeback-reason"
            className="mt-2 min-h-20 resize-y rounded-none text-sm"
            value={approval.reason}
            placeholder={candidate.reasonHint ?? "請補上這個寫回候選的確認理由..."}
            disabled={disabled}
            onChange={(event) => onApprovalChange({ reason: event.target.value })}
          />
          <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <input
              data-testid="meeting-writeback-risk"
              type="checkbox"
              className="mt-0.5 size-4 rounded border-hairline accent-[#1A3A6B]"
              checked={approval.riskAccepted}
              disabled={disabled}
              onChange={(event) => onApprovalChange({ riskAccepted: event.target.checked })}
            />
            我已確認此高敏感資訊只建立候選或追蹤事件，並接受後續人工審核責任。
          </label>
        </div>
      ) : null}
    </article>
  );
}

function WritebackResultSummary({ result }: { result: MeetingWritebackResultDto }) {
  return (
    <div
      data-testid="meeting-writeback-result"
      data-meeting-writeback-result-card-free="true"
      className="border-y border-hairline py-3 text-sm"
    >
      <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline">
        <ResultMetric label="已建立" value={result.createdEvents.length} testId="meeting-writeback-created-count" />
        <ResultMetric label="被阻擋" value={result.blocked.length} testId="meeting-writeback-blocked-count" />
        <ResultMetric label="略過" value={result.skipped.length} testId="meeting-writeback-skipped-count" />
      </div>
      {result.createdEvents.length ? (
        <div className="mt-3 divide-y divide-hairline border-y border-hairline">
          {result.createdEvents.slice(0, 4).map((event) => (
            <div key={event.id} className="py-2">
              <p className="font-medium text-ink">{event.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{displayWritebackTarget(event.target)} / {formatDateTime(event.occurredAt)}</p>
            </div>
          ))}
        </div>
      ) : null}
      {result.blocked.length ? (
        <div className="mt-3 divide-y divide-destructive/20 border-y border-destructive/30">
          {result.blocked.slice(0, 3).map((item) => (
            <p key={item.candidateId} className="py-2 text-xs leading-5 text-destructive">
              {item.reason}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ResultMetric({ label, value, testId }: { label: string; value: number; testId: string }) {
  return (
    <div className="px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p data-testid={testId} className="mt-1 text-lg font-semibold tabular-nums text-ink">
        {value}
      </p>
    </div>
  );
}

function SummaryList({ title, items }: { title: string; items: MeetingSummaryItem[] }) {
  if (!items.length) return null;

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{title}</p>
      <div className="space-y-2">
        {items.map((item) => (
          <SummaryItemCard key={item.id} text={item.text} dataClass={item.dataClass} citations={item.citations} />
        ))}
      </div>
    </div>
  );
}

function ActionList({ items }: { items: MeetingActionItem[] }) {
  if (!items.length) return null;

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">行動項</p>
      <div className="space-y-2">
        {items.map((item) => (
          <SummaryItemCard key={item.id} text={item.text} dataClass={item.dataClass} citations={item.citations} />
        ))}
      </div>
    </div>
  );
}

function SummaryItemCard({
  text,
  dataClass,
  citations,
}: {
  text: string;
  dataClass: MeetingDataClass;
  citations: MeetingCitation[];
}) {
  return (
    <div className="rounded-lg border border-hairline bg-paper p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={dataClass === "UNKNOWN" ? "warning" : "outline"}>{MEETING_DATA_CLASS_LABEL[dataClass]}</Badge>
        <Badge variant="outline">{citations.length} 引用</Badge>
      </div>
      <p className="mt-2 text-sm leading-6 text-ink">{text}</p>
    </div>
  );
}

function ContextRailMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function RouteBContextEmpty({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="border-y border-dashed border-hairline py-3 text-sm">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>
        <div>
          <p className="font-semibold text-ink">{title}</p>
          <p className="mt-1 leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  className = "",
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border border-dashed border-hairline bg-paper p-4 text-sm ${className}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>
        <div>
          <p className="font-semibold text-ink">{title}</p>
          <p className="mt-1 leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>
    </div>
  );
}

async function createMeetingSession(
  scope: { planId?: string; clientId?: string },
  signal?: AbortSignal,
): Promise<MeetingSessionSnapshotDto> {
  const response = await fetch("/api/ai/meeting/sessions", {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify({
      ...(scope.planId ? { visitPlanId: scope.planId } : {}),
      ...(scope.clientId ? { clientId: scope.clientId } : {}),
      title: scope.planId ? "AI 拜訪會議" : "AI 客戶會議",
    }),
    signal,
  });

  return readRequiredJson<MeetingSessionSnapshotDto>(response, "MEETING_SESSION_CREATE_FAILED");
}

async function readLatestMeetingSession(
  scope: { planId?: string; clientId?: string },
  signal?: AbortSignal,
): Promise<MeetingSessionSnapshotDto | null> {
  const params = new URLSearchParams();
  if (scope.planId) params.set("visitPlanId", scope.planId);
  if (scope.clientId) params.set("clientId", scope.clientId);

  if (!params.toString()) {
    return null;
  }

  const response = await fetch(`/api/ai/meeting/sessions?${params.toString()}`, {
    method: "GET",
    signal,
  });

  const body = await readRequiredJson<MeetingSessionLatestResponse>(
    response,
    "MEETING_SESSION_LOOKUP_FAILED",
  );

  return body.status === "found" ? body.snapshot : null;
}

async function readMeetingSession(sessionId: string, signal?: AbortSignal): Promise<MeetingSessionSnapshotDto> {
  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}`, {
    method: "GET",
    signal,
  });

  return readRequiredJson<MeetingSessionSnapshotDto>(response, "MEETING_SESSION_READ_FAILED");
}

async function appendMeetingTurn(sessionId: string, source: TurnSource, content: string) {
  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/turns`, {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify({
      role: "USER",
      modality: source === "VOICE_FINAL_TRANSCRIPT" ? "VOICE_TRANSCRIPT_FALLBACK" : "TEXT",
      source,
      content,
      transcriptFinal: source === "VOICE_FINAL_TRANSCRIPT",
      outlineSegmentId: "capture",
      occurredAt: new Date().toISOString(),
      issueTags: source === "VOICE_FINAL_TRANSCRIPT" ? ["meeting-final-transcript"] : ["meeting-manual-note"],
      pqQuestionIds: [],
    }),
  });

  await readRequiredJson<unknown>(response, "MEETING_TURN_APPEND_FAILED");
}

async function updateMeetingNote(
  sessionId: string,
  turnId: string,
  content: string,
): Promise<MeetingSessionSnapshotDto> {
  const response = await fetch(
    `/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/turns/${encodeURIComponent(turnId)}`,
    {
      method: "PATCH",
      headers: requestHeaders,
      body: JSON.stringify({ content }),
    },
  );

  return readRequiredJson<MeetingSessionSnapshotDto>(response, "MEETING_NOTE_UPDATE_FAILED");
}

async function deleteMeetingNote(sessionId: string, turnId: string): Promise<MeetingSessionSnapshotDto> {
  const response = await fetch(
    `/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/turns/${encodeURIComponent(turnId)}`,
    { method: "DELETE" },
  );

  return readRequiredJson<MeetingSessionSnapshotDto>(response, "MEETING_NOTE_DELETE_FAILED");
}

async function transcribeMeetingAudio(
  sessionId: string,
  file: File,
): Promise<{ status: "ok" } | { status: "disabled" }> {
  const form = new FormData();
  form.append("audio", file, file.name || "meeting-audio.webm");

  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/transcribe`, {
    method: "POST",
    body: form,
  });

  if (response.status === 503) {
    return { status: "disabled" };
  }

  await readRequiredJson<unknown>(response, "MEETING_TRANSCRIBE_FAILED");
  return { status: "ok" };
}

async function readMeetingSummary(sessionId: string, signal?: AbortSignal): Promise<PersistedMeetingSummaryDto | null> {
  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/summary`, {
    method: "GET",
    signal,
  });

  if (response.status === 404) return null;

  const body = await readRequiredJson<MeetingSummaryReadResponse>(response, "MEETING_SUMMARY_READ_FAILED");
  return body.status === "found" ? body.summary : null;
}

async function generateMeetingSummary(sessionId: string): Promise<PersistedMeetingSummaryDto> {
  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/summary`, {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify({
      mode: "DETERMINISTIC_NO_PROVIDER",
      overwrite: true,
    }),
  });

  const body = await readRequiredJson<MeetingSummaryWriteResponse>(response, "MEETING_SUMMARY_GENERATION_FAILED");
  return body.summary;
}

async function readMeetingWritebacks(
  sessionId: string,
  signal?: AbortSignal,
): Promise<MeetingWritebackPreviewDto> {
  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/writebacks`, {
    method: "GET",
    signal,
  });

  return readRequiredJson<MeetingWritebackPreviewDto>(response, "MEETING_WRITEBACK_READ_FAILED");
}

async function saveMeetingWritebacks(
  sessionId: string,
  body: {
    candidateIds: string[];
    approvals: { candidateId: string; reason?: string; riskAccepted: boolean }[];
  },
): Promise<MeetingWritebackResultDto | MeetingWritebackSummaryRequiredDto> {
  const response = await fetch(`/api/ai/meeting/sessions/${encodeURIComponent(sessionId)}/writebacks`, {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify(body),
  });

  return readRequiredJson<MeetingWritebackResultDto | MeetingWritebackSummaryRequiredDto>(
    response,
    "MEETING_WRITEBACK_SAVE_FAILED",
  );
}

function toWritebackPreview(result: MeetingWritebackResultDto): MeetingWritebackReadyDto {
  return {
    status: "ready",
    sessionId: result.sessionId,
    clientId: result.clientId,
    clientSensitivity: result.clientSensitivity,
    summary: result.summary,
    sourceCounts: result.sourceCounts,
    candidates: result.candidates,
    safety: result.safety,
  };
}

async function readRequiredJson<T>(response: Response, fallbackMessage: string): Promise<T> {
  const body = await readJson<unknown>(response);

  if (!response.ok) {
    throw new Error(resolveApiError(body, fallbackMessage));
  }

  return body as T;
}

async function readJson<T>(response: Response): Promise<T | null> {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function resolveApiError(body: unknown, fallbackMessage: string): string {
  if (isRecord(body)) {
    const error = body.error;
    if (typeof error === "string" && error.trim()) return error;

    const blockedPaths = body.blockedPayloadPaths;
    if (Array.isArray(blockedPaths) && blockedPaths.length > 0) {
      return "MEETING_PAYLOAD_BLOCKED";
    }
  }

  return fallbackMessage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function displayDataClass(value: string): string {
  if (isMeetingDataClass(value)) return MEETING_DATA_CLASS_LABEL[value];
  if (value === "INSTRUCTION") return "指令";
  return value;
}

function isMeetingDataClass(value: string): value is MeetingDataClass {
  return value === "CONFIRMED" || value === "FACT" || value === "INFERENCE" || value === "UNKNOWN";
}

function displayCandidateKind(kind: MeetingWritebackCandidateKind): string {
  switch (kind) {
    case "CONFIRMED_FACT":
      return "已確認";
    case "INFERENCE":
      return "推論";
    case "ACTION_ITEM":
      return "行動項";
    case "UNKNOWN":
      return "待確認";
  }
}

function displayWritebackTarget(target: MeetingWritebackTarget): string {
  switch (target) {
    case "CRM_CANDIDATE":
      return "CRM 候選";
    case "INTERVIEW_INSIGHT":
      return "顧問洞察";
    case "FOLLOW_UP_TASK":
      return "追蹤任務";
    case "BLOCKED":
      return "不可寫回";
  }
}

function displayCandidateSensitivity(sensitivity: MeetingWritebackSensitivity): string {
  switch (sensitivity) {
    case "HIGHLY_SENSITIVE":
      return "高敏感";
    case "SENSITIVE":
      return "敏感";
    case "NORMAL":
      return "一般";
  }
}

function displayFeedbackAdvisorReviewStatus(status: MeetingWritebackCandidateReviewContext["status"]): string {
  if (status === "confirmed") return "已知旁證";
  if (status === "inference") return "推論旁證";
  return "待確認旁證";
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("zh-TW", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
