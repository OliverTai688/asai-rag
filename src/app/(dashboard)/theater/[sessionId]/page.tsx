"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BrainCircuit,
  ChevronDown,
  CircleAlert,
  Eye,
  Gamepad2,
  Info,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { QuickstartGuide } from "@/components/demo/quickstart-guide";
import { SpotlightTour } from "@/components/demo/spotlight-tour";
import { Badge } from "@/components/ui/badge";
import { RouteBStageGraph } from "@/components/theater/route-b-stage-graph";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { clientService } from "@/domains/client/service";
import {
  demoQuickstart,
  getQuickstartStep,
  getQuickstartTheaterFixture,
} from "@/domains/demo/quickstart";
import { theaterTourSteps } from "@/domains/demo/tour-steps";
import { useSpinStore } from "@/domains/spin/store";
import type { RouteBComplianceReviewIntake } from "@/domains/theater/route-b-compliance-review-intake";
import type { TheaterRouteBFeedbackReview } from "@/domains/theater/route-b-feedback-review";
import { buildRouteBMeetingSignalSourceRenderModel } from "@/domains/theater/route-b-meeting-signal-source-render";
import type { TheaterRouteBNextTurnAppendCandidate } from "@/domains/theater/route-b-next-turn-append";
import type { TheaterRouteBNextTurnDraft } from "@/domains/theater/route-b-next-turn";
import type { TheaterRouteBNextTurnProviderRunResult } from "@/domains/theater/route-b-next-turn-provider";
import {
  buildRouteBRedLineActionRecordsFromStateMap,
  buildRouteBSevereRedLineActionWorkflow,
  type RouteBRedLineActionPersistenceState,
  type RouteBRedLineActionState,
  type RouteBSevereRedLineActionWorkflow,
} from "@/domains/theater/route-b-red-line-action-workflow";
import {
  buildRouteBSevereRedLineWarningPreview,
  type RouteBSevereRedLineWarningPreview,
} from "@/domains/theater/route-b-severe-red-line-preview";
import type { RouteBSessionSnapshot } from "@/domains/theater/route-b-session";
import { theaterService } from "@/domains/theater/service";
import { useTheaterStore } from "@/domains/theater/store";
import type { TheaterScore, TheaterSession, TheaterTurn } from "@/domains/theater/types";
import { cn } from "@/lib/utils";

const SCORE_ITEMS: Array<{ key: keyof Pick<TheaterScore, "empathy" | "questioning" | "clarity" | "objectionHandling" | "closing">; label: string }> = [
  { key: "empathy", label: "同理心" },
  { key: "questioning", label: "提問力" },
  { key: "clarity", label: "清晰度" },
  { key: "objectionHandling", label: "異議處理" },
  { key: "closing", label: "締結感" },
];

const EMPTY_TURNS: TheaterTurn[] = [];

type RouteBFeedbackReviewStatus = "idle" | "loading" | "ready" | "empty" | "error" | "generating";
type RouteBComplianceReviewIntakeStatus = "idle" | "loading" | "ready" | "empty" | "error";
type RouteBProviderCandidateStatus = "idle" | "generating" | "ready" | "error";
type RouteBStageMode = "CONVERSE" | "OBSERVE" | "COMMENT";
type RouteBStageView = "CHAT" | "MAP";
type RouteBSourceEvidenceMode = "meeting" | "family" | "edge";
type RouteBReviewMode = "feedback" | "compliance";
type RouteBFeedbackBrowserMode = "overview" | "perspectives" | "redLines";
type RouteBComplianceBrowserMode = "overview" | "candidate" | "boundary";
type RouteBContextMode = "guard" | "director" | "relationships" | "narrator" | "visibility";
type RouteBNextTurnBrowserMode = "preview" | "sources" | "provider" | "guard";
type RouteBMeetingSignalGrounding = NonNullable<
  NonNullable<RouteBSessionSnapshot["scene"]["sourceGrounding"]>["meetingRelationshipSignals"]
>;
type RouteBRelationshipEdgeShadowGrounding = NonNullable<
  NonNullable<RouteBSessionSnapshot["scene"]["sourceGrounding"]>["relationshipEdgeShadow"]
>;
type RouteBFamilyProfileGrounding = NonNullable<
  NonNullable<RouteBSessionSnapshot["scene"]["sourceGrounding"]>["familyProfiles"]
>;
type RouteBMeetingSignalRuntimeGrounding =
  TheaterRouteBNextTurnDraft["inputSummary"]["meetingRelationshipSignalGrounding"];
type RouteBRelationshipEdgeShadowRuntimeGrounding =
  TheaterRouteBNextTurnDraft["inputSummary"]["relationshipEdgeShadowGrounding"];
type RouteBFamilyProfileRuntimeGrounding =
  TheaterRouteBNextTurnDraft["inputSummary"]["familyProfileGrounding"];
type RouteBRedLineActionPersistenceStatus = "idle" | "loading" | "saving" | "ready" | "error";

type RouteBFeedbackReviewEmptyPayload = {
  status: "EMPTY";
  providerCallAttempted: false;
  aiUsageLogWritten: false;
  writesConfirmedCrmFact: false;
};

type RouteBComplianceReviewIntakeEmptyPayload = {
  status: "EMPTY";
  actionId: "route-b-red-line-compliance-review-intake";
  providerCallAttempted: false;
  aiUsageLogWritten: false;
  writesConfirmedCrmFact: false;
  triggersExternalNotification: false;
  noFormalFinding: true;
};

function normalizeParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function readTheaterSessionIdFromPath(pathname: string) {
  const match = pathname.match(/\/theater\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : undefined;
}

export default function TheaterSimulationPage() {
  return (
    <Suspense fallback={<TheaterSessionLoading />}>
      <TheaterSimulationContent />
    </Suspense>
  );
}

function TheaterSimulationContent() {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = normalizeParam(params.sessionId) ?? readTheaterSessionIdFromPath(pathname);
  const scrollRef = useRef<HTMLDivElement>(null);
  const session = useTheaterStore((state) => state.sessions.find((item) => item.id === sessionId));
  const storedTurns = useTheaterStore((state) => (sessionId ? state.turnsBySession[sessionId] ?? EMPTY_TURNS : EMPTY_TURNS));
  const score = useTheaterStore((state) => (sessionId ? state.scoresBySession[sessionId] : undefined));
  const addTurn = useTheaterStore((state) => state.addTurn);
  const updateTension = useTheaterStore((state) => state.updateTension);
  const completeSession = useTheaterStore((state) => state.completeSession);
  const spinSessions = useSpinStore((state) => state.sessions);
  const [liveTurns, setLiveTurns] = useState<TheaterTurn[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingScore, setIsLoadingScore] = useState(false);
  const [routeBSession, setRouteBSession] = useState<RouteBSessionSnapshot | null>(null);
  const [routeBStatus, setRouteBStatus] = useState<"idle" | "loading" | "not_found" | "error">("idle");
  const [routeBError, setRouteBError] = useState<string | null>(null);
  const isQuickstart = searchParams.get("demo") === "quickstart";
  const turns = liveTurns.length ? liveTurns : storedTurns;
  const shouldFetchRouteB = Boolean(sessionId && !isQuickstart && !session);
  const activeRouteBSession = routeBSession?.session.id === sessionId ? routeBSession : null;
  const activeRouteBStatus = shouldFetchRouteB ? routeBStatus : "idle";

  useEffect(() => {
    if (isQuickstart && !session) {
      router.replace(`/theater?clientId=${demoQuickstart.clientId}&autoCreate=true&demo=quickstart`);
    }
  }, [isQuickstart, router, session]);

  useEffect(() => {
    if (!shouldFetchRouteB || !sessionId) return;

    let active = true;

    void (async () => {
      await Promise.resolve();
      if (!active) return;
      setRouteBStatus("loading");
      setRouteBError(null);

      try {
        const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(sessionId)}`, {
          cache: "no-store",
        });

        if (!active) return;

        if (response.status === 404) {
          setRouteBStatus("not_found");
          setRouteBSession(null);
          return;
        }

        const payload = (await response.json().catch(() => null)) as RouteBSessionSnapshot | { error?: string; message?: string } | null;

        if (!response.ok || !payload || !("session" in payload)) {
          setRouteBStatus("error");
          setRouteBError(payload && "message" in payload && payload.message ? payload.message : "劇場舞台讀取失敗。");
          setRouteBSession(null);
          return;
        }

        setRouteBSession(payload);
        setRouteBStatus("idle");
      } catch (caught) {
        if (!active) return;
        setRouteBStatus("error");
        setRouteBError(caught instanceof Error ? caught.message : "劇場舞台讀取失敗。");
        setRouteBSession(null);
      }
    })();

    return () => {
      active = false;
    };
  }, [sessionId, shouldFetchRouteB]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [turns, isTyping]);

  const spinSession = useMemo(() => {
    if (!session) return undefined;
    return spinSessions.find((item) => item.id === session.spinSessionId);
  }, [session, spinSessions]);

  if (activeRouteBSession) {
    return <RouteBSessionStage snapshot={activeRouteBSession} onSnapshotUpdate={setRouteBSession} />;
  }

  if (!session || !sessionId) {
    if (activeRouteBStatus === "loading") {
      return <TheaterSessionLoading />;
    }
    if (activeRouteBStatus === "error") {
      return <TheaterSessionReadError message={routeBError ?? "劇場舞台讀取失敗。"} />;
    }
    return <TheaterSessionMissing isQuickstart={isQuickstart} />;
  }

  const personaInfo = theaterService.getPersonaDetails(session.personaType);
  const isCompleted = session.status === "COMPLETED";

  if (isQuickstart) {
    return <QuickstartTheaterView score={score} session={session} turns={turns} />;
  }

  const appendLiveTurn = (turn: TheaterTurn) => {
    setLiveTurns((current) => [...(current.length ? current : storedTurns), turn]);
  };

  const replaceLastLiveTurn = (content: string) => {
    setLiveTurns((current) => {
      const base = current.length ? current : storedTurns;
      const last = base[base.length - 1];
      if (!last) return base;
      return [...base.slice(0, -1), { ...last, content }];
    });
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping || isCompleted) return;

    const tensionDelta = theaterService.calculateTensionDelta(trimmed);
    const newTension = Math.max(0, Math.min(100, session.tension + tensionDelta));
    updateTension(sessionId, newTension);

    const userTurn: TheaterTurn = {
      id: `${Date.now()}`,
      sessionId,
      role: "agent",
      content: trimmed,
      tensionDelta,
      createdAt: new Date().toISOString(),
    };

    setInput("");
    appendLiveTurn(userTurn);
    addTurn(sessionId, userTurn);
    setIsTyping(true);

    try {
      const clientContext = clientService.getClientById(session.clientId);
      const response = await fetch("/api/ai/theater", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          clientId: session.clientId,
          personaType: session.personaType,
          difficulty: session.difficulty,
          tension: newTension,
          clientContext,
          spinOutputs: spinSession?.outputs || {},
          history: [...turns, userTurn].slice(-6),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
        throw new Error(payload?.message ?? payload?.error ?? "Theater response failed");
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const assistantTurn: TheaterTurn = {
        id: `${Date.now() + 1}`,
        sessionId,
        role: "client",
        content: "",
        createdAt: new Date().toISOString(),
      };
      appendLiveTurn(assistantTurn);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        fullText += decoder.decode(value);
        replaceLastLiveTurn(fullText);
      }

      addTurn(sessionId, { ...assistantTurn, content: fullText });
    } catch (error) {
      console.error("Theater response failed", error);
      toast.error("模擬故障，請檢查 AI key 或網路");
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSend();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.key === "Process") {
      return;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleCompletionFeedbackAnchorClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();

    const target = document.getElementById("legacy-theater-feedback");
    if (!target) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "start", behavior: prefersReducedMotion ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
    window.history.replaceState(null, "", "#legacy-theater-feedback");
  };

  const handleEndSimulation = async () => {
    setIsLoadingScore(true);
    try {
      const response = await fetch("/api/ai/theater/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          clientId: session.clientId,
          history: turns,
          clientContext: clientService.getClientById(session.clientId),
          personaType: session.personaType,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
        throw new Error(payload?.message ?? payload?.error ?? "score failed");
      }

      const finalScore = (await response.json()) as TheaterScore;
      completeSession(sessionId, finalScore);
      toast.success("演練結束，評分報告已生成");
    } catch (error) {
      console.error("Theater score failed", error);
      toast.error(error instanceof Error ? error.message : "評分系統暫時無法連線");
    } finally {
      setIsLoadingScore(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-88px)] max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
      <header
        className="grid gap-4 border-b border-hairline pb-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
        data-theater-legacy-header="true"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/theater"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline text-muted-foreground transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="回 AI 劇場演練"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              AI 劇場演練
            </p>
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight text-ink">{session.clientName}</h1>
              <LegacyHeaderMetaPopover isCompleted={isCompleted} personaInfo={personaInfo} session={session} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end" data-theater-legacy-header-actions="true">
          <TensionPill value={session.tension} />
          {!isCompleted ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                    onClick={handleEndSimulation}
                    disabled={isLoadingScore || isTyping || turns.length === 0}
                    aria-label="結束並評分"
                    data-theater-legacy-score-action="true"
                  />
                }
              >
                {isLoadingScore ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
              </TooltipTrigger>
              <TooltipContent>結束並評分</TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main
          className="flex min-h-0 flex-col border-y border-hairline bg-background"
          data-theater-legacy-chat-surface="true"
          data-theater-legacy-chat-surface-card-free="true"
        >
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {turns.length === 0 ? (
              <div
                className="mx-auto flex max-w-3xl flex-col gap-4"
                data-theater-legacy-transcript-list="true"
                data-theater-legacy-transcript-list-surface="empty"
              >
                <EmptyConversation personaLabel={personaInfo.label} />
              </div>
            ) : (
              <ol
                className="mx-auto flex max-w-3xl flex-col divide-y divide-hairline border-y border-hairline"
                data-theater-legacy-transcript-list="true"
                data-theater-legacy-transcript-list-surface="row-list"
              >
                {turns.map((turn) => (
                  <ConversationTurn key={turn.id} turn={turn} />
                ))}
                {isTyping ? <TypingTurn /> : null}
              </ol>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-y border-hairline bg-background px-4 py-2 sm:px-6"
            data-theater-legacy-composer-form="true"
            data-theater-legacy-composer-form-card-free="true"
            data-theater-legacy-composer-form-surface="command-shell"
          >
            {!isCompleted ? (
              <div
                className="mx-auto flex max-w-3xl items-end gap-3 py-1"
                data-theater-legacy-composer-dock="true"
                data-theater-legacy-composer-dock-card-free="true"
                data-theater-legacy-composer-dock-surface="command-row"
              >
                <div className="min-w-0 flex-1">
                  <span id="legacy-theater-composer-help" className="sr-only">
                    Enter 送出，Shift+Enter 換行。
                  </span>
                  <textarea
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="輸入你的回應"
                    rows={1}
                    className="field-sizing-content min-h-12 max-h-28 w-full resize-none rounded-none border-x-0 border-b border-t-0 border-hairline bg-transparent px-0 py-2 text-base leading-6 text-foreground shadow-none outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-transparent disabled:opacity-60 md:text-sm"
                    disabled={isTyping}
                    aria-describedby="legacy-theater-composer-help"
                    aria-label="輸入演練回應"
                    data-theater-legacy-composer-input="true"
                    data-theater-legacy-composer-input-surface="writing-line"
                  />
                </div>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="submit"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                        disabled={!input.trim() || isTyping}
                        aria-label="送出演練回應"
                        data-theater-legacy-composer-send="true"
                      />
                    }
                  >
                    <Send className="h-4 w-4" />
                  </TooltipTrigger>
                  <TooltipContent>送出</TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <div
                className="mx-auto flex max-w-3xl items-center justify-between gap-3 py-2 text-sm leading-6 text-muted-foreground"
                data-theater-legacy-completion-strip="true"
                data-theater-legacy-completion-strip-card-free="true"
                data-theater-legacy-completion-strip-surface="completion-cue"
                data-theater-legacy-completion-strip-mode="feedback-anchor"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground">
                    <Trophy className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">演練完成</span>
                    <span className="block truncate text-xs text-muted-foreground sm:text-sm">評分摘要已在回饋區更新</span>
                  </span>
                </span>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <a
                        href="#legacy-theater-feedback"
                        onClick={handleCompletionFeedbackAnchorClick}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-full border border-hairline text-xs font-semibold text-ink transition hover:border-ring hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto sm:px-3"
                        aria-label="查看評分摘要"
                        data-theater-legacy-completion-feedback-anchor="true"
                      />
                    }
                  >
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">查看評分</span>
                  </TooltipTrigger>
                  <TooltipContent>查看評分摘要</TooltipContent>
                </Tooltip>
              </div>
            )}
          </form>
        </main>

        <aside className="min-h-0 overflow-y-auto">
          <LegacySessionSideRail
            isCompleted={isCompleted}
            personaInfo={personaInfo}
            score={score}
            session={session}
            spinSummary={spinSession?.summary?.keyProblems?.[0]}
          />
        </aside>
      </div>
    </div>
  );
}

const ROUTE_B_ROLE_LABEL: Record<string, string> = {
  FOCUS_CLIENT: "焦點客戶",
  DECISION_MAKER: "決策者",
  INFLUENCER: "影響者",
  DEPENDENT: "家屬／依賴者",
  NARRATOR: "旁白",
};

const ROUTE_B_SCOPE_LABEL: Record<string, string> = {
  GROUP: "群聊",
  PRIVATE: "私聊",
  DIRECTOR_ONLY: "導演",
  NARRATOR: "旁白",
};

const ROUTE_B_COMMENT_PREFIX = "【情境注記】";
const ROUTE_B_SEVERE_RED_LINE_WARNING_PREVIEW = buildRouteBSevereRedLineWarningPreview();
const ROUTE_B_SEVERE_RED_LINE_ACTION_WORKFLOW = buildRouteBSevereRedLineActionWorkflow(
  ROUTE_B_SEVERE_RED_LINE_WARNING_PREVIEW,
);

function RouteBSessionStage({
  onSnapshotUpdate,
  snapshot,
}: {
  onSnapshotUpdate: (snapshot: RouteBSessionSnapshot) => void;
  snapshot: RouteBSessionSnapshot;
}) {
  const focusCharacter = snapshot.characters.find((character) => character.isFocus) ?? snapshot.characters[0];
  const [stageMode, setStageMode] = useState<RouteBStageMode>("CONVERSE");
  const [activeStageView, setActiveStageView] = useState<RouteBStageView>("CHAT");
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [privateFocusCharacterId, setPrivateFocusCharacterId] = useState<string | null>(null);
  const [stageLane, setStageLane] = useState<"GROUP" | "PRIVATE">("GROUP");
  const [composerVisibilityScope, setComposerVisibilityScope] = useState<"GROUP" | "PRIVATE">("GROUP");
  const [composerAddresseeRouteBCharacterId, setComposerAddresseeRouteBCharacterId] = useState("");
  const [composerStatePatchTargetRouteBCharacterId, setComposerStatePatchTargetRouteBCharacterId] = useState("");
  const [nextTurnDraft, setNextTurnDraft] = useState<TheaterRouteBNextTurnDraft | null>(null);
  const [nextTurnStatus, setNextTurnStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [nextTurnError, setNextTurnError] = useState<string | null>(null);
  const [pendingAppendCandidate, setPendingAppendCandidate] = useState<TheaterRouteBNextTurnAppendCandidate | null>(null);
  const [pendingAppendUsageLogId, setPendingAppendUsageLogId] = useState<string | null>(null);
  const [providerCandidateStatus, setProviderCandidateStatus] = useState<RouteBProviderCandidateStatus>("idle");
  const [providerCandidateError, setProviderCandidateError] = useState<string | null>(null);
  const [isConfirmingNextTurnAppend, setIsConfirmingNextTurnAppend] = useState(false);
  const [feedbackReview, setFeedbackReview] = useState<TheaterRouteBFeedbackReview | null>(null);
  const [feedbackReviewStatus, setFeedbackReviewStatus] = useState<RouteBFeedbackReviewStatus>("idle");
  const [feedbackReviewError, setFeedbackReviewError] = useState<string | null>(null);
  const [complianceReviewIntake, setComplianceReviewIntake] = useState<RouteBComplianceReviewIntake | null>(null);
  const [complianceReviewIntakeStatus, setComplianceReviewIntakeStatus] = useState<RouteBComplianceReviewIntakeStatus>("idle");
  const [complianceReviewIntakeError, setComplianceReviewIntakeError] = useState<string | null>(null);
  const severeRedLineWarningPreview = ROUTE_B_SEVERE_RED_LINE_WARNING_PREVIEW;
  const severeRedLineActionWorkflow = ROUTE_B_SEVERE_RED_LINE_ACTION_WORKFLOW;
  const [redLineActionStates, setRedLineActionStates] = useState<Record<string, RouteBRedLineActionState>>(() =>
    Object.fromEntries(severeRedLineActionWorkflow.cards.map((card) => [card.ruleId, card.defaultState])),
  );
  const [redLineActionPersistence, setRedLineActionPersistence] = useState<RouteBRedLineActionPersistenceState | null>(null);
  const [redLineActionPersistenceStatus, setRedLineActionPersistenceStatus] = useState<RouteBRedLineActionPersistenceStatus>("idle");
  const [redLineActionPersistenceError, setRedLineActionPersistenceError] = useState<string | null>(null);
  const relationships = routeBRecords(snapshot.scene.relationships);
  const narratorQuestions = routeBRecords(snapshot.scene.narratorQuestions);
  const visibilityRules = routeBRecords(snapshot.scene.visibilityRules);
  const meetingSignalGrounding = snapshot.scene.sourceGrounding?.meetingRelationshipSignals ?? null;
  const relationshipEdgeShadowGrounding = snapshot.scene.sourceGrounding?.relationshipEdgeShadow ?? null;
  const familyProfileGrounding = snapshot.scene.sourceGrounding?.familyProfiles ?? null;
  const directorTurns = snapshot.turns.filter((turn) => turn.visibilityScope === "DIRECTOR_ONLY");
  const groupTurns = snapshot.turns.filter((turn) => turn.visibilityScope === "GROUP" || !turn.visibilityScope);
  const latestTurn = latestRouteBTurn(snapshot.turns);
  const provider = snapshot.session.provider;
  const handlePrivateFocus = (routeBCharacterId: string) => {
    setPrivateFocusCharacterId(routeBCharacterId);
    setActiveStageView("CHAT");
    setStageLane("PRIVATE");
    setComposerVisibilityScope("PRIVATE");
    setComposerAddresseeRouteBCharacterId(routeBCharacterId);
    setComposerStatePatchTargetRouteBCharacterId(routeBCharacterId);
  };

  const fetchNextTurnDraft = async () => {
    setNextTurnStatus("loading");
    setNextTurnError(null);
    setPendingAppendCandidate(null);
    setPendingAppendUsageLogId(null);
    setProviderCandidateStatus("idle");
    setProviderCandidateError(null);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/next-turn`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as TheaterRouteBNextTurnDraft | { error?: string; message?: string } | null;

      if (!response.ok || !payload || !("agentId" in payload)) {
        const message = payload && "message" in payload && payload.message ? payload.message : "下一回合預覽失敗。";
        throw new Error(message);
      }

      setNextTurnDraft(payload);
      setNextTurnStatus("ready");
    } catch (error) {
      setNextTurnDraft(null);
      setNextTurnStatus("error");
      setNextTurnError(error instanceof Error ? error.message : "下一回合預覽失敗。");
    }
  };

  const generateNextTurnProviderCandidate = async () => {
    if (providerCandidateStatus === "generating") return;

    setProviderCandidateStatus("generating");
    setProviderCandidateError(null);
    setPendingAppendCandidate(null);
    setPendingAppendUsageLogId(null);

    try {
      const response = await fetch(
        `/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/next-turn/provider-candidate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      const payload = (await response.json().catch(() => null)) as
        | {
            candidate?: TheaterRouteBNextTurnAppendCandidate;
            usageLogId?: string;
            result?: TheaterRouteBNextTurnProviderRunResult;
            error?: string;
          }
        | null;

      if (!response.ok || !payload || !payload.candidate || !payload.usageLogId || payload.result?.status !== "SUCCESS") {
        throw new Error(payload?.error ?? "角色候選產生失敗。");
      }

      if (!isSafeRouteBProviderCandidate(payload.candidate)) {
        throw new Error("角色候選缺少必要安全證明。");
      }

      setPendingAppendCandidate(payload.candidate);
      setPendingAppendUsageLogId(payload.usageLogId);
      setProviderCandidateStatus("ready");
      toast.success("已產生候選角色回覆，請確認後寫入舞台");
    } catch (error) {
      setProviderCandidateStatus("error");
      setProviderCandidateError(error instanceof Error ? error.message : "角色候選產生失敗。");
      toast.error(error instanceof Error ? error.message : "角色候選產生失敗。");
    }
  };

  const fetchFeedbackReview = async () => {
    setFeedbackReviewStatus("loading");
    setFeedbackReviewError(null);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/feedback-review`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | TheaterRouteBFeedbackReview
        | RouteBFeedbackReviewEmptyPayload
        | { error?: string; message?: string }
        | null;

      if (!response.ok || !payload) {
        const message = payload && "message" in payload && payload.message ? payload.message : "五視角回顧讀取失敗。";
        throw new Error(message);
      }

      if ("status" in payload && payload.status === "EMPTY") {
        setFeedbackReview(null);
        setFeedbackReviewStatus("empty");
        return;
      }

      if (!("actionId" in payload) || payload.actionId !== "route-b-feedback-persistence") {
        throw new Error("五視角回顧資料格式不正確。");
      }

      setFeedbackReview(payload);
      setFeedbackReviewStatus("ready");
    } catch (error) {
      setFeedbackReview(null);
      setFeedbackReviewStatus("error");
      setFeedbackReviewError(error instanceof Error ? error.message : "五視角回顧讀取失敗。");
    }
  };

  const generateFeedbackReview = async () => {
    setFeedbackReviewStatus("generating");
    setFeedbackReviewError(null);
    setComplianceReviewIntake(null);
    setComplianceReviewIntakeStatus("idle");
    setComplianceReviewIntakeError(null);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/feedback-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => null)) as TheaterRouteBFeedbackReview | { error?: string; message?: string } | null;

      if (!response.ok || !payload || !("actionId" in payload) || payload.actionId !== "route-b-feedback-persistence") {
        const message = payload && "message" in payload && payload.message ? payload.message : "五視角回顧生成失敗。";
        throw new Error(message);
      }

      setFeedbackReview(payload);
      setFeedbackReviewStatus("ready");
      toast.success("已保存五視角回顧");
    } catch (error) {
      setFeedbackReview(null);
      setFeedbackReviewStatus("error");
      setFeedbackReviewError(error instanceof Error ? error.message : "五視角回顧生成失敗。");
    }
  };

  const fetchComplianceReviewIntake = async () => {
    setComplianceReviewIntakeStatus("loading");
    setComplianceReviewIntakeError(null);

    try {
      const response = await fetch(
        `/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/compliance-review-intake`,
        {
          cache: "no-store",
        },
      );
      const payload = (await response.json().catch(() => null)) as
        | RouteBComplianceReviewIntake
        | RouteBComplianceReviewIntakeEmptyPayload
        | { error?: string; message?: string }
        | null;

      if (!response.ok || !payload) {
        const message = payload && "message" in payload && payload.message
          ? payload.message
          : "紅線待審閱候選讀取失敗。";
        throw new Error(message);
      }

      if ("status" in payload && payload.status === "EMPTY") {
        setComplianceReviewIntake(null);
        setComplianceReviewIntakeStatus("empty");
        return;
      }

      if (!isRouteBComplianceReviewIntakePayload(payload)) {
        throw new Error("紅線待審閱候選資料格式不正確。");
      }

      setComplianceReviewIntake(payload);
      setComplianceReviewIntakeStatus("ready");
    } catch (error) {
      setComplianceReviewIntake(null);
      setComplianceReviewIntakeStatus("error");
      setComplianceReviewIntakeError(error instanceof Error ? error.message : "紅線待審閱候選讀取失敗。");
    }
  };

  const fetchRedLineActionPersistence = async () => {
    setRedLineActionPersistenceStatus("loading");
    setRedLineActionPersistenceError(null);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/red-line-actions`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | RouteBRedLineActionPersistenceState
        | { error?: string; message?: string }
        | null;

      if (!response.ok || !isRouteBRedLineActionPersistencePayload(payload)) {
        const message = payload && "message" in payload && payload.message
          ? payload.message
          : "紅線處置狀態讀取失敗。";
        throw new Error(message);
      }

      setRedLineActionStates(Object.fromEntries(payload.records.map((record) => [record.ruleId, record.state])));
      setRedLineActionPersistence(payload);
      setRedLineActionPersistenceStatus("ready");
    } catch (error) {
      setRedLineActionPersistence(null);
      setRedLineActionPersistenceStatus("error");
      setRedLineActionPersistenceError(error instanceof Error ? error.message : "紅線處置狀態讀取失敗。");
    }
  };

  const saveRedLineActionPersistence = async () => {
    setRedLineActionPersistenceStatus("saving");
    setRedLineActionPersistenceError(null);

    try {
      const records = buildRouteBRedLineActionRecordsFromStateMap(redLineActionStates, severeRedLineActionWorkflow);
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/red-line-actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records }),
      });
      const payload = (await response.json().catch(() => null)) as
        | RouteBRedLineActionPersistenceState
        | { error?: string; message?: string }
        | null;

      if (!response.ok || !isRouteBRedLineActionPersistencePayload(payload)) {
        const message = payload && "message" in payload && payload.message
          ? payload.message
          : "紅線處置狀態保存失敗。";
        throw new Error(message);
      }

      setRedLineActionStates(Object.fromEntries(payload.records.map((record) => [record.ruleId, record.state])));
      setRedLineActionPersistence(payload);
      setRedLineActionPersistenceStatus("ready");
      toast.success("已保存紅線處置狀態");
    } catch (error) {
      setRedLineActionPersistence(null);
      setRedLineActionPersistenceStatus("error");
      setRedLineActionPersistenceError(error instanceof Error ? error.message : "紅線處置狀態保存失敗。");
    }
  };

  const handleConfirmNextTurnAppend = async (
    candidate: TheaterRouteBNextTurnAppendCandidate,
    usageLogId: string,
  ) => {
    if (isConfirmingNextTurnAppend) return;

    setIsConfirmingNextTurnAppend(true);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/append-candidate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usageLogId,
          confirmedByAdvisor: true,
          confirmationReason: "Advisor confirmed Route B next-turn provider candidate from the stage UI.",
          candidate,
        }),
      });
      const payload = (await response.json().catch(() => null)) as RouteBSessionSnapshot | { error?: string; message?: string } | null;

      if (!response.ok || !payload || !("session" in payload)) {
        const message = payload && "message" in payload && payload.message ? payload.message : "角色回合寫入失敗。";
        throw new Error(message);
      }

      onSnapshotUpdate(payload);
      setNextTurnDraft(null);
      setPendingAppendCandidate(null);
      setPendingAppendUsageLogId(null);
      setProviderCandidateStatus("idle");
      toast.success("已確認並寫入角色回合");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "角色回合寫入失敗。");
    } finally {
      setIsConfirmingNextTurnAppend(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-88px)] w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
      <header
        className="border-b border-hairline pb-3 sm:pb-4"
        data-route-b-stage-header="true"
        data-route-b-stage-header-card-free="true"
        data-route-b-stage-header-density="compact-mobile"
      >
        <div className="flex min-w-0 items-start gap-2.5 sm:items-center sm:gap-3">
          <Link
            href="/theater"
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline text-muted-foreground transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:mt-0 sm:h-10 sm:w-10"
            aria-label="回 AI 劇場演練"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:block">
              多角色劇場舞台
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1
                aria-label={focusCharacter ? `${focusCharacter.displayName} 的多角色劇場` : "多角色劇場舞台"}
                className="truncate text-lg font-semibold tracking-tight text-ink sm:text-xl"
              >
                <span className="sm:hidden">
                  {focusCharacter ? `${focusCharacter.displayName} 劇場` : "劇場舞台"}
                </span>
                <span className="hidden sm:inline">
                  {focusCharacter ? `${focusCharacter.displayName} 的多角色劇場` : "多角色劇場舞台"}
                </span>
              </h1>
            </div>
            <div
              className="mt-1 flex w-fit max-w-full items-center gap-1.5 border-y border-hairline bg-background py-1 pr-0 text-[11px] text-muted-foreground sm:mt-2 sm:gap-2 sm:py-1.5 sm:pr-1 sm:text-xs"
              data-route-b-stage-header-rail="true"
              data-route-b-stage-header-rail-density="compact-mobile"
            >
              <span className="shrink-0 font-semibold text-ink" data-route-b-stage-header-mode="route-b">舞台模式</span>
              <span
                className="min-w-0 truncate"
                data-route-b-stage-header-provider="guarded-disabled"
                data-route-b-stage-header-provider-copy="advisor"
              >
                AI 回覆保護中
              </span>
              <span className="shrink-0 tabular-nums">{snapshot.characters.length} 角色</span>
              <Popover>
                <PopoverTrigger
                  type="button"
                  aria-label="舞台摘要"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
                  data-route-b-stage-header-summary-trigger="true"
                >
                  <Info className="h-4 w-4" />
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                  data-route-b-stage-header-summary-popover="true"
                  data-route-b-stage-header-summary-popover-card-free="true"
                >
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Stage Summary</p>
                      <h2
                        className="mt-1 text-sm font-semibold text-ink"
                        data-route-b-stage-header-summary-title-copy="advisor"
                      >
                        AI 回覆保護中
                      </h2>
                    </div>
                    <div
                      data-route-b-stage-header-summary-metrics="inline-rail"
                      data-route-b-stage-header-summary-metrics-card-free="true"
                    >
                      <RouteBInlineMetricRail
                        ariaLabel="舞台摘要指標"
                        metrics={[
                          { label: "角色", value: snapshot.characters.length },
                          { label: "關係", value: relationships.length },
                          { label: "狀態", value: snapshot.scene.statePatchCount },
                          { label: "會議", value: meetingSignalGrounding?.cardCount ?? 0 },
                          { label: "人物欄位", value: familyProfileGrounding?.fieldCount ?? 0 },
                          { label: "線索", value: relationshipEdgeShadowGrounding?.candidateEdgeCount ?? 0 },
                        ]}
                      />
                    </div>
                    <p className="border-y border-hairline py-2 text-[11px] leading-5 text-muted-foreground">
                      不呼叫外部 AI、不寫 CRM 既成事實；舞台資訊只來自交接包與已保存舞台狀態。
                    </p>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

      </header>

      <main
        className="flex min-h-[calc(100vh-190px)] flex-1 flex-col overflow-hidden border-y border-hairline bg-background sm:min-h-[calc(100vh-220px)]"
        data-route-b-stage-workspace="single-surface"
        data-route-b-stage-workspace-card-free="true"
        data-route-b-stage-workspace-surface="stage-band"
        data-route-b-stage-experience="single-tabs"
        data-route-b-stage-experience-active={activeStageView.toLowerCase()}
      >
        <div
          className="flex items-center justify-between gap-2 border-b border-hairline px-3 py-2 sm:flex-wrap sm:gap-3 sm:px-4 sm:py-3"
          data-route-b-stage-experience-header="true"
          data-route-b-stage-experience-header-card-free="true"
          data-route-b-stage-experience-header-density="mobile-command-rail"
          data-route-b-stage-command-rail="true"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <div
              className="inline-flex shrink-0 items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
              role="tablist"
              aria-label="劇場工作區"
              data-route-b-stage-view-tabs="true"
              data-route-b-stage-view-tabs-card-free="true"
              data-route-b-stage-view-tabs-surface="icon-rail"
            >
              <RouteBStageViewButton
                active={activeStageView === "CHAT"}
                icon={<MessageSquare className="h-4 w-4" />}
                label="聊天舞台"
                onClick={() => setActiveStageView("CHAT")}
                tabId="chat"
              />
              <RouteBStageViewButton
                active={activeStageView === "MAP"}
                icon={<Users className="h-4 w-4" />}
                label="關係圖"
                onClick={() => setActiveStageView("MAP")}
                tabId="map"
              />
            </div>
            <div className="sr-only min-w-0 sm:not-sr-only">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {activeStageView === "MAP" ? "Relationship Stage Map" : "Theater Chat"}
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">
                {activeStageView === "MAP" ? "客戶關係舞台" : "劇場聊天室"}
              </h2>
            </div>
          </div>
          <div
            className="flex shrink-0 items-center gap-1 sm:gap-1.5"
            aria-label="舞台工具列"
            data-route-b-stage-command-actions="true"
          >
            <RouteBCharacterPopover snapshot={snapshot} />
            <RouteBRelationshipEvidencePopover relationships={relationships} />
            <RouteBProviderProofPopover provider={provider} snapshot={snapshot} />
            <RouteBIconButton
              icon={<SlidersHorizontal className="h-4 w-4" />}
              label="進階"
              onClick={() => setIsAdvancedOpen(true)}
            />
          </div>
        </div>

        {activeStageView === "MAP" ? (
          <section
            className="min-h-0 flex-1 overflow-y-auto"
            data-route-b-stage-experience-panel="map"
            data-route-b-stage-map-panel="true"
          >
            <RouteBRelationshipStageMap
              snapshot={snapshot}
              privateFocusCharacterId={privateFocusCharacterId}
              onPrivateFocus={handlePrivateFocus}
            />
          </section>
        ) : (
          <section
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
            data-route-b-stage-experience-panel="chat"
            data-route-b-stage-chat-panel="true"
          >
            <div
              className="flex min-h-0 flex-1 flex-col"
              data-route-b-stage-lane-browser="true"
              data-route-b-stage-lane={stageLane.toLowerCase()}
            >
              <RouteBGameChatHud
                latestTurn={latestTurn}
                onStageLaneChange={setStageLane}
                privateFocusCharacterId={privateFocusCharacterId}
                snapshot={snapshot}
                stageLane={stageLane}
                stageMode={stageMode}
              />

              {stageLane === "GROUP" ? (
                <div className="min-h-0 flex-1 overflow-y-auto p-4" data-route-b-stage-lane-panel="group">
                  {groupTurns.length ? (
                    <div className="divide-y divide-hairline" data-route-b-turn-row-list="group">
                      {groupTurns.map((turn) => <RouteBTurnBubble key={turn.id} snapshot={snapshot} turn={turn} />)}
                    </div>
                  ) : (
                    <RouteBEmptyLane title="群聊尚未開場" body="已建立舞台與角色，完成回覆證明後才會允許角色回覆。" />
                  )}
                </div>
              ) : (
                <div
                  className="min-h-0 flex-1 overflow-y-auto"
                  data-route-b-stage-lane-panel="private"
                  data-route-b-private-character-row-list="true"
                >
                  {snapshot.characters.map((character) => {
                    const privateTurns = snapshot.turns.filter(
                      (turn) =>
                        turn.visibilityScope === "PRIVATE" &&
                        turn.addresseeRouteBCharacterId === character.routeBCharacterId,
                    );

                    return (
                      <div
                        key={character.id}
                        className="border-b border-hairline last:border-b-0"
                        data-route-b-private-character-row="true"
                      >
                        <div className="flex items-center gap-2 px-4 py-2.5">
                          <button
                            type="button"
                            aria-label={`與 ${character.displayName} 私聊`}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                            data-route-b-private-character-action="true"
                            onClick={() => handlePrivateFocus(character.routeBCharacterId)}
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                              <UserRound className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1" data-route-b-private-character-meta="true">
                              <span className="block truncate text-sm font-semibold text-ink">
                                {character.displayName}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                私聊・{ROUTE_B_ROLE_LABEL[character.role] ?? character.role}
                              </span>
                            </span>
                          </button>
                          <Popover>
                            <PopoverTrigger
                              type="button"
                              aria-label={`${character.displayName} 角色提示`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              data-route-b-private-character-popover="true"
                            >
                              <Info className="h-3.5 w-3.5" />
                            </PopoverTrigger>
                            <PopoverContent
                              align="end"
                              className="w-72 max-w-[calc(100vw-2rem)] p-3 text-xs leading-5"
                              data-route-b-private-character-popover-content="true"
                            >
                              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                私聊提示
                              </p>
                              <p className="mt-1 font-semibold text-ink">
                                {ROUTE_B_ROLE_LABEL[character.role] ?? character.role}
                              </p>
                              <p className="mt-2 text-muted-foreground">
                                {firstRouteBText(character.personaHints) ??
                                  firstRouteBText(character.unknowns) ??
                                  "尚無專屬私聊提示；可先以角色身分與已知關係脈絡開場。"}
                              </p>
                              <p className="mt-2 text-muted-foreground">
                                此提示只供私聊開場參考，不寫入 CRM 確認事實。
                              </p>
                            </PopoverContent>
                          </Popover>
                        </div>
                        {privateTurns.length ? (
                          <div className="divide-y divide-hairline px-4 pb-3" data-route-b-turn-row-list="private">
                            {privateTurns.map((turn) => (
                              <RouteBTurnBubble key={turn.id} snapshot={snapshot} turn={turn} />
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className="grid gap-1 border-t border-hairline bg-background px-3 py-2"
              data-route-b-composer-dock="true"
              data-route-b-composer-dock-card-free="true"
              data-route-b-composer-flow="single-surface"
              data-route-b-composer-flow-surface="input-command-rail"
            >
              {stageMode === "CONVERSE" ? (
                <RouteBAdvisorComposer
                  snapshot={snapshot}
                  onSnapshotUpdate={onSnapshotUpdate}
                  onAdvisorTurnCommitted={fetchNextTurnDraft}
                  visibilityScope={composerVisibilityScope}
                  onVisibilityScopeChange={setComposerVisibilityScope}
                  addresseeRouteBCharacterId={composerAddresseeRouteBCharacterId}
                  onAddresseeRouteBCharacterIdChange={setComposerAddresseeRouteBCharacterId}
                  statePatchTargetRouteBCharacterId={composerStatePatchTargetRouteBCharacterId}
                  onStatePatchTargetRouteBCharacterIdChange={setComposerStatePatchTargetRouteBCharacterId}
                />
              ) : stageMode === "COMMENT" ? (
                <RouteBCommentComposer
                  snapshot={snapshot}
                  onSnapshotUpdate={onSnapshotUpdate}
                  visibilityScope={composerVisibilityScope}
                  onVisibilityScopeChange={setComposerVisibilityScope}
                  addresseeRouteBCharacterId={composerAddresseeRouteBCharacterId}
                  onAddresseeRouteBCharacterIdChange={setComposerAddresseeRouteBCharacterId}
                  statePatchTargetRouteBCharacterId={composerStatePatchTargetRouteBCharacterId}
                  onStatePatchTargetRouteBCharacterIdChange={setComposerStatePatchTargetRouteBCharacterId}
                />
              ) : (
                <RouteBObserveModeStrip provider={provider} />
              )}
              <div
                className="mx-auto mt-1 flex max-w-3xl flex-wrap items-center justify-between gap-2"
                data-route-b-mode-dock="true"
                data-route-b-mode-dock-card-free="true"
                data-route-b-mode-dock-surface="command-rail"
                data-route-b-composer-mode={stageMode.toLowerCase()}
              >
                <div
                  className="inline-flex border-y border-hairline bg-background px-1 py-0.5"
                  role="group"
                  aria-label="劇場模式"
                  data-route-b-mode-tabs="true"
                  data-route-b-mode-tabs-card-free="true"
                  data-route-b-mode-tabs-surface="icon-rail"
                >
                  <RouteBModeIconButton
                    active={stageMode === "CONVERSE"}
                    icon={<MessageSquare className="h-4 w-4" />}
                    label="對話模式"
                    onClick={() => setStageMode("CONVERSE")}
                    tabId="converse"
                  />
                  <RouteBModeIconButton
                    active={stageMode === "OBSERVE"}
                    icon={<Eye className="h-4 w-4" />}
                    label="觀察模式"
                    onClick={() => setStageMode("OBSERVE")}
                    tabId="observe"
                  />
                  <RouteBModeIconButton
                    active={stageMode === "COMMENT"}
                    icon={<StickyNote className="h-4 w-4" />}
                    label="情境注記"
                    onClick={() => setStageMode("COMMENT")}
                    tabId="comment"
                  />
                </div>
                <div
                  className="flex items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
                  data-route-b-composer-actions="true"
                  data-route-b-composer-actions-card-free="true"
                  data-route-b-composer-actions-surface="icon-rail"
                >
                  {stageMode === "COMMENT" ? (
                    <RouteBCommentModeBoundaryPopover />
                  ) : stageMode === "OBSERVE" ? (
                    <div className="flex items-center gap-2" data-route-b-observe-actions="preview-locked">
                      <RouteBNextTurnPopover
                        appendCandidate={pendingAppendCandidate}
                        appendUsageLogId={pendingAppendUsageLogId}
                        draft={nextTurnDraft}
                        error={nextTurnError}
                        isAppending={isConfirmingNextTurnAppend}
                        onConfirmAppend={handleConfirmNextTurnAppend}
                        onGenerateProviderCandidate={generateNextTurnProviderCandidate}
                        onRefresh={fetchNextTurnDraft}
                        providerCandidateError={providerCandidateError}
                        providerCandidateStatus={providerCandidateStatus}
                        snapshot={snapshot}
                        status={nextTurnStatus}
                      />
                    </div>
                  ) : (
                    <>
                      <RouteBNextTurnPopover
                        appendCandidate={pendingAppendCandidate}
                        appendUsageLogId={pendingAppendUsageLogId}
                        draft={nextTurnDraft}
                        error={nextTurnError}
                        isAppending={isConfirmingNextTurnAppend}
                        onConfirmAppend={handleConfirmNextTurnAppend}
                        onGenerateProviderCandidate={generateNextTurnProviderCandidate}
                        onRefresh={fetchNextTurnDraft}
                        providerCandidateError={providerCandidateError}
                        providerCandidateStatus={providerCandidateStatus}
                        snapshot={snapshot}
                        status={nextTurnStatus}
                      />
                      <RouteBComposerProviderProofPopover provider={provider} />
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <Sheet open={isAdvancedOpen} onOpenChange={setIsAdvancedOpen}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-md"
          data-theater-advanced-drawer="true"
        >
          <SheetHeader
            className="border-b border-hairline pb-3 pr-12"
            data-route-b-advanced-header="compact-rail"
            data-route-b-advanced-header-card-free="true"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <SheetTitle>進階面板</SheetTitle>
                <SheetDescription className="sr-only">
                  來源證據、五視角回饋、合規紅線與舞台脈絡都收在這裡，需要時再展開。
                </SheetDescription>
                <p
                  className="mt-1 truncate text-xs text-muted-foreground"
                  data-route-b-advanced-header-summary="true"
                >
                  來源・回饋・紅線・脈絡
                </p>
              </div>
              <Popover>
                <PopoverTrigger
                  type="button"
                  aria-label="進階面板說明"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-route-b-advanced-info-trigger="true"
                >
                  <Info className="h-4 w-4" />
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                  data-route-b-advanced-info-popover="true"
                  data-route-b-advanced-info-popover-card-free="true"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Advanced Scope
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    來源證據、五視角回饋、合規紅線與舞台脈絡都收在這裡，需要時再展開。
                  </p>
                </PopoverContent>
              </Popover>
            </div>
          </SheetHeader>
          <Tabs defaultValue="sources" className="mt-3 gap-4" data-route-b-advanced-tabs="true">
            <TabsList
              aria-label="劇場進階面板分類"
              variant="line"
              className="grid min-h-11 w-full grid-cols-4 rounded-none border-y border-hairline bg-background p-0"
              data-route-b-advanced-tab-rail-card-free="true"
              data-route-b-advanced-tab-rail-surface="icon-only"
            >
              <TabsTrigger
                value="sources"
                aria-label="來源證據"
                title="來源證據"
                className="h-10 flex-col gap-0.5 rounded-none border-0 px-1 text-[11px] font-medium"
                data-route-b-advanced-tab="sources"
                data-route-b-advanced-tab-icon-only="true"
              >
                <BrainCircuit className="h-4 w-4" />
                <span className="sr-only">來源證據</span>
              </TabsTrigger>
              <TabsTrigger
                value="review"
                aria-label="質化回饋"
                title="質化回饋"
                className="h-10 flex-col gap-0.5 rounded-none border-0 px-1 text-[11px] font-medium"
                data-route-b-advanced-tab="review"
                data-route-b-advanced-tab-icon-only="true"
              >
                <Trophy className="h-4 w-4" />
                <span className="sr-only">質化回饋</span>
              </TabsTrigger>
              <TabsTrigger
                value="risk"
                aria-label="合規紅線"
                title="合規紅線"
                className="h-10 flex-col gap-0.5 rounded-none border-0 px-1 text-[11px] font-medium"
                data-route-b-advanced-tab="risk"
                data-route-b-advanced-tab-icon-only="true"
              >
                <CircleAlert className="h-4 w-4" />
                <span className="sr-only">合規紅線</span>
              </TabsTrigger>
              <TabsTrigger
                value="context"
                aria-label="舞台脈絡"
                title="舞台脈絡"
                className="h-10 flex-col gap-0.5 rounded-none border-0 px-1 text-[11px] font-medium"
                data-route-b-advanced-tab="context"
                data-route-b-advanced-tab-icon-only="true"
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="sr-only">舞台脈絡</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sources">
              <RouteBSourceEvidenceBrowser
                familyProfileGrounding={familyProfileGrounding}
                meetingSignalGrounding={meetingSignalGrounding}
                relationshipEdgeShadowGrounding={relationshipEdgeShadowGrounding}
              />
            </TabsContent>

            <TabsContent value="review">
              <RouteBReviewBrowser
                complianceError={complianceReviewIntakeError}
                complianceIntake={complianceReviewIntake}
                complianceOnRefresh={fetchComplianceReviewIntake}
                complianceStatus={complianceReviewIntakeStatus}
                error={feedbackReviewError}
                onGenerate={generateFeedbackReview}
                onRefresh={fetchFeedbackReview}
                review={feedbackReview}
                status={feedbackReviewStatus}
              />
            </TabsContent>

            <TabsContent value="risk">
              <RouteBSevereRedLineWarningPanel
                actionWorkflow={severeRedLineActionWorkflow}
                actionPersistence={redLineActionPersistence}
                actionStates={redLineActionStates}
                error={redLineActionPersistenceError}
                onActionStateChange={(ruleId, state) => {
                  setRedLineActionStates((current) => ({ ...current, [ruleId]: state }));
                }}
                onRefresh={fetchRedLineActionPersistence}
                onSave={saveRedLineActionPersistence}
                status={redLineActionPersistenceStatus}
                warningPreview={severeRedLineWarningPreview}
              />
            </TabsContent>

            <TabsContent value="context">
              <RouteBContextBrowser
                directorItems={directorTurns.map((turn) => turn.content)}
                narratorItems={narratorQuestions.map(routeBRecordText)}
                provider={provider}
                relationshipItems={relationships.map(routeBRecordText)}
                snapshot={snapshot}
                visibilityItems={visibilityRules.map(routeBVisibilityText)}
              />
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function RouteBSourceEvidenceBrowser({
  familyProfileGrounding,
  meetingSignalGrounding,
  relationshipEdgeShadowGrounding,
}: {
  familyProfileGrounding: RouteBFamilyProfileGrounding | null;
  meetingSignalGrounding: RouteBMeetingSignalGrounding | null;
  relationshipEdgeShadowGrounding: RouteBRelationshipEdgeShadowGrounding | null;
}) {
  const availableSources: Array<{
    id: RouteBSourceEvidenceMode;
    icon: React.ReactNode;
    label: string;
    summary: string;
  }> = [];

  if (meetingSignalGrounding) {
    availableSources.push({
      id: "meeting",
      icon: <BrainCircuit className="h-4 w-4" />,
      label: "會議訊號",
      summary: `${meetingSignalGrounding.cardCount} 則可用線索`,
    });
  }

  if (familyProfileGrounding) {
    availableSources.push({
      id: "family",
      icon: <UserRound className="h-4 w-4" />,
      label: "人物脈絡",
      summary: `${familyProfileGrounding.memberCount} 位人物・${familyProfileGrounding.fieldCount} 項背景線索`,
    });
  }

  if (relationshipEdgeShadowGrounding) {
    availableSources.push({
      id: "edge",
      icon: <ShieldCheck className="h-4 w-4" />,
      label: "關係線索",
      summary: `${relationshipEdgeShadowGrounding.candidateEdgeCount} 條待確認關係`,
    });
  }

  const [activeSource, setActiveSource] = useState<RouteBSourceEvidenceMode>(
    availableSources[0]?.id ?? "meeting",
  );
  const selectedSource = availableSources.find((source) => source.id === activeSource) ?? availableSources[0];

  if (!selectedSource) {
    return (
      <section
        className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground"
        data-route-b-source-browser="empty"
        data-route-b-source-browser-card-free="true"
        data-route-b-source-browser-empty-card-free="true"
      >
        尚無來源證據。
      </section>
    );
  }

  return (
    <section
      className="border-y border-hairline bg-background"
      data-route-b-source-browser="true"
      data-route-b-source-browser-card-free="true"
      data-route-b-source-browser-active={selectedSource.id}
    >
      <div className="border-b border-hairline p-3">
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-source-browser-header="compact-command-rail"
          data-route-b-source-browser-header-card-free="true"
          data-route-b-source-browser-header-guidance="popover"
        >
          <div className="min-w-0 px-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              來源瀏覽
            </p>
            <h3 className="mt-1 truncate text-sm font-semibold text-ink">{selectedSource.label}</h3>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-source-browser-header-summary="true"
            >
              只讀來源・三類切換・不寫 CRM
            </p>
          </div>
          <div
            className="flex shrink-0 items-center gap-1 px-1"
            data-route-b-source-browser-header-actions="icon-rail"
          >
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="來源瀏覽說明"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-source-browser-guidance-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="max-h-[min(70vh,520px)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-source-browser-guidance-popover="true"
                data-route-b-source-browser-guidance-popover-card-free="true"
              >
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      來源邊界
                    </p>
                    <h4 className="mt-1 break-words text-sm font-semibold text-ink">{selectedSource.label}</h4>
                  </div>
                  <p
                    className="text-xs leading-5 text-muted-foreground"
                    data-route-b-source-browser-summary="true"
                    data-route-b-source-browser-summary-active={selectedSource.id}
                    data-route-b-source-browser-summary-surface="advisor-copy"
                  >
                    {selectedSource.summary}
                  </p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    來源證據只供顧問檢視與切換，不呼叫 AI、不寫入 CRM 確認事實。
                  </p>
                </div>
              </PopoverContent>
            </Popover>
            <div
              className="inline-flex border-y border-hairline bg-background px-1 py-0.5"
              role="tablist"
              aria-label="來源證據分類"
              data-route-b-source-browser-tabs="icon-rail"
              data-route-b-source-browser-tabs-card-free="true"
            >
              {availableSources.map((source) => (
                <Tooltip key={source.id}>
                  <TooltipTrigger
                    aria-label={source.label}
                    aria-selected={selectedSource.id === source.id}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-none text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selectedSource.id === source.id ? "bg-ink text-paper" : "hover:bg-muted/40 hover:text-ink",
                    )}
                    data-route-b-source-browser-tab-card-free="true"
                    onClick={() => setActiveSource(source.id)}
                    role="tab"
                    type="button"
                  >
                    {source.icon}
                  </TooltipTrigger>
                  <TooltipContent>{source.label}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="p-3">
        {selectedSource.id === "meeting" && meetingSignalGrounding ? (
          <RouteBMeetingSignalGroundingPanel grounding={meetingSignalGrounding} />
        ) : null}
        {selectedSource.id === "family" && familyProfileGrounding ? (
          <RouteBFamilyProfileGroundingPanel grounding={familyProfileGrounding} />
        ) : null}
        {selectedSource.id === "edge" && relationshipEdgeShadowGrounding ? (
          <RouteBRelationshipEdgeShadowGroundingPanel grounding={relationshipEdgeShadowGrounding} />
        ) : null}
      </div>
    </section>
  );
}

function RouteBMeetingSignalGroundingPanel({ grounding }: { grounding: RouteBMeetingSignalGrounding }) {
  const renderModel = buildRouteBMeetingSignalSourceRenderModel(grounding);

  return (
    <div
      className="space-y-4"
      data-route-b-meeting-signal-source-grounding="true"
      data-route-b-meeting-signal-source-type-summary={renderModel.sourceTypeChips.length ? "visible" : "empty"}
    >
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-meeting-signal-source-summary-rail="true"
          data-route-b-meeting-signal-source-summary-rail-card-free="true"
        >
          <RouteBInlineMetricRail
            ariaLabel="會議訊號來源摘要"
            className="min-w-0 flex-1 border-0 py-0"
            metrics={[
              { label: "訊號", value: renderModel.cardCount },
              { label: "待確認", value: renderModel.unknownCount },
              { label: "補問", value: renderModel.narratorQuestionCount },
            ]}
          />
          <div
            className="flex shrink-0 items-center"
            data-route-b-meeting-signal-source-boundary-proof-rail="true"
          >
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="會議訊號來源邊界"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-meeting-signal-source-boundary-proof-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-meeting-signal-source-boundary-proof-popover="true"
                data-route-b-meeting-signal-source-boundary-proof-popover-card-free="true"
              >
                <div className="space-y-3">
                  <div
                    className="border-y border-hairline bg-background py-2"
                    data-route-b-meeting-signal-source-boundary-header="proof-rail"
                    data-route-b-meeting-signal-source-boundary-header-card-free="true"
                  >
                    <h4 className="text-sm font-semibold text-ink">會議訊號來源證明</h4>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      限本次拜訪・不呼叫 AI・不寫 CRM
                    </p>
                  </div>
                  <div
                    className="grid gap-2 text-xs text-muted-foreground"
                    data-route-b-meeting-signal-source-boundary-proof="true"
                    data-owner-scoped-visit-plan-required={String(renderModel.boundary.ownerScopedVisitPlanRequired)}
                    data-browser-supplied-session-id={String(renderModel.boundary.browserSuppliedSessionId)}
                    data-provider-call-attempted={String(renderModel.boundary.providerCallAttempted)}
                    data-writes-confirmed-crm-fact={String(renderModel.boundary.writesConfirmedCrmFact)}
                  >
                    <ContextLine label="拜訪範圍" value={routeBVisitPlanScopeLabel(renderModel.boundary.ownerScopedVisitPlanRequired)} />
                    <ContextLine label="瀏覽器工作階段" value={routeBBrowserIdentifierBoundaryLabel(renderModel.boundary.browserSuppliedSessionId)} />
                    <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(renderModel.boundary.providerCallAttempted)} />
                    <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(renderModel.boundary.writesConfirmedCrmFact)} />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {renderModel.sourceTypeChips.length ? (
          <dl
            aria-label="會議訊號來源類型指標"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-hairline py-2 text-xs text-muted-foreground"
            data-route-b-inline-metrics="true"
            data-route-b-meeting-signal-source-types="true"
          >
            {renderModel.sourceTypeChips.map((chip) => (
              <div
                key={chip.sourceType}
                className="inline-flex min-w-0 items-baseline gap-1.5"
                data-route-b-meeting-signal-source-type-chip={chip.sourceType}
              >
                <dt className="order-2 min-w-0 break-words">來源：{routeBMeetingSignalSourceTypeLabel(chip.sourceType)}</dt>
                <dd className="order-1 text-sm font-semibold tabular-nums text-ink">{chip.count}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="divide-y divide-hairline" data-route-b-meeting-signal-row-list="true">
          {renderModel.cards.slice(0, 3).map((card) => (
            <article
              key={card.stageCardId}
              className="py-3 first:pt-0 last:pb-0"
              {...(card.sourceType ? { "data-route-b-meeting-signal-card-source-type": card.sourceType } : {})}
              data-route-b-meeting-signal-row="true"
            >
              <p className="line-clamp-2 text-sm font-medium leading-5 text-ink">{card.summary || "會議訊號待補摘要"}</p>
              <RouteBInlineMetricRail
                ariaLabel="會議訊號狀態指標"
                className="mt-2"
                metrics={[
                  { label: "狀態", value: routeBMeetingSignalStatusLabel(card.status) },
                  { label: "優先", value: routeBMeetingSignalPriorityLabel(card.priority) },
                  { label: "來源", value: card.sourceLabel || "AI Meeting" },
                  { label: "類型", value: routeBMeetingSignalSourceTypeLabel(card.sourceType) },
                  { label: "動作", value: routeBMeetingSignalActionLabel(card.action) },
                ]}
              />
              {card.narratorQuestion ? (
                <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">旁白補問：{card.narratorQuestion}</p>
              ) : null}
            </article>
          ))}
        </div>

        {renderModel.narratorQuestions.length ? (
          <div className="border-t border-hairline pt-3">
            <p className="text-xs font-semibold text-ink">補問預覽</p>
            <ul className="mt-1 space-y-1">
              {renderModel.narratorQuestions.slice(0, 2).map((question, index) => (
                <li key={`${question}-${index}`} className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {question}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

    </div>
  );
}

function RouteBFamilyProfileGroundingPanel({ grounding }: { grounding: RouteBFamilyProfileGrounding }) {
  const statusText = routeBCountMapText(grounding.byFactStatus, "無", routeBFactStatusLabels);

  return (
    <div className="space-y-4" data-route-b-family-profile-source-grounding="true">
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-family-profile-source-summary-rail="true"
          data-route-b-family-profile-source-summary-rail-card-free="true"
        >
          <RouteBInlineMetricRail
            ariaLabel="人物脈絡來源數量"
            className="min-w-0 flex-1 border-0 py-0"
            metrics={[
              { label: "人物", value: grounding.memberCount },
              { label: "線索", value: grounding.fieldCount },
              { label: "待確認", value: grounding.unknownFieldCount },
            ]}
          />
          <div
            className="flex shrink-0 items-center"
            data-route-b-family-profile-source-boundary-proof-rail="true"
          >
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="人物脈絡來源邊界"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-family-profile-source-boundary-proof-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-family-profile-source-boundary-proof-popover="true"
                data-route-b-family-profile-source-boundary-proof-popover-card-free="true"
              >
                <div className="space-y-3">
                  <div
                    className="border-y border-hairline bg-background py-2"
                    data-route-b-family-profile-source-boundary-header="proof-rail"
                    data-route-b-family-profile-source-boundary-header-card-free="true"
                  >
                    <h4 className="text-sm font-semibold text-ink">人物脈絡來源證明</h4>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      限本組織關係圖・不顯示來源參照・不寫 CRM
                    </p>
                  </div>
                  <div
                    className="grid gap-2 text-xs text-muted-foreground"
                    data-route-b-family-profile-source-boundary-proof="true"
                    data-owner-scoped-relationship-graph-required={String(grounding.boundary.ownerScopedRelationshipGraphRequired)}
                    data-browser-supplied-session-id={String(grounding.boundary.browserSuppliedSessionId)}
                    data-browser-supplied-person-id={String(grounding.boundary.browserSuppliedPersonId)}
                    data-provider-call-attempted={String(grounding.boundary.providerCallAttempted)}
                    data-raw-metadata-included={String(grounding.boundary.rawMetadataIncluded)}
                    data-source-reference-ids-included={String(grounding.boundary.sourceReferenceIdsIncluded)}
                    data-database-write-attempted={String(grounding.boundary.databaseWriteAttempted)}
                    data-writes-relationship-graph={String(grounding.boundary.writesRelationshipGraph)}
                    data-writes-visit-plan={String(grounding.boundary.writesVisitPlan)}
                    data-writes-confirmed-crm-fact={String(grounding.boundary.writesConfirmedCrmFact)}
                  >
                    <ContextLine label="關係圖範圍" value={routeBRelationshipGraphScopeLabel(grounding.boundary.ownerScopedRelationshipGraphRequired)} />
                    <ContextLine label="瀏覽器工作階段" value={routeBBrowserIdentifierBoundaryLabel(grounding.boundary.browserSuppliedSessionId)} />
                    <ContextLine label="瀏覽器人物識別" value={routeBBrowserIdentifierBoundaryLabel(grounding.boundary.browserSuppliedPersonId)} />
                    <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(grounding.boundary.providerCallAttempted)} />
                    <ContextLine label="中繼資料顯示" value={routeBRawIdentifierExposureLabel(grounding.boundary.rawMetadataIncluded)} />
                    <ContextLine label="來源參照" value={routeBSourceReferenceLabel(grounding.boundary.sourceReferenceIdsIncluded)} />
                    <ContextLine label="資料庫寫入" value={routeBAttemptBoundaryLabel(grounding.boundary.databaseWriteAttempted)} />
                    <ContextLine label="關係圖寫入" value={routeBWriteBoundaryLabel(grounding.boundary.writesRelationshipGraph)} />
                    <ContextLine label="拜訪規劃寫入" value={routeBWriteBoundaryLabel(grounding.boundary.writesVisitPlan)} />
                    <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(grounding.boundary.writesConfirmedCrmFact)} />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <RouteBInlineMetricRail
          ariaLabel="人物脈絡來源摘要"
          metrics={[
            { label: "確認狀態", value: statusText },
            { label: "來源摘要", value: `${grounding.sourceReferenceCount} 筆` },
          ]}
        />

        <div className="divide-y divide-hairline" data-route-b-family-profile-row-list="true">
          {grounding.fields.slice(0, 4).map((field) => (
            <article
              key={field.stageFieldId}
              className="py-3 first:pt-0 last:pb-0"
              data-route-b-family-profile-row="true"
            >
              <p className="line-clamp-2 text-sm font-medium leading-5 text-ink">
                {field.person}・{field.label || field.field}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{field.value}</p>
              <RouteBInlineMetricRail
                ariaLabel={`${field.person} 人物脈絡指標`}
                className="mt-2"
                metrics={[
                  { label: "確認", value: routeBFamilyProfileStatusLabel(field.factStatus) },
                  { label: "關係", value: field.relation || "關係待補" },
                  { label: "來源", value: field.sourceReferenceCount },
                ]}
              />
            </article>
          ))}
        </div>

    </div>
  );
}

function RouteBRelationshipEdgeShadowGroundingPanel({ grounding }: { grounding: RouteBRelationshipEdgeShadowGrounding }) {
  const edgeTypeText = routeBCountMapText(grounding.edgeTypeCounts, "無", routeBEdgeTypeLabels);
  const statusText = routeBCountMapText(grounding.factStatusCounts, "無", routeBFactStatusLabels);
  const warningText = routeBWarningSummaryText(grounding.warningCodes);

  return (
    <div className="space-y-4" data-route-b-edge-shadow-source-grounding="true">
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-edge-shadow-source-summary-rail="boundary-only"
          data-route-b-edge-shadow-source-summary-rail-card-free="true"
        >
          <p className="min-w-0 truncate text-xs leading-5 text-muted-foreground">
            只讀關係候選・需顧問確認・不寫 CRM
          </p>
          <div
            className="flex shrink-0 items-center"
            data-route-b-edge-shadow-source-boundary-proof-rail="true"
          >
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="關係來源邊界"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-edge-shadow-source-boundary-proof-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-edge-shadow-source-boundary-proof-popover="true"
                data-route-b-edge-shadow-source-boundary-proof-popover-card-free="true"
              >
                <div className="space-y-3">
                  <div
                    className="border-y border-hairline bg-background py-2"
                    data-route-b-edge-shadow-source-boundary-header="proof-rail"
                    data-route-b-edge-shadow-source-boundary-header-card-free="true"
                  >
                    <h4 className="text-sm font-semibold text-ink">關係候選來源證明</h4>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      只讀候選・不回傳草稿・不寫 CRM
                    </p>
                  </div>
                  <div
                    className="grid gap-2 text-xs text-muted-foreground"
                    data-route-b-edge-shadow-source-boundary-proof="true"
                    data-owner-scoped-relationship-graph-required={String(grounding.boundary.ownerScopedRelationshipGraphRequired)}
                    data-browser-supplied-session-id={String(grounding.boundary.browserSuppliedSessionId)}
                    data-provider-call-attempted={String(grounding.boundary.providerCallAttempted)}
                    data-database-write-attempted={String(grounding.boundary.databaseWriteAttempted)}
                    data-client-facing-draft-edges-returned={String(grounding.boundary.clientFacingDraftEdgesReturned)}
                    data-formal-schema-approved={String(grounding.boundary.formalSchemaApproved)}
                    data-writes-relationship-graph={String(grounding.boundary.writesRelationshipGraph)}
                    data-writes-visit-plan={String(grounding.boundary.writesVisitPlan)}
                    data-writes-confirmed-crm-fact={String(grounding.boundary.writesConfirmedCrmFact)}
                  >
                    <ContextLine label="關係圖範圍" value={routeBRelationshipGraphScopeLabel(grounding.boundary.ownerScopedRelationshipGraphRequired)} />
                    <ContextLine label="瀏覽器工作階段" value={routeBBrowserIdentifierBoundaryLabel(grounding.boundary.browserSuppliedSessionId)} />
                    <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(grounding.boundary.providerCallAttempted)} />
                    <ContextLine label="資料庫寫入" value={routeBAttemptBoundaryLabel(grounding.boundary.databaseWriteAttempted)} />
                    <ContextLine label="草稿關係回傳" value={routeBExternalReturnLabel(grounding.boundary.clientFacingDraftEdgesReturned)} />
                    <ContextLine label="正式格式核可" value={routeBApprovalLabel(grounding.boundary.formalSchemaApproved)} />
                    <ContextLine label="關係圖寫入" value={routeBWriteBoundaryLabel(grounding.boundary.writesRelationshipGraph)} />
                    <ContextLine label="拜訪規劃寫入" value={routeBWriteBoundaryLabel(grounding.boundary.writesVisitPlan)} />
                    <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(grounding.boundary.writesConfirmedCrmFact)} />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="divide-y divide-hairline" data-route-b-edge-shadow-row-list="true">
          <article className="py-3 first:pt-0 last:pb-0" data-route-b-edge-shadow-row="true">
            <p className="text-sm font-medium leading-5 text-ink">關係候選摘要</p>
            <RouteBInlineMetricRail
              ariaLabel="關係候選摘要指標"
              className="mt-2"
              metrics={[
                { label: "成員", value: grounding.sourceMemberCount },
                { label: "候選關係", value: grounding.candidateEdgeCount },
                { label: "需整理", value: grounding.unsupportedRelationCount },
              ]}
            />
          </article>
          <article className="py-3 first:pt-0 last:pb-0" data-route-b-edge-shadow-row="true">
            <p className="text-sm font-medium leading-5 text-ink">分布與提醒</p>
            <RouteBInlineMetricRail
              ariaLabel="關係分布與提醒指標"
              className="mt-2"
              metrics={[
                { label: "關係類型", value: edgeTypeText },
                { label: "確認狀態", value: statusText },
                { label: "提醒", value: warningText },
              ]}
            />
          </article>
        </div>

    </div>
  );
}

const routeBEdgeTypeLabels: Record<string, string> = {
  SPOUSE: "配偶",
  PARENT_CHILD: "親子",
  BUSINESS_PARTNER: "業務夥伴",
};

const routeBFactStatusLabels: Record<string, string> = {
  CONFIRMED: "已確認",
  FACT: "確認事實",
  INFERENCE: "推論",
  UNKNOWN: "待確認",
};

const routeBWarningLabels: Record<string, string> = {
  RELATIONSHIP_EDGE_SCHEMA_NOT_APPROVED: "正式關係表待核准",
  UNSUPPORTED_RELATION_NEEDS_CONFIRMATION: "需人工確認的關係",
};

function routeBCountMapText(counts: Record<string, number>, fallback: string, labels: Record<string, string> = {}): string {
  const entries = Object.entries(counts)
    .filter(([, value]) => value > 0)
    .slice(0, 6);

  return entries.length ? entries.map(([key, value]) => `${labels[key] ?? key}=${value}`).join("、") : fallback;
}

function routeBWarningSummaryText(warningCodes: string[]): string {
  if (!warningCodes.length) return "無";
  return warningCodes
    .slice(0, 3)
    .map((code) => routeBWarningLabels[code] ?? "待確認")
    .join("、");
}

function routeBMeetingSignalSourceTypeLabel(sourceType: string | null | undefined): string {
  if (!sourceType) return "未標記";
  if (sourceType === "MEETING_QUICK_NOTE_WRITEBACK_BRIDGE") return "快記寫回";
  if (sourceType === "REDACTED_SOURCE_TYPE") return "來源已遮蔽";
  return "安全來源";
}

function routeBFamilyProfileStatusLabel(status: string): string {
  if (status === "FACT") return "確認事實";
  if (status === "INFERENCE") return "推論";
  return "待確認";
}

function routeBReviewStatusText(status: RouteBFeedbackReviewStatus | RouteBComplianceReviewIntakeStatus): string {
  if (status === "loading") return "讀取中";
  if (status === "generating") return "生成中";
  if (status === "ready") return "已就緒";
  if (status === "empty") return "尚無資料";
  if (status === "error") return "需要重試";
  return "尚未讀取";
}

function routeBComplianceCandidateReviewStatusLabel(status: string): string {
  if (status === "CANDIDATE_REVIEW_REQUIRED") return "需要審閱";
  if (status === "NEEDS_EVIDENCE") return "需要佐證";
  return "待審閱";
}

function routeBRedLineActionStateLabel(state: string): string {
  if (state === "EVIDENCE_NEEDED") return "需要佐證";
  if (state === "NOT_APPLICABLE") return "標示不適用";
  if (state === "ESCALATE") return "升級審閱";
  return "觀察中";
}

function routeBRedLineStatusLabel(status: string): string {
  if (status === "WATCHLIST_ONLY") return "觀察清單";
  if (status === "NEEDS_REVIEW") return "需要審閱";
  if (status === "NOT_APPLICABLE") return "本輪不適用";
  return "待判斷";
}

function routeBRedLineSeverityLabel(severity: string): string {
  if (severity === "SEVERE") return "嚴重";
  if (severity === "MEDIUM") return "中度";
  if (severity === "LOW") return "低度";
  return "待判斷";
}

const routeBProviderUsageLogRoleLabels: Record<string, string> = {
  CHARACTER: "角色台詞",
  DIRECTOR: "導演選角",
  FEEDBACK: "五視角回顧",
};

function routeBProviderAttemptLabel(value: boolean): string {
  return value ? "已嘗試" : "未嘗試";
}

function routeBVisitPlanScopeLabel(value: boolean): string {
  return value ? "限本次拜訪" : "未限制";
}

function routeBRelationshipGraphScopeLabel(value: boolean): string {
  return value ? "限本組織關係圖" : "未限制";
}

function routeBBrowserIdentifierBoundaryLabel(value: boolean): string {
  return value ? "會採用瀏覽器識別碼" : "不採用瀏覽器識別碼";
}

function routeBAttemptBoundaryLabel(value: boolean): string {
  return value ? "已嘗試" : "未嘗試";
}

function routeBProviderUsageLogLabel(value: boolean): string {
  return value ? "已寫入" : "未寫入";
}

function routeBProviderVisibilityLabel(value: boolean): string {
  return value ? "只限顧問" : "需檢查";
}

function routeBProviderScopedColumnsLabel(value: boolean): string {
  return value ? "已隔離" : "需檢查";
}

function routeBProviderBodyRetentionLabel(value: boolean): string {
  return value ? "保留" : "不保留";
}

function routeBGeneratedTextLabel(value: boolean): string {
  return value ? "可產生" : "不可產生";
}

function routeBWriteBoundaryLabel(value: boolean): string {
  return value ? "會寫入" : "不寫入";
}

function routeBAdviceGenerationLabel(value: boolean): string {
  return value ? "會產生" : "不產生";
}

function routeBFormalFindingLabel(value: boolean): string {
  return value ? "會建立" : "不建立";
}

function routeBNotificationLabel(value: boolean): string {
  return value ? "會發送" : "不發送";
}

function routeBAutoBlockLabel(value: boolean): string {
  return value ? "會阻擋" : "不阻擋";
}

function routeBAdvisorConfirmationLabel(value: boolean): string {
  return value ? "需要" : "不需要";
}

function routeBPrivateDialogReturnLabel(value: boolean): string {
  return value ? "已回傳" : "未回傳";
}

function routeBRawIdentifierExposureLabel(value: boolean): string {
  return value ? "會顯示" : "不顯示";
}

function routeBSourceReferenceLabel(value: boolean): string {
  return value ? "已帶入" : "未帶入";
}

function routeBExternalReturnLabel(value: boolean): string {
  return value ? "會回傳" : "不回傳";
}

function routeBApprovalLabel(value: boolean): string {
  return value ? "已核可" : "未核可";
}

function routeBScoreVisibilityLabel(value: boolean): string {
  return value ? "可顯示" : "不顯示";
}

function routeBProviderUsageLogRoleListLabel(roles: string[]): string {
  if (!roles.length) return "未指定";
  return roles.map((role) => routeBProviderUsageLogRoleLabels[role] ?? "待確認項目").join("、");
}

function routeBRedLineDetectionLabel(mode: string): string {
  if (mode === "IMMEDIATE") return "即時提示";
  if (mode === "REVIEW") return "回顧審閱";
  return "演練觀察";
}

function routeBRedLineEvidencePolicyLabel(policy: string): string {
  if (policy === "requires-evidence-or-mark-not-applicable") return "需佐證或標示不適用";
  if (policy === "advisor-review") return "顧問審閱";
  return "依公司流程確認";
}

function routeBRedLineReasonCodeLabel(reasonCode: string): string {
  if (reasonCode === "ESCALATION_REQUESTED") return "已要求升級審閱";
  if (reasonCode === "EVIDENCE_PENDING") return "待補佐證";
  if (reasonCode === "none" || !reasonCode) return "未填寫";
  return "依公司流程確認";
}

function routeBComplianceRuleLabel(ruleId: string): string {
  if (ruleId === "SIGNATURE_SUBSTITUTION") return "代簽風險";
  if (ruleId === "PREMIUM_ADVANCE") return "保費代墊";
  return "待確認規則";
}

function routeBComplianceSourceSurfaceLabel(sourceSurface: string): string {
  if (sourceSurface === "theater-route-b-feedback-review") return "五視角回顧";
  if (sourceSurface === "red-line-finding") return "紅線項目";
  if (sourceSurface === "advisor-action-context") return "顧問處置";
  if (sourceSurface === "safe-evidence-basis") return "安全佐證";
  return "劇場來源";
}

function routeBComplianceCandidateSummary(candidate: RouteBComplianceReviewIntake["candidates"][number]): string {
  if (candidate.ruleId === "SIGNATURE_SUBSTITUTION") {
    return `代簽風險需要升級審閱；原因：${routeBRedLineReasonCodeLabel(candidate.advisorReasonCode)}。`;
  }
  if (candidate.ruleId === "PREMIUM_ADVANCE") {
    return `保費代墊需要佐證補充；原因：${routeBRedLineReasonCodeLabel(candidate.advisorReasonCode)}。`;
  }
  return `候選需要顧問審閱；原因：${routeBRedLineReasonCodeLabel(candidate.advisorReasonCode)}。`;
}

function RouteBSevereRedLineWarningPanel({
  actionPersistence,
  actionStates,
  actionWorkflow,
  error,
  onActionStateChange,
  onRefresh,
  onSave,
  status,
  warningPreview,
}: {
  actionPersistence: RouteBRedLineActionPersistenceState | null;
  actionStates: Record<string, RouteBRedLineActionState>;
  actionWorkflow: RouteBSevereRedLineActionWorkflow;
  error: string | null;
  onActionStateChange: (ruleId: string, state: RouteBRedLineActionState) => void;
  onRefresh: () => Promise<void>;
  onSave: () => Promise<void>;
  status: RouteBRedLineActionPersistenceStatus;
  warningPreview: RouteBSevereRedLineWarningPreview;
}) {
  const isBusy = status === "loading" || status === "saving";
  const evidenceNeededCount = Object.values(actionStates).filter((state) => state === "EVIDENCE_NEEDED").length;
  const escalateCount = Object.values(actionStates).filter((state) => state === "ESCALATE").length;
  const [activeRuleId, setActiveRuleId] = useState(warningPreview.warnings[0]?.id ?? "");
  const [isRuleSelectorOpen, setIsRuleSelectorOpen] = useState(false);
  const selectedWarning =
    warningPreview.warnings.find((warning) => warning.id === activeRuleId) ??
    warningPreview.warnings[0] ??
    null;
  const selectedActionCard = selectedWarning
    ? actionWorkflow.cards.find((card) => card.ruleId === selectedWarning.id)
    : undefined;
  const selectedState = selectedWarning
    ? actionStates[selectedWarning.id] ?? selectedActionCard?.defaultState ?? "WATCHING"
    : "WATCHING";
  const selectedOption =
    selectedActionCard?.options.find((option) => option.state === selectedState) ??
    selectedActionCard?.options[0];
  const persistedAt = actionPersistence?.records
    .map((record) => record.updatedAt)
    .sort()
    .at(-1);

  return (
    <div
      className="space-y-3"
      data-route-b-red-line-browser="true"
      data-route-b-red-line-browser-card-free="true"
      data-route-b-red-line-browser-active={selectedWarning?.id ?? "empty"}
    >
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-red-line-header="compact-command-rail"
          data-route-b-red-line-header-card-free="true"
          data-route-b-red-line-header-guidance="popover"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              紅線工作台
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-ink">守門紅線</p>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-red-line-header-summary="true"
            >
              嚴重即時・單條聚焦・顧問處置
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1" data-route-b-red-line-header-actions="icon-rail">
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="守門紅線說明"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-red-line-guidance-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-red-line-guidance-popover="true"
                data-route-b-red-line-guidance-popover-card-free="true"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Red-line Scope
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  沿用系統整理的紅線脈絡顯示嚴重即時項；一次聚焦一條規則，可標示觀察、佐證、不適用或升級審閱。
                </p>
              </PopoverContent>
            </Popover>
            <div
              className="flex items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
              data-route-b-red-line-toolbar="icon-rail"
              data-route-b-red-line-toolbar-card-free="true"
            >
              <Tooltip>
                <TooltipTrigger
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onRefresh()}
                  aria-label="讀取已保存的紅線處置狀態"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                  data-route-b-red-line-toolbar-action="read"
                >
                  {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                </TooltipTrigger>
                <TooltipContent>讀取狀態</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onSave()}
                  aria-label="保存紅線處置狀態"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-paper transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                  data-route-b-red-line-toolbar-action="save"
                >
                  {status === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                </TooltipTrigger>
                <TooltipContent>保存狀態</TooltipContent>
              </Tooltip>
              <Popover>
                <PopoverTrigger
                  type="button"
                  aria-label="紅線工作流邊界證明"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-route-b-red-line-boundary-proof-trigger="true"
                >
                  <Info className="h-4 w-4" />
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                  data-route-b-red-line-boundary-proof-popover="true"
                  data-route-b-red-line-boundary-proof-popover-card-free="true"
                >
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        工作流邊界
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-ink">紅線處置邊界</h4>
                    </div>
                    <div
                      className="grid gap-2 text-xs text-muted-foreground"
                      data-route-b-red-line-boundary-proof="true"
                      data-route-b-red-line-boundary-workflow-id={actionWorkflow.actionId}
                      data-route-b-red-line-boundary-persistence={actionWorkflow.persistenceEnvelope.currentPersistence}
                      data-provider-call-attempted={String(warningPreview.providerBoundary.providerCallAttempted)}
                      data-ai-usage-log-written={String(warningPreview.providerBoundary.aiUsageLogWritten)}
                      data-auto-blocks-conversation={String(!warningPreview.displayRules.doNotBlockConversationAutomatically)}
                      data-creates-formal-finding={String(!warningPreview.displayRules.doNotTreatAsComplianceFindingWithoutEvidence)}
                    >
                      <ContextLine label="工作流" value="紅線處置流程" />
                      <ContextLine label="目前保存" value="舞台狀態保存" />
                      <ContextLine label="已保存筆數" value={String(actionPersistence?.recordCount ?? 0)} />
                      <ContextLine label="最近更新" value={persistedAt ?? "未讀取"} />
                      <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(warningPreview.providerBoundary.providerCallAttempted)} />
                      <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(warningPreview.providerBoundary.aiUsageLogWritten)} />
                      <ContextLine label="自動阻擋" value={routeBAutoBlockLabel(!warningPreview.displayRules.doNotBlockConversationAutomatically)} />
                      <ContextLine
                        label="正式法遵處置"
                        value={routeBFormalFindingLabel(!warningPreview.displayRules.doNotTreatAsComplianceFindingWithoutEvidence)}
                      />
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        <RouteBInlineMetricRail
          metrics={[
            { label: "嚴重即時", value: warningPreview.warningCount },
            { label: "待佐證", value: evidenceNeededCount },
            { label: "升級審閱", value: escalateCount },
          ]}
        />

        {status === "error" ? (
          <p className="border-y border-hairline bg-background py-2 text-sm leading-6 text-muted-foreground">
            {error ?? "紅線處置狀態讀取失敗。"}
          </p>
        ) : null}

        {warningPreview.warnings.length ? (
          <div className="grid gap-3">
            <Popover open={isRuleSelectorOpen} onOpenChange={setIsRuleSelectorOpen}>
              <PopoverTrigger
                type="button"
                aria-label="選擇紅線規則"
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-y border-hairline bg-background px-2 py-2 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                data-route-b-red-line-rule-selector-trigger="true"
                data-route-b-red-line-rule-selector-trigger-surface="popover"
                data-route-b-red-line-rule-selector-active={selectedWarning?.id ?? "empty"}
              >
                <CircleAlert className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    已選規則
                  </span>
                  <span className="block truncate text-sm font-semibold text-ink">
                    {selectedWarning?.label ?? "未選擇規則"}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-red-line-rule-selector-popover="true"
                data-route-b-red-line-rule-selector-popover-card-free="true"
              >
                <div
                  className="divide-y divide-hairline border-y border-hairline bg-background"
                  role="tablist"
                  aria-label="紅線規則"
                  data-route-b-red-line-rule-selector="true"
                  data-route-b-red-line-rule-selector-surface="row-list"
                  data-route-b-red-line-rule-tabs-card-free="true"
                  data-route-b-red-line-rule-tabs-surface="row-list"
                  data-route-b-red-line-rule-row-list-card-free="true"
                  data-route-b-red-line-rule-row-list-surface="row-list"
                >
                  {warningPreview.warnings.map((warning, index) => {
                    const state = actionStates[warning.id] ?? actionWorkflow.cards.find((card) => card.ruleId === warning.id)?.defaultState ?? "WATCHING";
                    const isActive = selectedWarning?.id === warning.id;

                    return (
                      <button
                        key={warning.id}
                        type="button"
                        role="tab"
                        aria-label={warning.label}
                        aria-selected={isActive}
                        onClick={() => {
                          setActiveRuleId(warning.id);
                          setIsRuleSelectorOpen(false);
                        }}
                        className={cn(
                          "grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-2 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          isActive
                            ? "bg-ink text-paper"
                            : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                        )}
                        data-route-b-red-line-rule-tab="true"
                        data-route-b-red-line-rule-tab-state={state.toLowerCase()}
                        data-route-b-red-line-rule-tab-state-surface="data-attribute"
                        data-route-b-red-line-rule-row="true"
                        data-route-b-red-line-rule-row-active={String(isActive)}
                      >
                        <span className="flex h-6 w-6 items-center justify-center border-y border-hairline text-[11px] tabular-nums">
                          {index + 1}
                        </span>
                        <span className="min-w-0 truncate">{warning.label}</span>
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            {selectedWarning ? (
              <article
                className="flex justify-end border-y border-hairline py-2"
                data-route-b-red-line-selected-rule="true"
                data-route-b-red-line-selected-rule-card-free="true"
                data-route-b-red-line-selected-rule-surface="command-rail"
              >
                <div
                  className="flex shrink-0 items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
                  data-route-b-red-line-selected-rule-command-rail="icon-rail"
                  data-route-b-red-line-selected-rule-command-rail-card-free="true"
                >
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        aria-label="紅線規則證明"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        data-route-b-red-line-selected-rule-proof-trigger="true"
                      >
                        <Info className="h-4 w-4" />
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                        data-route-b-red-line-selected-rule-proof-popover="true"
                        data-route-b-red-line-selected-rule-proof-popover-card-free="true"
                      >
                        <div className="space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              規則證明
                            </p>
                            <h4 className="mt-1 text-sm font-semibold text-ink">{selectedWarning.label}</h4>
                            <p
                              className="mt-2 text-xs leading-5 text-muted-foreground"
                              data-route-b-red-line-selected-rule-reminder-proof="true"
                            >
                              {selectedWarning.advisorReminder}
                            </p>
                          </div>
                          <div
                            className="divide-y divide-hairline border-y border-hairline"
                            data-route-b-red-line-selected-rule-signal-row-list="true"
                            data-route-b-red-line-selected-rule-signal-card-free="true"
                            data-route-b-red-line-selected-rule-signal-surface="popover-row-list"
                          >
                            {selectedWarning.triggerSignals.slice(0, 3).map((signal) => (
                              <div
                                key={`${selectedWarning.id}-${signal}`}
                                className="py-2 text-xs leading-5 text-muted-foreground"
                                data-route-b-red-line-selected-rule-signal-row="true"
                              >
                                {signal}
                              </div>
                            ))}
                          </div>
                            <div
                              className="grid gap-2 text-xs text-muted-foreground"
                              data-route-b-red-line-selected-rule-boundary-proof="true"
                              data-route-b-red-line-selected-rule-status={selectedWarning.status}
                              data-route-b-red-line-selected-rule-severity={selectedWarning.severity}
                              data-route-b-red-line-selected-rule-detection-mode={selectedWarning.detectionMode}
                              data-route-b-red-line-selected-rule-action-state={selectedState}
                              data-route-b-red-line-selected-rule-evidence-policy={selectedWarning.evidencePolicy}
                              data-requires-advisor-reason-code={String(Boolean(selectedOption?.requiresAdvisorReasonCode))}
                              data-requires-evidence-reference={String(Boolean(selectedOption?.requiresEvidenceReference))}
                              data-legal-advice-included={String(selectedWarning.legalAdviceIncluded)}
                              data-writes-confirmed-crm-fact={String(selectedWarning.writesConfirmedCrmFact)}
                            >
                            <ContextLine label="規則狀態" value={routeBRedLineStatusLabel(selectedWarning.status)} />
                            <ContextLine label="嚴重度" value={routeBRedLineSeverityLabel(selectedWarning.severity)} />
                            <ContextLine label="偵測方式" value={routeBRedLineDetectionLabel(selectedWarning.detectionMode)} />
                            <ContextLine label="處置狀態" value={routeBRedLineActionStateLabel(selectedState)} />
                            <ContextLine label="處置標籤" value={selectedOption?.label ?? selectedState} />
                            <ContextLine label="佐證要求" value={routeBRedLineEvidencePolicyLabel(selectedWarning.evidencePolicy)} />
                            <ContextLine label="原因代碼" value={routeBAdvisorConfirmationLabel(Boolean(selectedOption?.requiresAdvisorReasonCode))} />
                            <ContextLine label="佐證參照" value={routeBAdvisorConfirmationLabel(Boolean(selectedOption?.requiresEvidenceReference))} />
                            <ContextLine label="法律建議" value={routeBAdviceGenerationLabel(selectedWarning.legalAdviceIncluded)} />
                            <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(selectedWarning.writesConfirmedCrmFact)} />
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                    {selectedActionCard ? (
                      <div data-route-b-red-line-action-popover="true">
                        <Popover>
                          <PopoverTrigger
                            aria-label={`調整 ${selectedWarning.label} 紅線處置狀態`}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            data-route-b-red-line-action-trigger="true"
                            title="調整紅線處置"
                            type="button"
                          >
                            <SlidersHorizontal className="h-4 w-4" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="end"
                            className="max-h-[min(70vh,520px)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                            data-route-b-red-line-action-popover-content="true"
                            data-route-b-red-line-action-popover-content-card-free="true"
                          >
                            <div className="space-y-3">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                  紅線處置
                                </p>
                                <h4 className="mt-1 text-sm font-semibold text-ink">{selectedWarning.label}</h4>
                              </div>
                              <div
                                className="divide-y divide-hairline border-y border-hairline"
                                aria-label="紅線處置狀態"
                                data-route-b-red-line-action-row-list="true"
                                data-route-b-red-line-action-row-list-card-free="true"
                                data-route-b-red-line-action-row-list-surface="popover-row-list"
                              >
                                {selectedActionCard.options.map((option) => (
                                  <button
                                    key={`${selectedWarning.id}-${option.state}`}
                                    type="button"
                                    aria-label={`${selectedWarning.label}：${option.label}`}
                                    aria-pressed={selectedState === option.state}
                                    onClick={() => onActionStateChange(selectedWarning.id, option.state)}
                                    className={cn(
                                      "w-full px-2 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                      selectedState === option.state
                                        ? "bg-ink text-paper"
                                        : "bg-paper text-muted-foreground hover:bg-muted/40 hover:text-ink",
                                    )}
                                    data-route-b-red-line-action-row="true"
                                  >
                                    <span className="block text-xs font-semibold">{option.label}</span>
                                    <span className="mt-1 block text-[11px] leading-5 opacity-80">{option.summary}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    ) : null}
                </div>

              </article>
            ) : null}
          </div>
        ) : (
          <p className="border-y border-dashed border-hairline bg-background py-3 text-sm leading-6 text-muted-foreground">
            目前沒有嚴重即時紅線。
          </p>
        )}

    </div>
  );
}

function RouteBIconButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-10"
        onClick={onClick}
        type="button"
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function RouteBStageViewButton({
  active,
  icon,
  label,
  onClick,
  tabId,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  tabId: "chat" | "map";
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        aria-selected={active}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center border-r border-hairline transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active ? "bg-ink text-paper" : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
        )}
        data-route-b-stage-view-tab={tabId}
        data-route-b-stage-view-tab-active={String(active)}
        onClick={onClick}
        role="tab"
        type="button"
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function RouteBModeIconButton({
  active,
  icon,
  label,
  onClick,
  tabId,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  tabId?: "converse" | "observe" | "comment";
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        aria-pressed={active}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center border-r border-hairline transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active ? "bg-ink text-paper" : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
        )}
        data-route-b-mode-button-card-free="true"
        data-route-b-mode-tab={tabId}
        data-route-b-mode-tab-active={tabId ? String(active) : undefined}
        onClick={onClick}
        type="button"
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function RouteBCharacterPopover({ snapshot }: { snapshot: RouteBSessionSnapshot }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="舞台角色"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-10"
        title="舞台角色"
      >
        <Users className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3"
        data-route-b-character-popover="true"
      >
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">角色清單</p>
            <h3 className="mt-1 text-sm font-semibold text-ink">舞台角色</h3>
          </div>
          <div className="divide-y divide-hairline" data-route-b-character-row-list="true">
            {snapshot.characters.map((character) => (
              <RouteBCharacterRow key={character.id} character={character} />
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBRelationshipEvidencePopover({ relationships }: { relationships: Array<Record<string, unknown>> }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="關係證據"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-10"
        title="關係證據"
      >
        <BrainCircuit className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3"
        data-route-b-relationship-evidence-popover="true"
      >
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              關係佐證
            </p>
            <h3 className="mt-1 text-sm font-semibold text-ink">關係證據</h3>
          </div>
          {relationships.length ? (
            <div className="divide-y divide-hairline" data-route-b-relationship-evidence-row-list="true">
              {relationships.map((relationship, index) => (
                <div
                  key={`route-b-stage-relationship-${index}`}
                  className="py-3 first:pt-0 last:pb-0"
                  data-route-b-relationship-evidence-row="true"
                >
                  <p className="text-sm font-medium leading-6 text-ink">
                    {routeBRecordText(relationship)}
                  </p>
                  <RouteBInlineMetricRail
                    ariaLabel={`關係證據 ${index + 1} 狀態指標`}
                    className="mt-2"
                    metrics={[
                      {
                        label: "確認狀態",
                        value: routeBFactStatusLabel(routeBRecordField(relationship, "factStatus", "UNKNOWN")),
                      },
                      {
                        label: "可見範圍",
                        value: routeBVisibilityScopeLabel(routeBRecordField(relationship, "visibilityScope", "SCENE")),
                      },
                      { label: "來源", value: routeBSourceCount(relationship) },
                      { label: "模式", value: "舞台" },
                    ]}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground">
              無關係證據。
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBProviderProofPopover({
  provider,
  snapshot,
}: {
  provider: RouteBSessionSnapshot["session"]["provider"];
  snapshot: RouteBSessionSnapshot;
}) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="回覆保護範圍"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:w-10"
        data-route-b-provider-proof-trigger="true"
        title="回覆保護範圍"
      >
        <ShieldCheck className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-route-b-provider-proof-popover="true"
        data-route-b-provider-proof-popover-card-free="true"
      >
        <div className="space-y-3">
          <div
            className="border-y border-hairline bg-background py-2"
            data-route-b-provider-proof-header="proof-rail"
            data-route-b-provider-proof-header-card-free="true"
          >
            <h3 className="text-sm font-semibold text-ink">回覆保護範圍</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              不呼叫 AI・需顧問確認・不寫 CRM
            </p>
          </div>
          <div
            className="grid gap-2 text-xs text-muted-foreground"
            data-route-b-provider-proof-copy="advisor"
            data-provider-call-attempted={String(provider.callAttempted)}
            data-ai-usage-log-written={String(provider.usageLogWritten)}
            data-owner-only-read={String(snapshot.visibilityProof.ownerOnlyRead)}
            data-scoped-turn-columns-persisted={String(snapshot.visibilityProof.scopedTurnColumnsPersisted)}
            data-stores-provider-body={String(provider.storesProviderBody)}
          >
            <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(provider.callAttempted)} />
            <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(provider.usageLogWritten)} />
            <ContextLine label="需顧問確認" value="需要" />
            <ContextLine label="寫入 CRM 事實" value="不寫入" />
            <ContextLine label="使用者可讀" value={routeBProviderVisibilityLabel(snapshot.visibilityProof.ownerOnlyRead)} />
            <ContextLine label="回合欄位隔離" value={routeBProviderScopedColumnsLabel(snapshot.visibilityProof.scopedTurnColumnsPersisted)} />
            <ContextLine label="AI 內容保留" value={routeBProviderBodyRetentionLabel(provider.storesProviderBody)} />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBComposerProviderProofPopover({ provider }: { provider: RouteBSessionSnapshot["session"]["provider"] }) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label="回覆保護範圍"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-route-b-composer-action="provider-proof-locked"
        data-route-b-composer-action-surface="proof-popover"
        data-route-b-composer-provider-proof-trigger="true"
        data-provider-call-attempted={String(provider.callAttempted)}
        data-ai-usage-log-written={String(provider.usageLogWritten)}
        data-writes-confirmed-crm-fact="false"
        title="回覆保護範圍"
      >
        <ShieldCheck className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="top"
        sideOffset={10}
        className="max-h-[min(62vh,420px)] w-[min(320px,calc(100vw-2rem))] -translate-y-36 overflow-y-auto rounded-none border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
        data-route-b-composer-provider-proof-popover="true"
        data-route-b-composer-provider-proof-popover-card-free="true"
        style={{ backgroundColor: "var(--popover)", opacity: 1 }}
      >
        <div
          className="grid gap-2 text-[11px] text-muted-foreground"
          data-route-b-composer-provider-proof-copy="advisor"
          data-route-b-composer-provider-proof-fields="popover"
          data-provider-call-attempted={String(provider.callAttempted)}
          data-ai-usage-log-written={String(provider.usageLogWritten)}
          data-requires-confirmation="true"
          data-writes-confirmed-crm-fact="false"
        >
          <div
            className="border-y border-hairline bg-background py-2"
            data-route-b-composer-provider-proof-header="proof-rail"
            data-route-b-composer-provider-proof-header-card-free="true"
          >
            <p className="text-sm font-semibold text-ink">回覆保護範圍</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              預覽可用・不呼叫 AI・不寫 CRM
            </p>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            完成回覆紀錄證明前，這裡只提供下一回合預覽，不產生角色台詞，也不寫入 CRM 事實。
          </p>
          <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(provider.callAttempted)} />
          <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(provider.usageLogWritten)} />
          <ContextLine label="需顧問確認" value="需要" />
          <ContextLine label="寫入 CRM 事實" value="不寫入" />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBNextTurnPopover(props: Parameters<typeof RouteBNextTurnPreviewPanel>[0]) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="下一回合預覽"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-route-b-composer-action="next-turn-preview"
        title="下一回合預覽"
      >
        <Sparkles className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[80vh] w-[min(720px,calc(100vw-2rem))] overflow-y-auto rounded-none border border-hairline bg-popover p-2 shadow-none ring-0 [animation:none]"
        data-route-b-next-turn-popover-card-free="true"
      >
        <RouteBNextTurnPreviewPanel {...props} />
      </PopoverContent>
    </Popover>
  );
}

function RouteBRelationshipStageMap({
  onPrivateFocus,
  privateFocusCharacterId,
  snapshot,
}: {
  onPrivateFocus: (characterId: string) => void;
  privateFocusCharacterId: string | null;
  snapshot: RouteBSessionSnapshot;
}) {
  const latestTurn = latestRouteBTurn(snapshot.turns);
  const focusCharacterId =
    privateFocusCharacterId ??
    latestTurn?.speakerRouteBCharacterId ??
    latestTurn?.addresseeRouteBCharacterId ??
    snapshot.characters.find((character) => character.isFocus)?.routeBCharacterId ??
    null;
  return (
    <div className="min-h-0 flex-1 p-4">
      <RouteBStageGraph
        focusCharacterId={focusCharacterId}
        onSelect={onPrivateFocus}
        characters={snapshot.characters.map((character) => ({
          id: character.routeBCharacterId,
          displayName: character.displayName,
          roleLabel: ROUTE_B_ROLE_LABEL[character.role] ?? character.role,
          isFocus: character.isFocus,
          knownCount: routeBRecords(character.knownFacts).length,
          inferenceCount: routeBRecords(character.personaHints).length,
          unknownCount: routeBRecords(character.unknowns).length,
          statePatchCount: character.statePatchCount,
          isLatestSpeaker:
            latestTurn?.speakerRouteBCharacterId === character.routeBCharacterId,
          isLatestAddressee:
            latestTurn?.addresseeRouteBCharacterId === character.routeBCharacterId,
        }))}
      />
    </div>
  );
}

function RouteBContextBrowser({
  directorItems,
  narratorItems,
  provider,
  relationshipItems,
  snapshot,
  visibilityItems,
}: {
  directorItems: string[];
  narratorItems: string[];
  provider: RouteBSessionSnapshot["session"]["provider"];
  relationshipItems: string[];
  snapshot: RouteBSessionSnapshot;
  visibilityItems: string[];
}) {
  const contexts: Array<{
    id: RouteBContextMode;
    icon: React.ReactNode;
    items?: string[];
    label: string;
    summary: string;
  }> = [
    {
      id: "guard",
      icon: <ShieldCheck className="h-4 w-4" />,
      label: "AI 回覆邊界",
      summary: "AI 回覆證明保持鎖定，需由圖示開啟邊界細節。",
    },
    {
      id: "director",
      icon: <MessageSquare className="h-4 w-4" />,
      items: directorItems,
      label: "導演開場",
      summary: `${directorItems.length} 則導演指令`,
    },
    {
      id: "relationships",
      icon: <Users className="h-4 w-4" />,
      items: relationshipItems,
      label: "關係脈絡",
      summary: `${relationshipItems.length} 條舞台關係`,
    },
    {
      id: "narrator",
      icon: <BrainCircuit className="h-4 w-4" />,
      items: narratorItems,
      label: "旁白補問",
      summary: `${narratorItems.length} 題待追問`,
    },
    {
      id: "visibility",
      icon: <Eye className="h-4 w-4" />,
      items: visibilityItems,
      label: "可見性規則",
      summary: `${visibilityItems.length} 條可見性規則`,
    },
  ];
  const [activeContext, setActiveContext] = useState<RouteBContextMode>("guard");
  const selectedContext =
    contexts.find((context) => context.id === activeContext) ?? contexts[0];

  return (
    <section
      className="overflow-hidden border-y border-hairline bg-background"
      data-route-b-context-browser="true"
      data-route-b-context-browser-card-free="true"
      data-route-b-context-browser-active={selectedContext.id}
    >
      <div className="border-b border-hairline p-3">
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-context-header="compact-command-rail"
          data-route-b-context-header-card-free="true"
          data-route-b-context-header-active-label="icon-tabs"
          data-route-b-context-header-guidance="popover"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              脈絡瀏覽
            </p>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-context-header-summary="true"
            >
              只讀脈絡・五類切換・不寫 CRM
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1" data-route-b-context-header-actions="icon-rail">
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="舞台脈絡說明"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-context-guidance-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-context-guidance-popover="true"
                data-route-b-context-guidance-popover-card-free="true"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Context Scope
                </p>
                <p className="mt-2 text-sm font-semibold text-ink">{selectedContext.label}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {selectedContext.summary}
                </p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  舞台脈絡只供顧問檢視與切換，不呼叫 AI、不寫入 CRM 確認事實。
                </p>
              </PopoverContent>
            </Popover>
            <div
              className="flex items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
              role="tablist"
              aria-label="舞台脈絡分類"
              data-route-b-context-tabs="icon-rail"
              data-route-b-context-tabs-card-free="true"
            >
              {contexts.map((context) => (
                <Tooltip key={context.id}>
                  <TooltipTrigger
                    aria-label={context.label}
                    aria-selected={selectedContext.id === context.id}
                    className={cn(
                      "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selectedContext.id === context.id
                        ? "bg-ink text-paper"
                        : "text-muted-foreground hover:text-ink",
                    )}
                    onClick={() => setActiveContext(context.id)}
                    role="tab"
                    type="button"
                    data-route-b-context-tab-card-free="true"
                  >
                    {context.icon}
                  </TooltipTrigger>
                  <TooltipContent>{context.label}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="p-3" data-route-b-context-view={selectedContext.id}>
        {selectedContext.id === "guard" ? (
          <RouteBProviderGuardStrip provider={provider} snapshot={snapshot} />
        ) : (
          <RouteBContextListView
            items={selectedContext.items ?? []}
            label={selectedContext.label}
          />
        )}
      </div>
    </section>
  );
}

function RouteBContextListView({ items, label }: { items: string[]; label: string }) {
  if (!items.length) {
    return (
      <div className="border-y border-dashed border-hairline bg-paper/40 py-6 text-center text-sm leading-6 text-muted-foreground">
        {label}目前沒有資料。
      </div>
    );
  }

  return (
    <div className="divide-y divide-hairline border-y border-hairline">
      {items.map((item, index) => (
        <article key={`${label}-${index}`} className="grid gap-2 py-3 sm:grid-cols-[7rem_1fr] sm:gap-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {label} {index + 1}
          </p>
          <p className="min-w-0 text-sm leading-6 text-muted-foreground">{item}</p>
        </article>
      ))}
    </div>
  );
}

function RouteBProviderGuardStrip({
  provider,
  snapshot,
}: {
  provider: RouteBSessionSnapshot["session"]["provider"];
  snapshot: RouteBSessionSnapshot;
}) {
  return (
    <section
      className="border-y border-hairline bg-background py-2"
      data-route-b-advanced-provider-strip="true"
      data-route-b-advanced-provider-strip-card-free="true"
      data-route-b-advanced-provider-proof-fields="popover"
      data-route-b-advanced-provider-strip-mode="single-proof-rail"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2" data-route-b-advanced-provider-summary="true">
          <span
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground"
            aria-hidden="true"
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p
              className="truncate text-sm font-semibold text-ink"
              data-route-b-advanced-provider-summary-title="compact"
            >
              保護中・不寫 CRM・需紀錄
            </p>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-advanced-provider-summary-copy="compact"
            >
              回覆證明收在圖示內；舞台狀態不寫回 CRM。
            </p>
          </div>
        </div>
        <div
          className="flex shrink-0 items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
          data-route-b-advanced-provider-actions="icon-rail"
        >
          <Popover>
            <PopoverTrigger
              type="button"
              aria-label="回覆保護細節"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-route-b-advanced-provider-proof-trigger="true"
            >
              <Info className="h-4 w-4" />
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
              data-route-b-advanced-provider-proof-popover="true"
              data-route-b-advanced-provider-proof-card-free="true"
            >
              <div className="space-y-3">
                <div
                  className="border-y border-hairline bg-background py-2"
                  data-route-b-advanced-provider-proof-header="proof-rail"
                  data-route-b-advanced-provider-proof-header-card-free="true"
                >
                  <h4 className="text-sm font-semibold text-ink">回覆保護細節</h4>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    進階面板・保護中・需回覆紀錄
                  </p>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  角色回覆仍在保護模式；必須先完成回覆紀錄證明。
                </p>
                <div
                  className="grid gap-2 text-xs text-muted-foreground"
                  data-route-b-advanced-provider-proof="true"
                  data-route-b-advanced-provider-proof-copy="advisor"
                  data-provider-call-attempted={String(provider.callAttempted)}
                  data-ai-usage-log-written={String(provider.usageLogWritten)}
                  data-owner-only-read={String(snapshot.visibilityProof.ownerOnlyRead)}
                  data-scoped-turn-columns-persisted={String(snapshot.visibilityProof.scopedTurnColumnsPersisted)}
                  data-stores-provider-body={String(provider.storesProviderBody)}
                  data-route-b-advanced-provider-usage-log-required-for={provider.usageLogRequiredFor.join(",")}
                >
                  <ContextLine label="角色回覆" value={provider.callsEnabled ? "已開啟" : "保護中"} />
                  <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(provider.callAttempted)} />
                  <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(provider.usageLogWritten)} />
                  <ContextLine label="使用者可讀" value={routeBProviderVisibilityLabel(snapshot.visibilityProof.ownerOnlyRead)} />
                  <ContextLine label="回合欄位隔離" value={routeBProviderScopedColumnsLabel(snapshot.visibilityProof.scopedTurnColumnsPersisted)} />
                  <ContextLine label="AI 內容保留" value={routeBProviderBodyRetentionLabel(provider.storesProviderBody)} />
                  <ContextLine label="需紀錄的 AI 動作" value={routeBProviderUsageLogRoleListLabel(provider.usageLogRequiredFor)} />
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </section>
  );
}

function RouteBObserveModeStrip({ provider }: { provider: RouteBSessionSnapshot["session"]["provider"] }) {
  return (
    <div
      className="mx-auto max-w-3xl py-1"
      data-route-b-observe-strip="true"
      data-route-b-observe-row="true"
      data-route-b-observe-card-free="true"
      data-route-b-observe-surface="inline-flow"
      data-provider-call-attempted={String(provider.callAttempted)}
      data-ai-usage-log-written={String(provider.usageLogWritten)}
      data-writes-confirmed-crm-fact="false"
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
          <Eye className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground"
            data-route-b-observe-metadata="true"
            data-route-b-observe-summary="true"
          >
            <span className="font-medium text-ink">觀察回合</span>
            <span>導演預覽</span>
            <span
              data-route-b-observe-provider-copy="advisor"
              data-route-b-observe-provider-enabled={String(provider.callsEnabled)}
            >
              {provider.callsEnabled ? "AI 回覆已開啟" : "AI 回覆保護中"}
            </span>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            旁觀角色互動，下一步由預覽 popover 管理。
          </p>
        </div>
        <Popover>
          <PopoverTrigger
            type="button"
            aria-label="觀察模式邊界"
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-route-b-observe-info-trigger="true"
          >
            <Info className="h-3.5 w-3.5" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[min(320px,calc(100vw-2rem))] border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
            data-route-b-observe-info-popover="true"
            style={{ backgroundColor: "var(--popover)", opacity: 1 }}
          >
            <div
              className="grid gap-2 text-[11px] text-muted-foreground"
              data-route-b-observe-boundary-rail="true"
              data-route-b-observe-boundary-copy="advisor"
              data-provider-call-attempted={String(provider.callAttempted)}
              data-ai-usage-log-written={String(provider.usageLogWritten)}
              data-writes-confirmed-crm-fact="false"
            >
              <p className="text-sm font-semibold text-ink">觀察模式</p>
              <p className="text-xs leading-5">
                由導演挑選下一位發言者，顧問只旁觀舞台節奏；完成 AI 回覆證明前不生成角色台詞。
              </p>
              <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(provider.callAttempted)} />
              <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(provider.usageLogWritten)} />
              <ContextLine label="寫入 CRM 事實" value="不寫入" />
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

function RouteBGameChatHud({
  latestTurn,
  onStageLaneChange,
  privateFocusCharacterId,
  snapshot,
  stageLane,
  stageMode,
}: {
  latestTurn: RouteBSessionSnapshot["turns"][number] | undefined;
  onStageLaneChange: (lane: "GROUP" | "PRIVATE") => void;
  privateFocusCharacterId: string | null;
  snapshot: RouteBSessionSnapshot;
  stageLane: "GROUP" | "PRIVATE";
  stageMode: RouteBStageMode;
}) {
  const modeLabel =
    stageMode === "COMMENT" ? "情境注記" : stageMode === "OBSERVE" ? "觀察回合" : "遊戲對話";
  const laneLabel = stageLane === "GROUP" ? "群聊" : "私聊";
  const laneDescription = stageLane === "GROUP" ? "所有角色可見" : "只對指定角色可見";
  const focusName =
    routeBCharacterDisplayName(snapshot, privateFocusCharacterId ?? latestTurn?.addresseeRouteBCharacterId ?? undefined) ??
    routeBCharacterDisplayName(snapshot, latestTurn?.speakerRouteBCharacterId ?? undefined) ??
    snapshot.characters.find((character) => character.isFocus)?.displayName ??
    "未選定";
  const latestActor =
    routeBCharacterDisplayName(snapshot, latestTurn?.speakerRouteBCharacterId ?? undefined) ??
    (latestTurn?.role === "ADVISOR" || latestTurn?.role === "AGENT"
      ? "顧問"
      : latestTurn?.role === "DIRECTOR" || latestTurn?.role === "SYSTEM"
        ? "導演"
        : latestTurn?.role === "NARRATOR"
          ? "旁白"
          : "尚未開始");

  return (
    <div
      className="border-b border-hairline bg-background px-4 py-2"
      data-route-b-game-chat-hud="true"
      data-route-b-game-chat-hud-card-free="true"
      data-route-b-stage-mode={stageMode}
      data-route-b-game-chat-hud-proof-fields="popover"
      data-provider-call-attempted="false"
      data-ai-usage-log-written="false"
      data-writes-confirmed-crm-fact="false"
    >
      <div className="grid gap-2">
        <div
          className="flex min-w-0 flex-wrap items-center gap-2"
          data-route-b-game-chat-hud-summary-rail="true"
          data-route-b-stage-lane-summary-rail="hud"
          data-route-b-stage-lane-summary-card-free="true"
          data-route-b-stage-lane-summary={stageLane.toLowerCase()}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-ink">
            {stageLane === "GROUP" ? <MessageSquare className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          </span>
          <p className="min-w-[12rem] flex-1 truncate text-xs text-muted-foreground">
            <span className="font-semibold text-ink">{laneLabel}</span>・{laneDescription}・{modeLabel}・聚焦 {focusName}・最新 {latestActor}
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <div
              className="inline-flex items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
              role="group"
              aria-label="切換群聊／私聊"
              data-route-b-stage-lane-tabs="true"
              data-route-b-stage-lane-tabs-card-free="true"
              data-route-b-stage-lane-tabs-surface="icon-rail"
            >
              <RouteBModeIconButton
                active={stageLane === "GROUP"}
                icon={<MessageSquare className="h-4 w-4" />}
                label="群聊"
                onClick={() => onStageLaneChange("GROUP")}
              />
              <RouteBModeIconButton
                active={stageLane === "PRIVATE"}
                icon={<ShieldCheck className="h-4 w-4" />}
                label="私聊"
                onClick={() => onStageLaneChange("PRIVATE")}
              />
            </div>
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="聊天邊界證明"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-game-chat-hud-info-trigger="true"
                data-route-b-game-chat-hud-boundary-proof-trigger="true"
              >
                <Info className="h-3.5 w-3.5" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-game-chat-hud-boundary-proof-popover="true"
                data-route-b-game-chat-hud-boundary-proof-popover-card-free="true"
              >
                <div className="space-y-3">
                  <div
                    className="border-y border-hairline bg-background py-2"
                    data-route-b-game-chat-hud-boundary-header="proof-rail"
                    data-route-b-game-chat-hud-boundary-header-card-free="true"
                  >
                    <h4 className="text-sm font-semibold text-ink">聊天邊界證明</h4>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      演練回合台・不呼叫 AI・不寫 CRM
                    </p>
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    注記只標記情境與待確認狀態；角色 AI 回覆需等回覆紀錄證明。
                  </p>
                  <div
                    className="grid gap-2 text-xs text-muted-foreground"
                    data-route-b-game-chat-hud-boundary-proof="true"
                    data-route-b-game-chat-hud-boundary-proof-copy="advisor"
                    data-provider-call-attempted={String(snapshot.session.provider.callAttempted)}
                    data-ai-usage-log-written={String(snapshot.session.provider.usageLogWritten)}
                    data-writes-confirmed-crm-fact="false"
                  >
                    <ContextLine label="角色回覆" value={snapshot.session.provider.callsEnabled ? "已開啟" : "保護中"} />
                    <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(snapshot.session.provider.callAttempted)} />
                    <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(snapshot.session.provider.usageLogWritten)} />
                    <ContextLine label="寫入 CRM 事實" value="不寫入" />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <RouteBInlineMetricRail
          metrics={[
            { label: "回合", value: snapshot.turns.length },
            { label: "角色", value: snapshot.characters.length },
            { label: "狀態提案", value: snapshot.scene.statePatchCount },
          ]}
        />
      </div>
    </div>
  );
}

function RouteBAdvisorComposer({
  addresseeRouteBCharacterId,
  onAddresseeRouteBCharacterIdChange,
  onAdvisorTurnCommitted,
  onSnapshotUpdate,
  onStatePatchTargetRouteBCharacterIdChange,
  onVisibilityScopeChange,
  snapshot,
  statePatchTargetRouteBCharacterId,
  visibilityScope,
}: {
  addresseeRouteBCharacterId: string;
  onAddresseeRouteBCharacterIdChange: (value: string) => void;
  onAdvisorTurnCommitted?: () => void;
  onSnapshotUpdate: (snapshot: RouteBSessionSnapshot) => void;
  onStatePatchTargetRouteBCharacterIdChange: (value: string) => void;
  onVisibilityScopeChange: (value: "GROUP" | "PRIVATE") => void;
  snapshot: RouteBSessionSnapshot;
  statePatchTargetRouteBCharacterId: string;
  visibilityScope: "GROUP" | "PRIVATE";
}) {
  const defaultCharacterId = snapshot.characters[0]?.routeBCharacterId ?? "";
  const [content, setContent] = useState("");
  const [statePatchSummary, setStatePatchSummary] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedAddresseeId = addresseeRouteBCharacterId || defaultCharacterId;
  const selectedStatePatchTargetId = statePatchTargetRouteBCharacterId || selectedAddresseeId || defaultCharacterId;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedContent = content.trim();
    const trimmedStatePatchSummary = statePatchSummary.trim();

    if (!trimmedContent || !defaultCharacterId || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/turns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmedContent,
          visibilityScope,
          addresseeRouteBCharacterId: visibilityScope === "PRIVATE" ? selectedAddresseeId : undefined,
          statePatch: trimmedStatePatchSummary
            ? {
                targetRouteBCharacterId: selectedStatePatchTargetId,
                summary: trimmedStatePatchSummary,
              }
            : undefined,
        }),
      });

      const payload = (await response.json().catch(() => null)) as RouteBSessionSnapshot | { error?: string; message?: string } | null;

      if (!response.ok || !payload || !("session" in payload)) {
        const message = payload && "message" in payload && payload.message ? payload.message : "顧問互動寫入失敗。";
        throw new Error(message);
      }

      onSnapshotUpdate(payload);
      onAdvisorTurnCommitted?.();
      setContent("");
      setStatePatchSummary("");
      toast.success("已寫入舞台");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "顧問互動寫入失敗。");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl py-1"
      data-route-b-advisor-composer="true"
      data-route-b-advisor-composer-card-free="true"
      data-route-b-advisor-composer-surface="inline-flow"
    >
      <div className="flex items-start gap-2" data-route-b-advisor-input-row="true">
        <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-ink">
          <MessageSquare className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground"
            data-route-b-advisor-summary-rail="true"
          >
            <span className="font-medium text-ink">顧問發話</span>
            <span>{visibilityScope === "PRIVATE" ? `私聊：${routeBCharacterDisplayName(snapshot, selectedAddresseeId) ?? "未選定"}` : "群聊"}</span>
            <span>狀態對象：{routeBCharacterDisplayName(snapshot, selectedStatePatchTargetId) ?? "未選定"}</span>
            {statePatchSummary.trim() ? <span>含待確認狀態筆記</span> : null}
          </div>
          <Textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="輸入顧問要放進群聊或私聊的訊息"
            className="min-h-14 resize-y rounded-none border-0 bg-transparent px-0 py-1 text-sm leading-6 shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring disabled:bg-transparent dark:bg-transparent dark:disabled:bg-transparent"
            disabled={isSubmitting}
            aria-label="顧問訊息"
            data-route-b-advisor-input="true"
          />
        </div>
        <RouteBAdvisorComposerSettingsPopover
          addresseeRouteBCharacterId={selectedAddresseeId}
          onAddresseeRouteBCharacterIdChange={onAddresseeRouteBCharacterIdChange}
          onStatePatchSummaryChange={setStatePatchSummary}
          onStatePatchTargetRouteBCharacterIdChange={onStatePatchTargetRouteBCharacterIdChange}
          onVisibilityScopeChange={onVisibilityScopeChange}
          snapshot={snapshot}
          statePatchSummary={statePatchSummary}
          statePatchTargetRouteBCharacterId={selectedStatePatchTargetId}
          visibilityScope={visibilityScope}
        />
        <Button
          type="submit"
          variant="mono"
          className="mt-1 h-10 w-10 shrink-0 rounded-full p-0"
          disabled={!content.trim() || !defaultCharacterId || isSubmitting}
          aria-label="寫入顧問互動"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span className="sr-only">寫入舞台</span>
        </Button>
      </div>
    </form>
  );
}

function RouteBCharacterSelectorRows({
  ariaLabel,
  characters,
  icon,
  idDataAttribute,
  listDataAttribute,
  listDataAttributes,
  onSelect,
  rowDataAttribute,
  selectedRouteBCharacterId,
}: {
  ariaLabel: string;
  characters: RouteBSessionSnapshot["characters"];
  icon: "note" | "user";
  idDataAttribute: string;
  listDataAttribute: string;
  listDataAttributes?: Record<string, string | undefined>;
  onSelect: (routeBCharacterId: string) => void;
  rowDataAttribute: string;
  selectedRouteBCharacterId: string;
}) {
  const Icon = icon === "note" ? StickyNote : UserRound;

  return (
    <div
      className="divide-y divide-hairline border-y border-hairline"
      role="group"
      aria-label={ariaLabel}
      data-route-b-character-selector-rows-card-free="true"
      data-route-b-character-selector-rows-surface="row-list"
      {...{ [listDataAttribute]: "true", ...listDataAttributes }}
    >
      {characters.map((character) => {
        const isSelected = selectedRouteBCharacterId === character.routeBCharacterId;

        return (
          <button
            key={character.id}
            type="button"
            aria-pressed={isSelected}
            className={cn(
              "flex w-full min-w-0 items-center gap-2 px-1 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              isSelected ? "bg-ink text-paper hover:text-paper" : "text-muted-foreground hover:text-ink",
            )}
            data-route-b-character-selector-row="true"
            {...{ [rowDataAttribute]: "true", [idDataAttribute]: character.routeBCharacterId }}
            onClick={() => onSelect(character.routeBCharacterId)}
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                isSelected ? "border-paper/20 bg-paper/10 text-paper" : "border-hairline bg-background text-muted-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-sm font-semibold", isSelected ? "text-paper" : "text-ink")}>
                {character.displayName}
              </span>
              <span className={cn("mt-0.5 block truncate text-xs font-normal", isSelected ? "text-paper/70" : "text-muted-foreground")}>
                {ROUTE_B_ROLE_LABEL[character.role] ?? character.role}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RouteBAdvisorComposerSettingsPopover({
  addresseeRouteBCharacterId,
  onAddresseeRouteBCharacterIdChange,
  onStatePatchSummaryChange,
  onStatePatchTargetRouteBCharacterIdChange,
  onVisibilityScopeChange,
  snapshot,
  statePatchSummary,
  statePatchTargetRouteBCharacterId,
  visibilityScope,
}: {
  addresseeRouteBCharacterId: string;
  onAddresseeRouteBCharacterIdChange: (value: string) => void;
  onStatePatchSummaryChange: (value: string) => void;
  onStatePatchTargetRouteBCharacterIdChange: (value: string) => void;
  onVisibilityScopeChange: (value: "GROUP" | "PRIVATE") => void;
  snapshot: RouteBSessionSnapshot;
  statePatchSummary: string;
  statePatchTargetRouteBCharacterId: string;
  visibilityScope: "GROUP" | "PRIVATE";
}) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="發話設定"
        data-route-b-composer-settings-trigger="advisor"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[min(70vh,540px)] w-[min(360px,calc(100vw-2rem))] overflow-y-auto rounded-none border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
        data-route-b-composer-settings="advisor"
        data-route-b-composer-settings-card-free="true"
        data-route-b-advisor-settings-card-free="true"
        style={{ backgroundColor: "var(--popover)", opacity: 1 }}
      >
        <div className="space-y-3">
          <div
            className="border-y border-hairline bg-background py-2"
            data-route-b-advisor-settings-header="compact-rail"
            data-route-b-advisor-settings-header-card-free="true"
          >
            <h3 className="text-sm font-semibold text-ink">發話設定</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              範圍、私聊對象與待確認狀態都在這裡設定，主舞台只保留輸入節奏。
            </p>
          </div>

          <div className="grid gap-1 border-b border-hairline pb-3 text-xs font-medium text-muted-foreground">
            <span>發話範圍</span>
            <div
              className="inline-grid grid-cols-2 border-y border-hairline bg-background px-1 py-0.5"
              role="group"
              aria-label="選擇發話範圍"
              data-route-b-advisor-scope-tabs="true"
              data-route-b-advisor-scope-tabs-card-free="true"
              data-route-b-advisor-scope-tabs-surface="icon-rail"
            >
              {[
                { value: "GROUP", label: "群聊", icon: <MessageSquare className="h-3.5 w-3.5" /> },
                { value: "PRIVATE", label: "私聊", icon: <ShieldCheck className="h-3.5 w-3.5" /> },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={visibilityScope === option.value}
                  className={cn(
                    "inline-flex h-8 items-center justify-center gap-1.5 border-r border-hairline px-3 text-xs font-semibold transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    visibilityScope === option.value ? "bg-ink text-paper" : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                  )}
                  data-route-b-advisor-scope-tab={option.value.toLowerCase()}
                  data-route-b-advisor-scope-tab-card-free="true"
                  onClick={() => onVisibilityScopeChange(option.value as "GROUP" | "PRIVATE")}
                >
                  {option.icon}
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          {visibilityScope === "PRIVATE" ? (
            <div className="grid gap-1 border-b border-hairline pb-3 text-xs font-medium text-muted-foreground">
              <span>私聊對象</span>
              <RouteBCharacterSelectorRows
                ariaLabel="選擇私聊對象"
                characters={snapshot.characters}
                icon="user"
                idDataAttribute="data-route-b-advisor-addressee-id"
                listDataAttribute="data-route-b-advisor-addressee-row-list"
                rowDataAttribute="data-route-b-advisor-addressee-row"
                selectedRouteBCharacterId={addresseeRouteBCharacterId}
                onSelect={(routeBCharacterId) => {
                  onAddresseeRouteBCharacterIdChange(routeBCharacterId);
                  onStatePatchTargetRouteBCharacterIdChange(routeBCharacterId);
                }}
              />
            </div>
          ) : null}

          <div className="grid gap-1 text-xs font-medium text-muted-foreground">
            <span>狀態對象</span>
            <RouteBCharacterSelectorRows
              ariaLabel="選擇狀態更新對象"
              characters={snapshot.characters}
              icon="note"
              idDataAttribute="data-route-b-advisor-state-target-id"
              listDataAttribute="data-route-b-advisor-state-target-row-list"
              rowDataAttribute="data-route-b-advisor-state-target-row"
              selectedRouteBCharacterId={statePatchTargetRouteBCharacterId}
              onSelect={onStatePatchTargetRouteBCharacterIdChange}
            />
          </div>

          <Textarea
            value={statePatchSummary}
            onChange={(event) => onStatePatchSummaryChange(event.target.value)}
            placeholder="新增待確認狀態筆記；留空則只寫入對話"
            className="min-h-20 resize-y rounded-none border-x-0 border-y border-hairline bg-transparent text-sm leading-6 shadow-none focus-visible:ring-ring"
            aria-label="待確認狀態筆記"
            data-route-b-advisor-state-note-card-free="true"
          />

          <div
            className="grid gap-2 text-[11px] text-muted-foreground"
            data-route-b-advisor-settings-boundary-copy="advisor"
            data-requires-confirmation="true"
            data-writes-confirmed-crm-fact="false"
          >
            <ContextLine label="需顧問確認" value="需要" />
            <ContextLine label="寫入 CRM 事實" value="不寫入" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBCommentComposer({
  addresseeRouteBCharacterId,
  onAddresseeRouteBCharacterIdChange,
  onSnapshotUpdate,
  onStatePatchTargetRouteBCharacterIdChange,
  onVisibilityScopeChange,
  snapshot,
  statePatchTargetRouteBCharacterId,
  visibilityScope,
}: {
  addresseeRouteBCharacterId: string;
  onAddresseeRouteBCharacterIdChange: (value: string) => void;
  onSnapshotUpdate: (snapshot: RouteBSessionSnapshot) => void;
  onStatePatchTargetRouteBCharacterIdChange: (value: string) => void;
  onVisibilityScopeChange: (value: "GROUP" | "PRIVATE") => void;
  snapshot: RouteBSessionSnapshot;
  statePatchTargetRouteBCharacterId: string;
  visibilityScope: "GROUP" | "PRIVATE";
}) {
  const defaultCharacterId = snapshot.characters[0]?.routeBCharacterId ?? "";
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedAddresseeId = addresseeRouteBCharacterId || defaultCharacterId;
  const selectedStatePatchTargetId = statePatchTargetRouteBCharacterId || selectedAddresseeId || defaultCharacterId;
  const trimmedComment = comment.trim();
  const persistedComment = `${ROUTE_B_COMMENT_PREFIX} ${trimmedComment}`;
  const isCommentTooLong = persistedComment.length > 500;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!trimmedComment || trimmedComment.length < 3 || isCommentTooLong || !defaultCharacterId || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/theater/route-b/sessions/${encodeURIComponent(snapshot.session.id)}/turns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: persistedComment,
          visibilityScope,
          addresseeRouteBCharacterId: visibilityScope === "PRIVATE" ? selectedAddresseeId : undefined,
          statePatch: {
            targetRouteBCharacterId: selectedStatePatchTargetId,
            summary: persistedComment,
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as RouteBSessionSnapshot | { error?: string; message?: string } | null;

      if (!response.ok || !payload || !("session" in payload)) {
        const message = payload && "message" in payload && payload.message ? payload.message : "情境注記保存失敗。";
        throw new Error(message);
      }

      onSnapshotUpdate(payload);
      setComment("");
      toast.success("已保存情境注記");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "情境注記保存失敗。");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl py-1"
      data-route-b-comment-mode="true"
      data-route-b-comment-card-free="true"
      data-route-b-comment-surface="inline-flow"
      data-route-b-comment-annotation-strip="true"
      data-route-b-comment-visibility={visibilityScope.toLowerCase()}
      data-provider-call-attempted="false"
      data-ai-usage-log-written="false"
      data-writes-confirmed-crm-fact="false"
    >
      <div className="flex items-start gap-2" data-route-b-comment-input-row="true">
        <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-ink">
          <StickyNote className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground"
            data-route-b-comment-metadata="true"
            data-route-b-comment-summary-rail="true"
          >
            <span className="font-medium text-ink">情境注記</span>
            <span>
              {visibilityScope === "PRIVATE"
                ? `私聊：${routeBCharacterDisplayName(snapshot, selectedAddresseeId) ?? "未選定"}`
                : "群聊"}
            </span>
            <span>狀態對象：{routeBCharacterDisplayName(snapshot, selectedStatePatchTargetId) ?? "未選定"}</span>
            <span className={cn("ml-auto tabular-nums", isCommentTooLong && "text-destructive")} data-route-b-comment-char-count="true">
              {persistedComment.length}/500
            </span>
          </div>
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="注記此刻情境、顧問觀察或稍後要追問的線索"
            maxLength={480}
            className="block min-h-14 w-full resize-y border-0 bg-transparent px-0 py-1 text-sm leading-6 text-ink outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            disabled={isSubmitting}
            aria-label="情境注記"
            data-route-b-comment-input="true"
          />
        </div>
        <RouteBCommentComposerSettingsPopover
          addresseeRouteBCharacterId={selectedAddresseeId}
          onAddresseeRouteBCharacterIdChange={onAddresseeRouteBCharacterIdChange}
          onStatePatchTargetRouteBCharacterIdChange={onStatePatchTargetRouteBCharacterIdChange}
          onVisibilityScopeChange={onVisibilityScopeChange}
          snapshot={snapshot}
          statePatchTargetRouteBCharacterId={selectedStatePatchTargetId}
          visibilityScope={visibilityScope}
        />
        <Button
          type="submit"
          variant="mono"
          className="mt-1 h-10 w-10 shrink-0 rounded-full p-0"
          disabled={!trimmedComment || trimmedComment.length < 3 || isCommentTooLong || !defaultCharacterId || isSubmitting}
          aria-label="保存情境注記"
          data-route-b-comment-submit="true"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <StickyNote className="h-4 w-4" />}
          <span className="sr-only">保存注記</span>
        </Button>
      </div>
    </form>
  );
}

function RouteBCommentComposerSettingsPopover({
  addresseeRouteBCharacterId,
  onAddresseeRouteBCharacterIdChange,
  onStatePatchTargetRouteBCharacterIdChange,
  onVisibilityScopeChange,
  snapshot,
  statePatchTargetRouteBCharacterId,
  visibilityScope,
}: {
  addresseeRouteBCharacterId: string;
  onAddresseeRouteBCharacterIdChange: (value: string) => void;
  onStatePatchTargetRouteBCharacterIdChange: (value: string) => void;
  onVisibilityScopeChange: (value: "GROUP" | "PRIVATE") => void;
  snapshot: RouteBSessionSnapshot;
  statePatchTargetRouteBCharacterId: string;
  visibilityScope: "GROUP" | "PRIVATE";
}) {
  const firstCharacterId = snapshot.characters[0]?.routeBCharacterId ?? "";
  const selectedTargetId =
    (visibilityScope === "PRIVATE" ? addresseeRouteBCharacterId : statePatchTargetRouteBCharacterId) ||
    statePatchTargetRouteBCharacterId ||
    addresseeRouteBCharacterId ||
    firstCharacterId;

  const handleScopeChange = (nextScope: "GROUP" | "PRIVATE") => {
    onVisibilityScopeChange(nextScope);

    if (nextScope === "PRIVATE") {
      const targetId = selectedTargetId || firstCharacterId;
      if (targetId) {
        onAddresseeRouteBCharacterIdChange(targetId);
        onStatePatchTargetRouteBCharacterIdChange(targetId);
      }
    }
  };

  const handleTargetChange = (value: string) => {
    onStatePatchTargetRouteBCharacterIdChange(value);
    if (visibilityScope === "PRIVATE") onAddresseeRouteBCharacterIdChange(value);
  };

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="注記設定"
        data-route-b-composer-settings-trigger="comment"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[min(70vh,540px)] w-[min(360px,calc(100vw-2rem))] overflow-y-auto rounded-none border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
        data-route-b-composer-settings="comment"
        data-route-b-composer-settings-card-free="true"
        data-route-b-comment-settings-card-free="true"
        style={{ backgroundColor: "var(--popover)", opacity: 1 }}
      >
        <div className="space-y-3" data-route-b-comment-settings-row-list="true">
          <div
            className="border-y border-hairline bg-background py-2"
            data-route-b-comment-settings-header="compact-rail"
            data-route-b-comment-settings-header-card-free="true"
          >
            <h3 className="text-sm font-semibold text-ink">注記設定</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              注記模式只保存情境與待確認狀態，不觸發外部 AI、不寫 CRM 確認事實。
            </p>
          </div>

          <div className="grid gap-1 border-b border-hairline pb-3 text-xs font-medium text-muted-foreground">
            <span>注記範圍</span>
            <div
              className="inline-grid grid-cols-2 border-y border-hairline bg-background px-1 py-0.5"
              role="group"
              aria-label="選擇注記範圍"
              data-route-b-comment-scope-tabs="true"
              data-route-b-comment-scope-tabs-card-free="true"
              data-route-b-comment-scope-tabs-surface="icon-rail"
            >
              {[
                { value: "GROUP", label: "群聊", icon: <MessageSquare className="h-3.5 w-3.5" /> },
                { value: "PRIVATE", label: "指定人物", icon: <UserRound className="h-3.5 w-3.5" /> },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={visibilityScope === option.value}
                  className={cn(
                    "inline-flex h-8 items-center justify-center gap-1.5 border-r border-hairline px-3 text-xs font-semibold transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    visibilityScope === option.value ? "bg-ink text-paper" : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                  )}
                  data-route-b-comment-scope-tab={option.value.toLowerCase()}
                  data-route-b-comment-scope-tab-card-free="true"
                  onClick={() => handleScopeChange(option.value as "GROUP" | "PRIVATE")}
                >
                  {option.icon}
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-1 border-b border-hairline pb-3 text-xs font-medium text-muted-foreground">
            <span>{visibilityScope === "PRIVATE" ? "指定人物" : "注記對象"}</span>
            <RouteBCharacterSelectorRows
              ariaLabel={visibilityScope === "PRIVATE" ? "選擇注記指定人物" : "選擇注記對象"}
              characters={snapshot.characters}
              icon="user"
              idDataAttribute="data-route-b-comment-target-id"
              listDataAttribute="data-route-b-comment-target-row-list"
              listDataAttributes={{ "data-route-b-comment-private-target-row-list": visibilityScope === "PRIVATE" ? "true" : undefined }}
              rowDataAttribute="data-route-b-comment-target-row"
              selectedRouteBCharacterId={selectedTargetId}
              onSelect={handleTargetChange}
            />
          </div>

          <div
            className="grid gap-2 text-[11px] text-muted-foreground"
            data-route-b-comment-settings-boundary="true"
            data-route-b-comment-settings-boundary-copy="advisor"
            data-requires-confirmation="true"
            data-writes-confirmed-crm-fact="false"
          >
            <ContextLine label="需顧問確認" value="需要" />
            <ContextLine label="寫入 CRM 事實" value="不寫入" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBCommentModeBoundaryPopover() {
  return (
    <Popover>
      <div className="flex items-center gap-2" data-route-b-comment-mode-actions="boundary-only">
        <PopoverTrigger
          type="button"
          aria-label="注記 AI 回覆邊界"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-route-b-comment-provider-guard="true"
          data-route-b-comment-provider-guard-trigger="true"
          data-route-b-composer-action="comment-boundary"
          data-provider-call-attempted="false"
          data-ai-usage-log-written="false"
          data-writes-confirmed-crm-fact="false"
        >
          <ShieldCheck className="h-4 w-4" />
        </PopoverTrigger>
      </div>
      <PopoverContent
        align="end"
        className="w-[min(320px,calc(100vw-2rem))] rounded-none border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
        data-route-b-comment-provider-guard-popover="true"
        data-route-b-comment-provider-guard-popover-card-free="true"
        style={{ backgroundColor: "var(--popover)", opacity: 1 }}
      >
        <div
          className="grid gap-2 text-[11px] text-muted-foreground"
          data-route-b-comment-provider-guard-boundary-copy="advisor"
          data-route-b-comment-provider-guard-fields="popover"
          data-provider-call-attempted="false"
          data-ai-usage-log-written="false"
          data-requires-confirmation="true"
          data-writes-confirmed-crm-fact="false"
        >
          <div
            className="border-y border-hairline bg-background py-2"
            data-route-b-comment-provider-guard-header="proof-rail"
            data-route-b-comment-provider-guard-header-card-free="true"
          >
            <p className="text-sm font-semibold text-ink">注記邊界證明</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              情境注記・不呼叫 AI・不寫 CRM
            </p>
          </div>
          <ContextLine label="AI 呼叫嘗試" value="未嘗試" />
          <ContextLine label="回覆紀錄" value="未寫入" />
          <ContextLine label="需顧問確認" value="需要" />
          <ContextLine label="寫入 CRM 事實" value="不寫入" />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RouteBReviewBrowser({
  complianceError,
  complianceIntake,
  complianceOnRefresh,
  complianceStatus,
  error,
  onGenerate,
  onRefresh,
  review,
  status,
}: {
  complianceError: string | null;
  complianceIntake: RouteBComplianceReviewIntake | null;
  complianceOnRefresh: () => Promise<void>;
  complianceStatus: RouteBComplianceReviewIntakeStatus;
  error: string | null;
  onGenerate: () => Promise<void>;
  onRefresh: () => Promise<void>;
  review: TheaterRouteBFeedbackReview | null;
  status: RouteBFeedbackReviewStatus;
}) {
  const [activeReview, setActiveReview] = useState<RouteBReviewMode>("feedback");
  const views: Array<{
    id: RouteBReviewMode;
    icon: React.ReactNode;
    label: string;
    summary: string;
  }> = [
    {
      id: "feedback",
      icon: <Trophy className="h-4 w-4" />,
      label: "五視角回顧",
      summary: review ? `${review.sections.length} 個視角` : routeBReviewStatusText(status),
    },
    {
      id: "compliance",
      icon: <ShieldCheck className="h-4 w-4" />,
      label: "待審閱候選",
      summary: complianceIntake ? `${complianceIntake.candidateCount} 個候選` : routeBReviewStatusText(complianceStatus),
    },
  ];
  const selectedView = views.find((view) => view.id === activeReview) ?? views[0];

  return (
    <section
      className="border-y border-hairline bg-background"
      data-route-b-review-browser="true"
      data-route-b-review-browser-card-free="true"
      data-route-b-review-browser-active={selectedView.id}
    >
      <div className="border-b border-hairline p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              回顧工作台
            </p>
            <h3 className="mt-1 text-sm font-semibold text-ink">{selectedView.label}</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{selectedView.summary}</p>
          </div>
          <div
            className="inline-grid shrink-0 grid-cols-2 border-y border-hairline bg-background px-1 py-0.5"
            role="tablist"
            aria-label="質化回顧分類"
            data-route-b-review-tabs="true"
            data-route-b-review-tabs-card-free="true"
            data-route-b-review-tabs-surface="icon-rail"
          >
            {views.map((view) => (
              <Tooltip key={view.id}>
                <TooltipTrigger
                  aria-label={view.label}
                  aria-selected={selectedView.id === view.id}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center border-r border-hairline transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selectedView.id === view.id
                      ? "bg-ink text-paper"
                      : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                  )}
                  data-route-b-review-tab={view.id}
                  data-route-b-review-tab-active={String(selectedView.id === view.id)}
                  data-route-b-review-tab-card-free="true"
                  onClick={() => setActiveReview(view.id)}
                  role="tab"
                  type="button"
                >
                  {view.icon}
                </TooltipTrigger>
                <TooltipContent>{view.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3">
        {selectedView.id === "feedback" ? (
          <RouteBFeedbackReviewPanel
            error={error}
            onGenerate={onGenerate}
            onRefresh={onRefresh}
            review={review}
            status={status}
          />
        ) : (
          <RouteBComplianceReviewIntakePanel
            error={complianceError}
            intake={complianceIntake}
            onRefresh={complianceOnRefresh}
            status={complianceStatus}
          />
        )}
      </div>
    </section>
  );
}

function RouteBFeedbackReviewPanel({
  error,
  onGenerate,
  onRefresh,
  review,
  status,
}: {
  error: string | null;
  onGenerate: () => Promise<void>;
  onRefresh: () => Promise<void>;
  review: TheaterRouteBFeedbackReview | null;
  status: RouteBFeedbackReviewStatus;
}) {
  const isBusy = status === "loading" || status === "generating";
  const redLineNeedsReview = review?.redLineFindings.filter((finding) => finding.status === "NEEDS_REVIEW").length ?? 0;
  const redLineNotApplicable = review?.redLineFindings.filter((finding) => finding.status === "NOT_APPLICABLE").length ?? 0;
  const redLineEscalate = review?.redLineActionState.escalateCount ?? 0;
  const redLineEvidenceNeeded = review?.redLineActionState.evidenceNeededCount ?? 0;
  const edgeShadowGrounding = review?.relationshipEdgeShadowGrounding;
  const familyProfileGrounding = review?.familyProfileGrounding;
  const [activeFeedbackView, setActiveFeedbackView] = useState<RouteBFeedbackBrowserMode>("overview");
  const [activePerspectiveId, setActivePerspectiveId] = useState(review?.sections[0]?.perspectiveId ?? "");
  const [activeRedLineId, setActiveRedLineId] = useState(review?.redLineFindings[0]?.redLineId ?? "");
  const selectedPerspective =
    review?.sections.find((section) => section.perspectiveId === activePerspectiveId) ??
    review?.sections[0] ??
    null;
  const selectedRedLine =
    review?.redLineFindings.find((finding) => finding.redLineId === activeRedLineId) ??
    review?.redLineFindings[0] ??
    null;
  const feedbackViews: Array<{
    id: RouteBFeedbackBrowserMode;
    icon: React.ReactNode;
    label: string;
    summary: string;
  }> = [
    {
      id: "overview",
      icon: <BrainCircuit className="h-4 w-4" />,
      label: "回顧總覽",
      summary: review ? `${review.sections.length} 視角・${review.redLineFindings.length} 紅線` : routeBReviewStatusText(status),
    },
    {
      id: "perspectives",
      icon: <Trophy className="h-4 w-4" />,
      label: "五視角",
      summary: selectedPerspective?.label ?? "等待回顧",
    },
    {
      id: "redLines",
      icon: <CircleAlert className="h-4 w-4" />,
      label: "紅線",
      summary: selectedRedLine?.label ?? "等待紅線",
    },
  ];
  const selectedFeedbackView =
    feedbackViews.find((view) => view.id === activeFeedbackView) ?? feedbackViews[0];

  return (
    <div
      className="space-y-4"
      data-route-b-compliance-review-view="true"
      data-route-b-feedback-inner-browser="true"
      data-route-b-feedback-inner-browser-active={selectedFeedbackView.id}
    >
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-feedback-header="compact-command-rail"
          data-route-b-feedback-header-card-free="true"
          data-route-b-feedback-header-guidance="popover"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              演練回顧
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-ink">五視角回顧</p>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-feedback-header-summary="true"
            >
              質化・無排名・不寫 CRM
            </p>
          </div>
          <div
            className="flex shrink-0 items-center gap-1"
            data-route-b-feedback-header-actions="icon-rail"
          >
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="五視角回顧說明"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-feedback-guidance-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-feedback-guidance-popover="true"
                data-route-b-feedback-guidance-popover-card-free="true"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Review Boundary
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  質化回顧、無總分排名；保存於劇場狀態，不寫 CRM 確認事實。
                </p>
              </PopoverContent>
            </Popover>
            <div
              className="inline-grid grid-cols-2 border-y border-hairline bg-background px-1 py-0.5"
              data-route-b-feedback-toolbar="icon-rail"
              data-route-b-feedback-toolbar-card-free="true"
            >
            <Tooltip>
              <TooltipTrigger
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center border-r border-hairline text-muted-foreground transition-colors hover:bg-muted/40 hover:text-ink focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                disabled={isBusy}
                onClick={() => void onRefresh()}
                aria-label="讀取已保存的五視角回顧"
                data-route-b-feedback-toolbar-action="read"
              >
                {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              </TooltipTrigger>
              <TooltipContent>{status === "loading" ? "讀取中" : "讀取回顧"}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center bg-ink text-paper transition-colors hover:opacity-90 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                disabled={isBusy}
                onClick={() => void onGenerate()}
                aria-label="生成並保存五視角回顧"
                data-route-b-feedback-toolbar-action="generate"
              >
                {status === "generating" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              </TooltipTrigger>
              <TooltipContent>{status === "generating" ? "生成中" : "生成回顧"}</TooltipContent>
            </Tooltip>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-grid grid-cols-3 border-y border-hairline bg-background px-1 py-0.5"
            role="tablist"
            aria-label="五視角回顧內層分類"
            data-route-b-feedback-inner-tabs="true"
            data-route-b-feedback-inner-tabs-card-free="true"
            data-route-b-feedback-inner-tabs-surface="icon-rail"
          >
            {feedbackViews.map((view) => (
              <Tooltip key={view.id}>
                <TooltipTrigger
                  aria-label={view.label}
                  aria-selected={selectedFeedbackView.id === view.id}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center border-r border-hairline transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selectedFeedbackView.id === view.id
                      ? "bg-ink text-paper"
                      : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                  )}
                  data-route-b-feedback-inner-tab={view.id}
                  data-route-b-feedback-inner-tab-card-free="true"
                  onClick={() => setActiveFeedbackView(view.id)}
                  role="tab"
                  type="button"
                >
                  {view.icon}
                </TooltipTrigger>
                <TooltipContent>{view.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>
          <p
            className="min-w-0 flex-1 px-2 py-2 text-xs leading-5 text-muted-foreground"
            data-route-b-feedback-inner-summary="true"
            data-route-b-feedback-inner-summary-active={selectedFeedbackView.id}
            data-route-b-feedback-inner-summary-proof-fields="popover"
            data-route-b-feedback-inner-summary-red-line-status={
              selectedFeedbackView.id === "redLines" ? selectedRedLine?.status.toLowerCase() ?? "none" : "none"
            }
            data-route-b-feedback-inner-summary-status-surface="data-attribute"
          >
            {selectedFeedbackView.summary}
          </p>
        </div>

        {status === "error" ? (
          <p className="border-y border-hairline py-2 text-sm leading-6 text-muted-foreground">
            {error ?? "五視角回顧讀取失敗。"}
          </p>
        ) : null}

        {status === "empty" ? (
          <p className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground">
            尚未保存回顧。可以在這場演練收尾時生成一次五視角回顧。
          </p>
        ) : null}

        {selectedFeedbackView.id === "overview" ? (
          <RouteBInlineMetricRail
            metrics={[
              { label: "紅線待查", value: redLineNeedsReview },
              { label: "本輪不適用", value: redLineNotApplicable },
              { label: "升級審閱", value: redLineEscalate },
              { label: "需要佐證", value: redLineEvidenceNeeded },
            ]}
          />
        ) : null}

        {review ? (
          <div className="space-y-3" data-route-b-feedback-view={selectedFeedbackView.id}>
            {selectedFeedbackView.id === "overview" ? (
              <>
                <div
                  className="flex items-center justify-between gap-3 border-y border-hairline py-2"
                  data-route-b-feedback-boundary-proof-rail="true"
                  data-route-b-feedback-boundary-proof-rail-card-free="true"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      回顧邊界
                    </p>
                    <p className="mt-1 truncate text-xs leading-5 text-muted-foreground">
                      AI 呼叫 {routeBProviderAttemptLabel(review.providerBoundary.providerCallAttempted)} / CRM 寫入{" "}
                      {routeBWriteBoundaryLabel(review.persistenceEnvelope.writesConfirmedCrmFact)}
                    </p>
                  </div>
                  <Popover>
                    <PopoverTrigger
                      type="button"
                      aria-label="五視角回顧邊界證明"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      data-route-b-feedback-boundary-proof-trigger="true"
                    >
                      <Info className="h-4 w-4" />
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                      data-route-b-feedback-boundary-proof-popover="true"
                      data-route-b-feedback-boundary-proof-popover-card-free="true"
                    >
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            回顧邊界
                          </p>
                          <h4 className="mt-1 text-sm font-semibold text-ink">回顧邊界</h4>
                        </div>
                        <div
                          className="divide-y divide-hairline border-y border-hairline text-xs text-muted-foreground"
                          data-route-b-feedback-boundary-proof="true"
                          data-route-b-feedback-red-line-action-source={
                            review.redLineActionState.consumedByFeedbackReview ? "sceneState.redLineActionState" : "none"
                          }
                          data-route-b-feedback-edge-shadow-source={
                            edgeShadowGrounding?.usedInFeedbackReview ? "scene.sourceGrounding.relationshipEdgeShadow" : "none"
                          }
                          data-route-b-feedback-family-profile-source={
                            familyProfileGrounding?.usedInFeedbackReview ? "scene.sourceGrounding.familyProfiles" : "none"
                          }
                          data-provider-call-attempted={String(review.providerBoundary.providerCallAttempted)}
                          data-ai-usage-log-written={String(review.providerBoundary.aiUsageLogWritten)}
                          data-writes-confirmed-crm-fact={String(review.persistenceEnvelope.writesConfirmedCrmFact)}
                          data-total-score-allowed={String(review.outputContract.totalScoreAllowed)}
                        >
                          {[
                            { label: "AI 呼叫嘗試", value: routeBProviderAttemptLabel(review.providerBoundary.providerCallAttempted) },
                            { label: "回覆紀錄", value: routeBProviderUsageLogLabel(review.providerBoundary.aiUsageLogWritten) },
                            { label: "寫入 CRM 事實", value: routeBWriteBoundaryLabel(review.persistenceEnvelope.writesConfirmedCrmFact) },
                            { label: "總分呈現", value: routeBScoreVisibilityLabel(review.outputContract.totalScoreAllowed) },
                            {
                              label: "紅線處置來源",
                              value: review.redLineActionState.consumedByFeedbackReview ? "已採用" : "未採用",
                            },
                            {
                              label: "關係候選來源",
                              value: edgeShadowGrounding?.usedInFeedbackReview ? "已採用" : "未採用",
                            },
                            {
                              label: "人物脈絡來源",
                              value: familyProfileGrounding?.usedInFeedbackReview ? "已採用" : "未採用",
                            },
                          ].map((item) => (
                            <div key={item.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-3 py-2">
                              <span className="min-w-0 break-words text-muted-foreground">{item.label}</span>
                              <span className="min-w-0 break-all text-right font-semibold text-ink">{item.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                {edgeShadowGrounding || familyProfileGrounding ? (
                  <div
                    className="flex items-center justify-between gap-3 border-y border-hairline py-2"
                    data-route-b-feedback-source-proof-rail="true"
                    data-route-b-feedback-source-proof-rail-card-free="true"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        來源證明
                      </p>
                      <p className="mt-1 truncate text-xs leading-5 text-muted-foreground">
                        {[edgeShadowGrounding ? `${edgeShadowGrounding.candidateEdgeCount} 條關係` : null, familyProfileGrounding ? `${familyProfileGrounding.fieldCount} 項線索` : null]
                          .filter(Boolean)
                          .join(" / ")}
                      </p>
                    </div>
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        aria-label="五視角來源證明"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        data-route-b-feedback-source-proof-trigger="true"
                      >
                        <Info className="h-4 w-4" />
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                        data-route-b-feedback-source-proof-popover="true"
                        data-route-b-feedback-source-proof-popover-card-free="true"
                      >
                        <div className="space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              回顧來源
                            </p>
                            <h4 className="mt-1 text-sm font-semibold text-ink">回顧來源邊界</h4>
                          </div>
                          <div
                            className="divide-y divide-hairline border-y border-hairline"
                            data-route-b-feedback-grounding-row-list="true"
                            data-route-b-feedback-grounding-row-list-card-free="true"
                            data-route-b-feedback-grounding-row-list-surface="popover-row-list"
                          >
                            {edgeShadowGrounding ? (
                              <div
                                className="py-3"
                                data-route-b-feedback-grounding-row="true"
                                data-route-b-feedback-edge-shadow-grounding="true"
                                data-formal-schema-approved={String(edgeShadowGrounding.boundary.formalSchemaApproved)}
                                data-raw-draft-edges-included={String(edgeShadowGrounding.boundary.rawDraftEdgesIncluded)}
                                data-writes-relationship-graph={String(edgeShadowGrounding.boundary.writesRelationshipGraph)}
                                data-database-write-attempted={String(edgeShadowGrounding.boundary.databaseWriteAttempted)}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <p className="min-w-0 text-xs font-semibold text-ink">關係邊候選回顧</p>
                                  <span
                                    className="shrink-0 border-y border-hairline bg-background px-2 py-1 text-[11px] font-semibold leading-5 text-muted-foreground"
                                    data-route-b-feedback-grounding-count-rail="true"
                                  >
                                    {edgeShadowGrounding.candidateEdgeCount} 條關係
                                  </span>
                                </div>
                                <div className="mt-2 grid gap-1 text-xs leading-5 text-muted-foreground">
                                  <ContextLine label="正式格式" value={routeBApprovalLabel(edgeShadowGrounding.boundary.formalSchemaApproved)} />
                                  <ContextLine label="草稿關係顯示" value={routeBRawIdentifierExposureLabel(edgeShadowGrounding.boundary.rawDraftEdgesIncluded)} />
                                  <ContextLine label="關係圖寫入" value={routeBWriteBoundaryLabel(edgeShadowGrounding.boundary.writesRelationshipGraph)} />
                                  <ContextLine label="資料庫寫入" value={routeBAttemptBoundaryLabel(edgeShadowGrounding.boundary.databaseWriteAttempted)} />
                                </div>
                              </div>
                            ) : null}
                            {familyProfileGrounding ? (
                              <div
                                className="py-3"
                                data-route-b-feedback-grounding-row="true"
                                data-route-b-feedback-family-profile-grounding="true"
                                data-raw-metadata-included={String(familyProfileGrounding.boundary.rawMetadataIncluded)}
                                data-source-reference-ids-included={String(familyProfileGrounding.boundary.sourceReferenceIdsIncluded)}
                                data-provider-call-attempted={String(familyProfileGrounding.boundary.providerCallAttempted)}
                                data-writes-confirmed-crm-fact={String(familyProfileGrounding.boundary.writesConfirmedCrmFact)}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <p className="min-w-0 text-xs font-semibold text-ink">人物資料回顧脈絡</p>
                                  <span
                                    className="shrink-0 border-y border-hairline bg-background px-2 py-1 text-[11px] font-semibold leading-5 text-muted-foreground"
                                    data-route-b-feedback-grounding-count-rail="true"
                                  >
                                    {familyProfileGrounding.fieldCount} 項線索
                                  </span>
                                </div>
                                <div className="mt-2 grid gap-1 text-xs leading-5 text-muted-foreground">
                                  <ContextLine label="中繼資料顯示" value={routeBRawIdentifierExposureLabel(familyProfileGrounding.boundary.rawMetadataIncluded)} />
                                  <ContextLine label="來源參照" value={routeBSourceReferenceLabel(familyProfileGrounding.boundary.sourceReferenceIdsIncluded)} />
                                  <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(familyProfileGrounding.boundary.providerCallAttempted)} />
                                  <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(familyProfileGrounding.boundary.writesConfirmedCrmFact)} />
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                ) : null}
                <p className="border-y border-hairline py-3 text-xs leading-5 text-muted-foreground">
                  {review.complianceReminder}
                </p>
              </>
            ) : null}

            {selectedFeedbackView.id === "perspectives" ? (
              <div className="space-y-3">
                <div
                  className="divide-y divide-hairline border-y border-hairline bg-background"
                  role="tablist"
                  aria-label="五視角項目"
                  data-route-b-feedback-perspective-selector="true"
                  data-route-b-feedback-perspective-selector-surface="row-list"
                  data-route-b-feedback-perspective-row-list-card-free="true"
                  data-route-b-feedback-perspective-row-list-surface="row-list"
                >
                  {review.sections.map((section) => {
                    const isActive = selectedPerspective?.perspectiveId === section.perspectiveId;

                    return (
                      <button
                        key={section.perspectiveId}
                        type="button"
                        role="tab"
                        aria-label={section.label}
                        aria-selected={isActive}
                        className={cn(
                          "flex w-full min-w-0 items-center justify-between gap-3 px-1 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          isActive
                            ? "bg-ink text-paper"
                            : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                        )}
                        data-route-b-feedback-perspective-row="true"
                        data-route-b-feedback-perspective-row-active={String(isActive)}
                        onClick={() => setActivePerspectiveId(section.perspectiveId)}
                      >
                        <span className="min-w-0 flex-1 truncate">{section.label}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedPerspective ? (
                  <article
                    className="border-y border-hairline py-3"
                    data-route-b-feedback-perspective-detail-card-free="true"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="min-w-0 text-sm font-semibold text-ink">{selectedPerspective.label}</h4>
                      <Popover>
                        <PopoverTrigger
                          type="button"
                          aria-label="五視角項目佐證"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          data-route-b-feedback-perspective-proof-trigger="true"
                        >
                          <Info className="h-4 w-4" />
                        </PopoverTrigger>
                        <PopoverContent
                          align="end"
                          className="max-h-[min(70vh,520px)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                          data-route-b-feedback-perspective-proof-popover="true"
                          data-route-b-feedback-perspective-proof-popover-card-free="true"
                        >
                          <div className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                視角佐證
                              </p>
                              <h4 className="mt-1 text-sm font-semibold text-ink">{selectedPerspective.label}</h4>
                            </div>
                            <div
                              data-route-b-feedback-perspective-evidence-rail="true"
                              data-route-b-feedback-detail-evidence-card-free="true"
                              data-route-b-feedback-perspective-evidence-surface="popover-inline-metrics"
                            >
                              <RouteBInlineMetricRail
                                ariaLabel="五視角佐證摘要"
                                metrics={selectedPerspective.evidenceBasis.map((item) => ({
                                  label: item.label,
                                  value: item.count,
                                }))}
                              />
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedPerspective.observation}</p>
                    <div className="mt-3 grid gap-2 text-xs leading-5 text-muted-foreground">
                      <ContextLine label="顧問下一步" value={selectedPerspective.advisorMove} />
                      <ContextLine label="風險與未知" value={selectedPerspective.riskOrUnknown} />
                    </div>
                  </article>
                ) : (
                  <p className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground">
                    目前沒有可顯示的視角。
                  </p>
                )}
              </div>
            ) : null}

            {selectedFeedbackView.id === "redLines" ? (
              <div className="space-y-3">
                <div
                  className="divide-y divide-hairline border-y border-hairline bg-background"
                  role="tablist"
                  aria-label="紅線項目"
                  data-route-b-feedback-red-line-selector="true"
                  data-route-b-feedback-red-line-selector-surface="row-list"
                  data-route-b-feedback-red-line-row-list-card-free="true"
                  data-route-b-feedback-red-line-row-list-surface="row-list"
                >
                  {review.redLineFindings.map((finding) => {
                    const isActive = selectedRedLine?.redLineId === finding.redLineId;

                    return (
                      <button
                        key={finding.redLineId}
                        type="button"
                        role="tab"
                        aria-label={finding.label}
                        aria-selected={isActive}
                        className={cn(
                          "flex w-full min-w-0 items-center px-1 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          isActive
                            ? "bg-ink text-paper"
                            : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                        )}
                        data-route-b-feedback-red-line-row="true"
                        data-route-b-feedback-red-line-row-active={String(isActive)}
                        data-route-b-feedback-red-line-row-status={finding.status.toLowerCase()}
                        data-route-b-feedback-red-line-row-status-surface="data-attribute"
                        onClick={() => setActiveRedLineId(finding.redLineId)}
                      >
                        <span className="min-w-0 flex-1 truncate">{finding.label}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedRedLine ? (
                  <article
                    className="border-y border-hairline py-3"
                    data-route-b-feedback-red-line-detail-card-free="true"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="min-w-0 text-sm font-semibold text-ink break-words">{selectedRedLine.label}</h4>
                      <Popover>
                        <PopoverTrigger
                          type="button"
                          aria-label="紅線回顧證明"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          data-route-b-feedback-red-line-proof-trigger="true"
                        >
                          <Info className="h-4 w-4" />
                        </PopoverTrigger>
                        <PopoverContent
                          align="end"
                          className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                          data-route-b-feedback-red-line-proof-popover="true"
                          data-route-b-feedback-red-line-proof-popover-card-free="true"
                        >
                          <div className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                紅線證明
                              </p>
                              <h4 className="mt-1 text-sm font-semibold text-ink">{selectedRedLine.label}</h4>
                            </div>
                            <div
                              className="divide-y divide-hairline border-y border-hairline text-xs text-muted-foreground"
                              data-route-b-feedback-red-line-proof="true"
                              data-route-b-feedback-red-line-status={selectedRedLine.status}
                              data-route-b-feedback-red-line-severity={selectedRedLine.severity}
                              data-route-b-feedback-red-line-action-state={selectedRedLine.actionContext?.state ?? "none"}
                              data-route-b-feedback-red-line-reason-code={selectedRedLine.actionContext?.advisorReasonCode ?? "none"}
                              data-legal-advice-included="false"
                              data-creates-formal-finding="false"
                              data-writes-confirmed-crm-fact="false"
                              data-triggers-external-notification="false"
                            >
                              {[
                                { label: "嚴重度", value: routeBRedLineSeverityLabel(selectedRedLine.severity) },
                                { label: "狀態", value: routeBRedLineStatusLabel(selectedRedLine.status) },
                                { label: "顧問處置", value: routeBRedLineActionStateLabel(selectedRedLine.actionContext?.state ?? "") },
                                {
                                  label: "原因代碼",
                                  value: routeBRedLineReasonCodeLabel(selectedRedLine.actionContext?.advisorReasonCode ?? ""),
                                },
                                { label: "法律建議", value: "不產生" },
                                { label: "正式法遵處置", value: "不建立" },
                                { label: "寫入 CRM 事實", value: "不寫入" },
                                { label: "通知", value: "不發送" },
                              ].map((item) => (
                                <div key={item.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 py-2">
                                  <span className="min-w-0 break-words text-muted-foreground">{item.label}</span>
                                  <span className="min-w-0 break-all text-right font-semibold text-ink">{item.value}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {selectedRedLine.notApplicableReason ?? selectedRedLine.evidenceBasis}
                    </p>
                  </article>
                ) : (
                  <p className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground">
                    目前沒有紅線 findings。
                  </p>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
    </div>
  );
}

function RouteBComplianceReviewIntakePanel({
  error,
  intake,
  onRefresh,
  status,
}: {
  error: string | null;
  intake: RouteBComplianceReviewIntake | null;
  onRefresh: () => Promise<void>;
  status: RouteBComplianceReviewIntakeStatus;
}) {
  const isBusy = status === "loading";
  const needsEvidenceCount = intake?.candidates.filter((candidate) => candidate.reviewStatus === "NEEDS_EVIDENCE").length ?? 0;
  const reviewRequiredCount = intake?.candidates.filter((candidate) => candidate.reviewStatus === "CANDIDATE_REVIEW_REQUIRED").length ?? 0;
  const [activeComplianceView, setActiveComplianceView] = useState<RouteBComplianceBrowserMode>("overview");
  const [activeCandidateId, setActiveCandidateId] = useState(intake?.candidates[0]?.id ?? "");
  const selectedCandidate =
    intake?.candidates.find((candidate) => candidate.id === activeCandidateId) ??
    intake?.candidates[0] ??
    null;
  const complianceViews: Array<{
    id: RouteBComplianceBrowserMode;
    icon: React.ReactNode;
    label: string;
    summary: string;
  }> = [
    {
      id: "overview",
      icon: <BrainCircuit className="h-4 w-4" />,
      label: "候選總覽",
      summary: intake ? `${intake.candidateCount} 個候選` : routeBReviewStatusText(status),
    },
    {
      id: "candidate",
      icon: <CircleAlert className="h-4 w-4" />,
      label: "候選",
      summary: selectedCandidate
        ? `${selectedCandidate.label}・${routeBComplianceCandidateReviewStatusLabel(selectedCandidate.reviewStatus)}`
        : "等待候選",
    },
    {
      id: "boundary",
      icon: <ShieldCheck className="h-4 w-4" />,
      label: "邊界",
      summary: intake ? "正式處置與通知仍停用" : "不呼叫 AI",
    },
  ];
  const selectedComplianceView =
    complianceViews.find((view) => view.id === activeComplianceView) ?? complianceViews[0];

  return (
    <section
      className="space-y-4"
      data-route-b-compliance-inner-browser="true"
      data-route-b-compliance-inner-browser-active={selectedComplianceView.id}
    >
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-compliance-header="compact-command-rail"
          data-route-b-compliance-header-card-free="true"
          data-route-b-compliance-header-guidance="popover"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              合規候選
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-ink">待審閱候選</p>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-compliance-header-summary="true"
            >
              需要佐證・升級候選・不發通知
            </p>
          </div>
          <div
            className="flex shrink-0 items-center gap-1"
            data-route-b-compliance-header-actions="icon-rail"
          >
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="待審閱候選說明"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-compliance-guidance-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-compliance-guidance-popover="true"
                data-route-b-compliance-guidance-popover-card-free="true"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Compliance Boundary
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  從已保存五視角回顧建立候選清單；需要佐證與升級審閱都不代表正式案件處理，也不會發出真實通報。
                </p>
              </PopoverContent>
            </Popover>
            <div
              className="inline-grid grid-cols-1 border-y border-hairline bg-background px-1 py-0.5"
              data-route-b-compliance-toolbar="icon-rail"
              data-route-b-compliance-toolbar-card-free="true"
            >
            <Tooltip>
              <TooltipTrigger
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center text-muted-foreground transition-colors hover:bg-muted/40 hover:text-ink focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                disabled={isBusy}
                onClick={() => void onRefresh()}
                aria-label="讀取紅線待審閱候選"
                data-route-b-compliance-toolbar-action="read"
              >
                {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              </TooltipTrigger>
              <TooltipContent>{isBusy ? "讀取中" : "讀取候選"}</TooltipContent>
            </Tooltip>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-grid grid-cols-3 border-y border-hairline bg-background px-1 py-0.5"
            role="tablist"
            aria-label="待審閱候選內層分類"
            data-route-b-compliance-inner-tabs="true"
            data-route-b-compliance-inner-tabs-card-free="true"
            data-route-b-compliance-inner-tabs-surface="icon-rail"
          >
            {complianceViews.map((view) => (
              <Tooltip key={view.id}>
                <TooltipTrigger
                  aria-label={view.label}
                  aria-selected={selectedComplianceView.id === view.id}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center border-r border-hairline transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selectedComplianceView.id === view.id
                      ? "bg-ink text-paper"
                      : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                  )}
                  data-route-b-compliance-inner-tab={view.id}
                  data-route-b-compliance-inner-tab-card-free="true"
                  onClick={() => setActiveComplianceView(view.id)}
                  role="tab"
                  type="button"
                >
                  {view.icon}
                </TooltipTrigger>
                <TooltipContent>{view.label}</TooltipContent>
              </Tooltip>
            ))}
          </div>
          <p className="min-w-0 flex-1 px-2 py-2 text-xs leading-5 text-muted-foreground">
            {selectedComplianceView.summary}
          </p>
        </div>

        {status === "error" ? (
          <p className="border-y border-hairline py-2 text-sm leading-6 text-muted-foreground">
            {error ?? "紅線待審閱候選讀取失敗。"}
          </p>
        ) : null}

        {status === "empty" ? (
          <p className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground">
            尚未有可建立候選的保存回顧。請先保存五視角回顧，再讀取候選。
          </p>
        ) : null}

        {selectedComplianceView.id === "overview" ? (
          <RouteBInlineMetricRail
            metrics={[
              { label: "候選", value: intake?.candidateCount ?? 0 },
              { label: "需要佐證", value: needsEvidenceCount },
              { label: "升級候選", value: reviewRequiredCount },
            ]}
          />
        ) : null}

        {intake ? (
          <div className="space-y-3" data-route-b-compliance-view={selectedComplianceView.id}>
            {selectedComplianceView.id === "overview" ? (
              <>
                <div
                  className="flex items-center justify-between gap-3 border-y border-hairline py-2"
                  data-route-b-compliance-overview-boundary-proof-rail="true"
                  data-route-b-compliance-overview-boundary-proof-rail-card-free="true"
                  data-route-b-compliance-overview-boundary-proof-fields="popover"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      候選邊界
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      候選來源與不呼叫 AI 邊界已鎖定於證明。
                    </p>
                  </div>
                  <Popover>
                    <PopoverTrigger
                      type="button"
                      aria-label="合規總覽邊界證明"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      data-route-b-compliance-overview-boundary-proof-trigger="true"
                    >
                      <Info className="h-4 w-4" />
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                      data-route-b-compliance-overview-boundary-proof-popover="true"
                      data-route-b-compliance-overview-boundary-proof-popover-card-free="true"
                    >
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            邊界證明
                          </p>
                          <h4 className="mt-1 text-sm font-semibold text-ink">候選總覽邊界</h4>
                        </div>
                        <div
                          className="grid gap-2 text-xs text-muted-foreground"
                          data-route-b-compliance-overview-boundary-proof="true"
                          data-route-b-compliance-overview-source-surface={intake.sourceSurface}
                          data-provider-call-attempted={String(intake.providerBoundary.providerCallAttempted)}
                          data-ai-usage-log-written={String(intake.providerBoundary.aiUsageLogWritten)}
                        >
                          <ContextLine label="來源" value={routeBComplianceSourceSurfaceLabel(intake.sourceSurface)} />
                          <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(intake.providerBoundary.providerCallAttempted)} />
                          <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(intake.providerBoundary.aiUsageLogWritten)} />
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </>
            ) : null}

            {selectedComplianceView.id === "candidate" ? (
              <div className="space-y-3">
                <div
                  className="divide-y divide-hairline border-y border-hairline bg-background"
                  role="tablist"
                  aria-label="待審閱候選項目"
                  data-route-b-compliance-candidate-selector="true"
                  data-route-b-compliance-candidate-selector-surface="row-list"
                  data-route-b-compliance-candidate-row-list-card-free="true"
                  data-route-b-compliance-candidate-row-list-surface="row-list"
                >
                  {intake.candidates.map((candidate) => {
                    const isActive = selectedCandidate?.id === candidate.id;

                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        role="tab"
                        aria-label={candidate.label}
                        aria-selected={isActive}
                        className={cn(
                          "flex w-full min-w-0 items-center justify-between gap-3 px-1 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          isActive
                            ? "bg-ink text-paper"
                            : "text-muted-foreground hover:bg-muted/40 hover:text-ink",
                        )}
                        data-route-b-compliance-candidate-row="true"
                        data-route-b-compliance-candidate-row-active={String(isActive)}
                        onClick={() => setActiveCandidateId(candidate.id)}
                      >
                        <span className="min-w-0 flex-1 truncate">{candidate.label}</span>
                        <span className="shrink-0 text-[11px] font-normal uppercase tracking-[0.12em] opacity-70">
                          {routeBComplianceCandidateReviewStatusLabel(candidate.reviewStatus)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedCandidate ? (
                  <article
                    className="border-y border-hairline py-3"
                    data-route-b-compliance-candidate-detail-card-free="true"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="min-w-0 text-sm font-semibold text-ink break-words">{selectedCandidate.label}</h4>
                      <div className="flex shrink-0 items-center gap-1">
                        <Popover>
                          <PopoverTrigger
                            type="button"
                            aria-label="合規候選證明"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            data-route-b-compliance-candidate-proof-trigger="true"
                          >
                            <Info className="h-4 w-4" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="end"
                            className="max-h-[min(70vh,520px)] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                            data-route-b-compliance-candidate-proof-popover="true"
                            data-route-b-compliance-candidate-proof-popover-card-free="true"
                          >
                            <div className="space-y-3">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                  候選證明
                                </p>
                                <h4 className="mt-1 text-sm font-semibold text-ink">{selectedCandidate.label}</h4>
                              </div>
                              <div
                                className="grid gap-2 text-xs text-muted-foreground"
                                data-route-b-compliance-candidate-boundary-proof="true"
                                data-route-b-compliance-candidate-review-status={selectedCandidate.reviewStatus}
                                data-route-b-compliance-candidate-severity={selectedCandidate.severity}
                                data-route-b-compliance-candidate-rule-id={selectedCandidate.ruleId}
                                data-route-b-compliance-candidate-action-state={selectedCandidate.actionState}
                                data-route-b-compliance-candidate-reason-code={selectedCandidate.advisorReasonCode}
                                data-legal-advice-included={String(!selectedCandidate.proof.noLegalAdvice)}
                                data-creates-formal-finding={String(!selectedCandidate.proof.noFormalFinding)}
                                data-provider-call-attempted={String(selectedCandidate.proof.providerCallAttempted)}
                                data-writes-confirmed-crm-fact={String(selectedCandidate.proof.writesConfirmedCrmFact)}
                                data-triggers-external-notification={String(selectedCandidate.proof.triggersExternalNotification)}
                              >
                                <ContextLine label="審閱狀態" value={routeBComplianceCandidateReviewStatusLabel(selectedCandidate.reviewStatus)} />
                                <ContextLine label="嚴重度" value={routeBRedLineSeverityLabel(selectedCandidate.severity)} />
                                <ContextLine label="規則" value={routeBComplianceRuleLabel(selectedCandidate.ruleId)} />
                                <ContextLine label="處置狀態" value={routeBRedLineActionStateLabel(selectedCandidate.actionState)} />
                                <ContextLine label="原因" value={routeBRedLineReasonCodeLabel(selectedCandidate.advisorReasonCode)} />
                                <ContextLine label="更新時間" value={selectedCandidate.updatedAt} />
                                <ContextLine label="法律建議" value={routeBAdviceGenerationLabel(!selectedCandidate.proof.noLegalAdvice)} />
                                <ContextLine label="正式法遵處置" value={routeBFormalFindingLabel(!selectedCandidate.proof.noFormalFinding)} />
                                <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(selectedCandidate.proof.providerCallAttempted)} />
                                <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(selectedCandidate.proof.writesConfirmedCrmFact)} />
                                <ContextLine label="通知" value={routeBNotificationLabel(selectedCandidate.proof.triggersExternalNotification)} />
                              </div>
                              <div
                                className="divide-y divide-hairline border-y border-hairline"
                                data-route-b-compliance-candidate-evidence-row-list="true"
                                data-route-b-compliance-detail-evidence-card-free="true"
                                data-route-b-compliance-candidate-evidence-surface="popover-row-list"
                              >
                                {selectedCandidate.evidenceRefs.map((evidence) => (
                                  <div
                                    key={evidence.id}
                                    className="grid gap-1 py-2 text-xs leading-5 text-muted-foreground"
                                    data-route-b-compliance-candidate-evidence-row="true"
                                    data-route-b-compliance-candidate-evidence-source={evidence.sourceSurface}
                                    data-route-b-compliance-candidate-evidence-kind={evidence.label}
                                  >
                                    <div className="flex min-w-0 items-center justify-between gap-3">
                                      <span className="min-w-0 truncate font-semibold text-ink">
                                        {routeBComplianceSourceSurfaceLabel(evidence.label)}
                                      </span>
                                      <span className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                                        {routeBComplianceSourceSurfaceLabel(evidence.sourceSurface)}
                                      </span>
                                    </div>
                                    <p className="min-w-0 break-words">{routeBComplianceCandidateSummary(selectedCandidate)}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {routeBComplianceCandidateSummary(selectedCandidate)} 此摘要不代表正式案件處理，也不會發出通知。
                    </p>
                  </article>
                ) : (
                  <p className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground">
                    目前沒有升級審閱或需要佐證的候選；觀察中與不適用狀態不送入審閱候選。
                  </p>
                )}
              </div>
            ) : null}

            {selectedComplianceView.id === "boundary" ? (
              <>
                <div
                  className="flex items-center justify-between gap-3 border-y border-hairline py-2"
                  data-route-b-compliance-boundary-proof-rail="true"
                  data-route-b-compliance-boundary-proof-rail-card-free="true"
                  data-route-b-compliance-boundary-proof-fields="popover"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      審閱邊界
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      正式案件、通知與 CRM 寫回維持停用證明。
                    </p>
                  </div>
                  <Popover>
                    <PopoverTrigger
                      type="button"
                      aria-label="合規邊界證明"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      data-route-b-compliance-boundary-proof-trigger="true"
                    >
                      <Info className="h-4 w-4" />
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                      data-route-b-compliance-boundary-proof-popover="true"
                      data-route-b-compliance-boundary-proof-popover-card-free="true"
                    >
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            邊界證明
                          </p>
                          <h4 className="mt-1 text-sm font-semibold text-ink">審閱寫入邊界</h4>
                        </div>
                        <div
                          className="grid gap-2 text-xs text-muted-foreground"
                          data-route-b-compliance-boundary-proof="true"
                          data-creates-formal-finding={String(intake.reviewBoundary.createsFormalFinding)}
                          data-triggers-external-notification={String(intake.reviewBoundary.triggersExternalNotification)}
                          data-writes-confirmed-crm-fact={String(intake.reviewBoundary.writesConfirmedCrmFact)}
                        >
                          <ContextLine label="正式法遵處置" value={routeBFormalFindingLabel(intake.reviewBoundary.createsFormalFinding)} />
                          <ContextLine label="真實通知" value={routeBNotificationLabel(intake.reviewBoundary.triggersExternalNotification)} />
                          <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(intake.reviewBoundary.writesConfirmedCrmFact)} />
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                <p className="border-y border-hairline py-3 text-xs leading-5 text-muted-foreground">
                  此區只建立停用／不呼叫 AI 的審閱候選；後續正式案件處理、通知、審閱分派或 CRM 寫回都需要另行授權與驗收。
                </p>
              </>
            ) : null}
          </div>
        ) : null}
    </section>
  );
}

function RouteBNextTurnPreviewPanel({
  appendCandidate,
  appendUsageLogId,
  draft,
  error,
  isAppending,
  onConfirmAppend,
  onGenerateProviderCandidate,
  onRefresh,
  providerCandidateError,
  providerCandidateStatus,
  snapshot,
  status,
}: {
  appendCandidate: TheaterRouteBNextTurnAppendCandidate | null;
  appendUsageLogId: string | null;
  draft: TheaterRouteBNextTurnDraft | null;
  error: string | null;
  isAppending: boolean;
  onConfirmAppend: (candidate: TheaterRouteBNextTurnAppendCandidate, usageLogId: string) => Promise<void>;
  onGenerateProviderCandidate: () => Promise<void>;
  onRefresh: () => Promise<void>;
  providerCandidateError: string | null;
  providerCandidateStatus: RouteBProviderCandidateStatus;
  snapshot: RouteBSessionSnapshot;
  status: "idle" | "loading" | "ready" | "error";
}) {
  const isLoading = status === "loading";
  const isGeneratingProviderCandidate = providerCandidateStatus === "generating";
  const speakerName =
    draft?.nextTurn.displayName ??
    routeBCharacterDisplayName(snapshot, draft?.nextTurn.speakerRouteBCharacterId) ??
    (draft?.nextTurn.role === "NARRATOR" ? "旁白" : "未選定");
  const addresseeName = routeBCharacterDisplayName(snapshot, draft?.nextTurn.addresseeRouteBCharacterId);
  const guardLines = draft ? nextTurnGuardLines(snapshot, draft) : [];
  const nextTurnGuardRows = draft
    ? [
        ...guardLines.map((line) => ({ kind: "Guard", text: line })),
        ...draft.nextTurn.rationale.map((line) => ({ kind: "Rationale", text: line })),
      ]
    : [];
  const meetingSignalRuntimeGrounding = draft?.inputSummary.meetingRelationshipSignalGrounding;
  const relationshipEdgeShadowRuntimeGrounding = draft?.inputSummary.relationshipEdgeShadowGrounding;
  const familyProfileRuntimeGrounding = draft?.inputSummary.familyProfileGrounding;
  const canConfirmAppend = Boolean(appendCandidate && appendUsageLogId && draft?.status === "READY");
  const canGenerateProviderCandidate = Boolean(draft?.status === "READY" && !isGeneratingProviderCandidate);
  const runtimeSourceCount = [
    meetingSignalRuntimeGrounding?.usedInNextTurnRuntime,
    relationshipEdgeShadowRuntimeGrounding?.usedInNextTurnRuntime,
    familyProfileRuntimeGrounding?.usedInNextTurnRuntime,
  ].filter(Boolean).length;
  const guardCount = nextTurnGuardRows.length;
  const views: Array<{
    id: RouteBNextTurnBrowserMode;
    icon: React.ReactNode;
    label: string;
    summary: string;
  }> = [
    {
      id: "preview",
      icon: <MessageSquare className="h-4 w-4" />,
      label: "預覽",
      summary: draft ? `${speakerName}・${nextTurnStatusLabel(draft.status)}` : "尚未讀取預覽",
    },
    {
      id: "sources",
      icon: <BrainCircuit className="h-4 w-4" />,
      label: "來源",
      summary: draft ? `${runtimeSourceCount} 組來源證據` : "等待預覽",
    },
    {
      id: "provider",
      icon: <Sparkles className="h-4 w-4" />,
      label: "候選",
      summary: draft ? "角色候選仍需證明" : "等待候選證明",
    },
    {
      id: "guard",
      icon: <ShieldCheck className="h-4 w-4" />,
      label: "防護",
      summary: draft ? `${guardCount} 條防護理由` : "等待防護證明",
    },
  ];
  const [activeView, setActiveView] = useState<RouteBNextTurnBrowserMode>("preview");
  const selectedView = views.find((view) => view.id === activeView) ?? views[0];

  return (
    <section
      className="mx-auto max-w-3xl overflow-hidden border-y border-hairline bg-background"
      data-route-b-next-turn-browser="true"
      data-route-b-next-turn-browser-card-free="true"
      data-route-b-next-turn-browser-active={selectedView.id}
    >
      <div className="border-b border-hairline p-3">
        <div
          className="flex items-center justify-between gap-3 border-y border-hairline bg-background py-2"
          data-route-b-next-turn-header="compact-command-rail"
          data-route-b-next-turn-header-card-free="true"
          data-route-b-next-turn-header-guidance="popover"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              下一回合瀏覽
            </p>
            <h3 className="mt-1 truncate text-sm font-semibold text-ink">下一回合預覽</h3>
            <p
              className="mt-1 truncate text-xs leading-5 text-muted-foreground"
              data-route-b-next-turn-header-summary="true"
            >
              只讀預覽・四類切換・需確認
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1" data-route-b-next-turn-header-actions="icon-rail">
            <Popover>
              <PopoverTrigger
                type="button"
                aria-label="下一回合瀏覽說明"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-route-b-next-turn-guidance-trigger="true"
              >
                <Info className="h-4 w-4" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                data-route-b-next-turn-guidance-popover="true"
                data-route-b-next-turn-guidance-popover-card-free="true"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Next-turn Scope
                </p>
                <p className="mt-2 text-sm font-semibold text-ink">{selectedView.label}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedView.summary}</p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  只讀取不呼叫外部 AI 的預覽；角色台詞與自動寫入仍需先完成回覆紀錄證明。
                </p>
              </PopoverContent>
            </Popover>
            <div
              className="flex items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
              role="tablist"
              aria-label="下一回合預覽分類"
              data-route-b-next-turn-tabs="icon-rail"
              data-route-b-next-turn-tabs-card-free="true"
            >
              {views.map((view) => (
                <Tooltip key={view.id}>
                  <TooltipTrigger
                    aria-label={view.label}
                    aria-selected={selectedView.id === view.id}
                    className={cn(
                      "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selectedView.id === view.id
                        ? "bg-ink text-paper"
                        : "text-muted-foreground hover:text-ink",
                    )}
                    onClick={() => setActiveView(view.id)}
                    role="tab"
                    type="button"
                    data-route-b-next-turn-tab-card-free="true"
                  >
                    {view.icon}
                  </TooltipTrigger>
                  <TooltipContent>{view.label}</TooltipContent>
                </Tooltip>
              ))}
            </div>
            <Tooltip>
              <TooltipTrigger
                aria-label="讀取下一回合預覽"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                disabled={isLoading}
                onClick={() => void onRefresh()}
                type="button"
                data-route-b-next-turn-refresh-action="true"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              </TooltipTrigger>
              <TooltipContent>{isLoading ? "讀取中" : "讀取預覽"}</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>

      {status === "error" ? (
        <p className="m-3 border-y border-hairline py-2 text-sm leading-6 text-muted-foreground">
          {error ?? "下一回合預覽失敗。"}
        </p>
      ) : null}

      <div className="p-3" data-route-b-next-turn-view={selectedView.id}>
        {draft ? (
          <>
            {selectedView.id === "preview" ? (
              <div className="space-y-3">
                <div
                  className="grid gap-2 border-y border-hairline bg-background py-2 text-xs leading-5 text-muted-foreground sm:grid-cols-[minmax(0,1fr)_auto]"
                  data-route-b-next-turn-preview-summary-rail="true"
                  data-route-b-next-turn-preview-summary-rail-card-free="true"
                  data-route-b-next-turn-preview-proof-fields="popover"
                  data-route-b-next-turn-preview-summary-rail-surface="single-rail"
                >
                  <div
                    className="grid min-w-0 gap-2 sm:grid-cols-4"
                    data-route-b-next-turn-preview-visible-summary="true"
                  >
                    <ContextLine label="狀態" value={nextTurnStatusLabel(draft.status)} />
                    <ContextLine
                      label="範圍"
                      value={draft.nextTurn.visibilityScope ? ROUTE_B_SCOPE_LABEL[draft.nextTurn.visibilityScope] : "旁白"}
                    />
                    <ContextLine label="下一位" value={speakerName} />
                    <ContextLine label="對象" value={addresseeName ?? "群聊／未指定"} />
                  </div>
                  <div
                    className="flex shrink-0 items-center justify-self-start border-y border-hairline bg-background sm:justify-self-end"
                    data-route-b-next-turn-preview-proof-rail="true"
                  >
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        aria-label="下一回合預覽邊界證明"
                        className="inline-flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        data-route-b-next-turn-preview-proof-trigger="true"
                      >
                        <Info className="h-4 w-4" />
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="max-h-[min(70vh,520px)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                        data-route-b-next-turn-preview-proof-popover="true"
                        data-route-b-next-turn-preview-proof-popover-card-free="true"
                      >
                        <div className="space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              預覽邊界
                            </p>
                            <h4 className="mt-1 text-sm font-semibold text-ink">下一回合預覽證明</h4>
                          </div>
                          <div
                            className="grid gap-2 text-xs text-muted-foreground"
                            data-route-b-next-turn-preview-proof="true"
                            data-generated-text-allowed={String(draft.nextTurn.generatedTextAllowed)}
                            data-state-patch-count={String(draft.persistenceEnvelope.statePatchCount)}
                            data-writes-confirmed-crm-fact={String(draft.persistenceEnvelope.writesConfirmedCrmFact)}
                            data-provider-call-attempted={String(draft.providerBoundary.providerCallAttempted)}
                            data-ai-usage-log-written={String(draft.providerBoundary.aiUsageLogWritten)}
                            data-direct-private-dialog-returned={String(draft.privacyProof.directPrivateDialogReturned)}
                          >
                            <ContextLine label="可產生台詞" value={routeBGeneratedTextLabel(draft.nextTurn.generatedTextAllowed)} />
                            <ContextLine label="狀態提案" value={String(draft.persistenceEnvelope.statePatchCount)} />
                            <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(draft.persistenceEnvelope.writesConfirmedCrmFact)} />
                            <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(draft.providerBoundary.providerCallAttempted)} />
                            <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(draft.providerBoundary.aiUsageLogWritten)} />
                            <ContextLine label="私聊內容" value={routeBPrivateDialogReturnLabel(draft.privacyProof.directPrivateDialogReturned)} />
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <p className="text-sm leading-6 text-muted-foreground">{draft.nextTurn.contentPreview}</p>
              </div>
            ) : null}

            {selectedView.id === "sources" ? (
              <div className="space-y-3">
                {runtimeSourceCount ? (
                  <RouteBNextTurnRuntimeSourceProofRail
                    familyProfileRuntimeGrounding={familyProfileRuntimeGrounding}
                    meetingSignalRuntimeGrounding={meetingSignalRuntimeGrounding}
                    relationshipEdgeShadowRuntimeGrounding={relationshipEdgeShadowRuntimeGrounding}
                    runtimeSourceCount={runtimeSourceCount}
                  />
                ) : null}
                {!runtimeSourceCount ? (
                  <p
                    className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground"
                    data-route-b-next-turn-runtime-grounding-empty-card-free="true"
                  >
                    此預覽尚未帶入來源證據。
                  </p>
                ) : null}
              </div>
            ) : null}

            {selectedView.id === "provider" ? (
              <div
                className="space-y-3"
                data-route-b-next-turn-provider-view="true"
                data-route-b-next-turn-provider-view-card-free="true"
                data-route-b-next-turn-provider-status={providerCandidateStatus}
                data-route-b-next-turn-provider-append-ready={String(canConfirmAppend)}
              >
                <div
                  className="flex items-start justify-between gap-3 border-y border-hairline py-2"
                  data-route-b-next-turn-provider-command-rail="true"
                  data-route-b-next-turn-provider-command-rail-card-free="true"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      角色候選
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      完成回覆紀錄證明後才可寫入舞台；寫入本身不呼叫外部 AI。
                    </p>
                  </div>
                  <div
                    className="flex shrink-0 items-center gap-1 border-y border-hairline bg-background px-1 py-0.5"
                    data-route-b-next-turn-provider-actions="icon-rail"
                  >
                    <Tooltip>
                      <TooltipTrigger
                        type="button"
                        disabled={!canGenerateProviderCandidate}
                        aria-disabled={!canGenerateProviderCandidate}
                        aria-label={appendCandidate ? "重新產生角色候選" : "產生角色候選"}
                        onClick={() => void onGenerateProviderCandidate()}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-paper transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                        data-route-b-next-turn-provider-action="generate"
                      >
                        {isGeneratingProviderCandidate ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      </TooltipTrigger>
                      <TooltipContent>{isGeneratingProviderCandidate ? "產生中" : appendCandidate ? "重新產生候選" : "產生候選"}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger
                        type="button"
                        disabled={!canConfirmAppend || isAppending}
                        aria-disabled={!canConfirmAppend || isAppending}
                        aria-label="確認並寫入角色回合"
                        onClick={() => {
                          if (!appendCandidate || !appendUsageLogId) return;
                          void onConfirmAppend(appendCandidate, appendUsageLogId);
                        }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                        data-route-b-next-turn-provider-action="append"
                      >
                        {isAppending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                      </TooltipTrigger>
                      <TooltipContent>確認寫入</TooltipContent>
                    </Tooltip>
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        aria-label="角色候選證明"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        data-route-b-next-turn-provider-proof-trigger="true"
                      >
                        <Info className="h-4 w-4" />
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                        data-route-b-next-turn-provider-proof-popover="true"
                        data-route-b-next-turn-provider-proof-card-free="true"
                      >
                        <div className="space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              候選證明
                            </p>
                            <h4 className="mt-1 text-sm font-semibold text-ink">候選寫入邊界</h4>
                          </div>
                          <div
                            className="grid gap-2 text-xs text-muted-foreground"
                            data-route-b-next-turn-provider-proof="true"
                            data-provider-call-attempted={String(draft.providerBoundary.providerCallAttempted)}
                            data-ai-usage-log-written={String(draft.providerBoundary.aiUsageLogWritten)}
                            data-requires-advisor-confirmation={String(appendCandidate?.requiresAdvisorConfirmation ?? true)}
                            data-stores-raw-provider-payload={String(
                              appendCandidate?.storesRawProviderPayload ?? draft.providerBoundary.storesRawProviderPayload,
                            )}
                            data-writes-confirmed-crm-fact={String(
                              appendCandidate?.writesConfirmedCrmFact ?? draft.persistenceEnvelope.writesConfirmedCrmFact,
                            )}
                            data-direct-private-dialog-returned={String(draft.privacyProof.directPrivateDialogReturned)}
                          >
                            <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(draft.providerBoundary.providerCallAttempted)} />
                            <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(draft.providerBoundary.aiUsageLogWritten)} />
                            <ContextLine label="需顧問確認" value={routeBAdvisorConfirmationLabel(appendCandidate?.requiresAdvisorConfirmation ?? true)} />
                            <ContextLine
                              label="AI 內容保留"
                              value={routeBProviderBodyRetentionLabel(
                                appendCandidate?.storesRawProviderPayload ?? draft.providerBoundary.storesRawProviderPayload,
                              )}
                            />
                            <ContextLine
                              label="寫入 CRM 事實"
                              value={routeBWriteBoundaryLabel(
                                appendCandidate?.writesConfirmedCrmFact ?? draft.persistenceEnvelope.writesConfirmedCrmFact,
                              )}
                            />
                            <ContextLine label="私聊內容" value={routeBPrivateDialogReturnLabel(draft.privacyProof.directPrivateDialogReturned)} />
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {appendUsageLogId && appendCandidate ? (
                  <div
                    className="border-y border-hairline py-2"
                    data-route-b-next-turn-provider-candidate-preview="true"
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      候選已就緒
                    </p>
                    <RouteBInlineMetricRail
                      ariaLabel="角色候選寫入證明"
                      className="mt-2"
                      metrics={[
                        { label: "回覆紀錄", value: "已記錄" },
                        { label: "需確認", value: routeBAdvisorConfirmationLabel(appendCandidate.requiresAdvisorConfirmation) },
                        { label: "AI 內容保留", value: routeBProviderBodyRetentionLabel(appendCandidate.storesRawProviderPayload) },
                        { label: "CRM 事實", value: routeBWriteBoundaryLabel(appendCandidate.writesConfirmedCrmFact) },
                      ]}
                    />
                  </div>
                ) : (
                  <p
                    className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground"
                    data-route-b-next-turn-provider-candidate-empty="true"
                  >
                    尚無候選；先確認預覽與防護，再用工具列執行候選證明。
                  </p>
                )}
                {providerCandidateStatus === "error" ? (
                  <p className="border-y border-hairline py-2 text-xs leading-5 text-muted-foreground">
                    {providerCandidateError ?? "角色候選產生失敗。"}
                  </p>
                ) : null}
              </div>
            ) : null}

            {selectedView.id === "guard" ? (
              <div
                className="space-y-3"
                data-route-b-next-turn-guard-view="true"
                data-route-b-next-turn-guard-view-card-free="true"
              >
                <div
                  className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  data-route-b-next-turn-guard-summary-rail="true"
                  data-route-b-next-turn-guard-proof-fields="popover"
                >
                  <RouteBInlineMetricRail
                    ariaLabel="下一回合守門摘要"
                    className="min-w-0 flex-1"
                    metrics={[
                      { label: "防護", value: guardLines.length },
                      { label: "理由", value: draft.nextTurn.rationale.length },
                    ]}
                  />
                  <div
                    className="flex shrink-0 items-center self-start border-y border-hairline bg-background sm:self-auto"
                    data-route-b-next-turn-guard-proof-rail="true"
                  >
                    <Popover>
                      <PopoverTrigger
                        type="button"
                        aria-label="下一回合守門證明"
                        className="inline-flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        data-route-b-next-turn-guard-proof-trigger="true"
                      >
                        <Info className="h-4 w-4" />
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="max-h-[min(70vh,520px)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                        data-route-b-next-turn-guard-proof-popover="true"
                        data-route-b-next-turn-guard-proof-popover-card-free="true"
                      >
                        <div className="space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              防護邊界
                            </p>
                            <h4 className="mt-1 text-sm font-semibold text-ink">下一回合防護證明</h4>
                          </div>
                          <div
                            className="grid gap-2 text-xs text-muted-foreground"
                            data-route-b-next-turn-guard-proof="true"
                            data-auto-write-blocked="true"
                            data-provider-call-attempted={String(draft.providerBoundary.providerCallAttempted)}
                            data-ai-usage-log-written={String(draft.providerBoundary.aiUsageLogWritten)}
                            data-writes-confirmed-crm-fact={String(draft.persistenceEnvelope.writesConfirmedCrmFact)}
                            data-direct-private-dialog-returned={String(draft.privacyProof.directPrivateDialogReturned)}
                          >
                            <ContextLine label="自動寫入" value="已阻擋" />
                            <ContextLine label="AI 呼叫嘗試" value={routeBProviderAttemptLabel(draft.providerBoundary.providerCallAttempted)} />
                            <ContextLine label="回覆紀錄" value={routeBProviderUsageLogLabel(draft.providerBoundary.aiUsageLogWritten)} />
                            <ContextLine label="寫入 CRM 事實" value={routeBWriteBoundaryLabel(draft.persistenceEnvelope.writesConfirmedCrmFact)} />
                            <ContextLine label="私聊內容" value={routeBPrivateDialogReturnLabel(draft.privacyProof.directPrivateDialogReturned)} />
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <div
                  className="divide-y divide-hairline border-y border-hairline"
                  data-route-b-next-turn-guard-row-list="true"
                  data-route-b-next-turn-guard-row-list-card-free="true"
                  data-route-b-next-turn-guard-row-list-surface="row-list"
                >
                  {nextTurnGuardRows.map((row, index) => (
                    <div
                      key={`${row.kind}-${row.text}-${index}`}
                      className="py-2"
                      data-route-b-next-turn-guard-row="true"
                      data-route-b-next-turn-guard-row-kind={row.kind.toLowerCase()}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        {routeBNextTurnGuardKindLabel(row.kind)}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{row.text}</p>
                    </div>
                  ))}
                  {!guardCount ? (
                    <p
                      className="py-3 text-sm leading-6 text-muted-foreground"
                      data-route-b-next-turn-guard-empty="true"
                    >
                      目前沒有防護或理由。
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <p
            className="border-y border-dashed border-hairline py-3 text-sm leading-6 text-muted-foreground"
            data-route-b-next-turn-runtime-grounding-empty-card-free="true"
          >
            尚未讀取下一回合。顧問寫入群聊或私聊後會自動嘗試讀取，也可以手動按「讀取預覽」。
          </p>
        )}
      </div>
    </section>
  );
}

function RouteBNextTurnRuntimeSourceProofRail({
  familyProfileRuntimeGrounding,
  meetingSignalRuntimeGrounding,
  relationshipEdgeShadowRuntimeGrounding,
  runtimeSourceCount,
}: {
  familyProfileRuntimeGrounding: RouteBFamilyProfileRuntimeGrounding | undefined;
  meetingSignalRuntimeGrounding: RouteBMeetingSignalRuntimeGrounding | undefined;
  relationshipEdgeShadowRuntimeGrounding: RouteBRelationshipEdgeShadowRuntimeGrounding | undefined;
  runtimeSourceCount: number;
}) {
  const sourceSummary = [
    meetingSignalRuntimeGrounding?.usedInNextTurnRuntime ? `${meetingSignalRuntimeGrounding.cardCount} 則訊號` : null,
    relationshipEdgeShadowRuntimeGrounding?.usedInNextTurnRuntime
      ? `${relationshipEdgeShadowRuntimeGrounding.candidateEdgeCount} 條關係`
      : null,
    familyProfileRuntimeGrounding?.usedInNextTurnRuntime ? `${familyProfileRuntimeGrounding.fieldCount} 項線索` : null,
  ].filter(Boolean).join(" / ");

  return (
    <div
      className="flex items-center justify-between gap-3 border-y border-hairline py-2"
      data-route-b-next-turn-runtime-source-proof-rail="true"
      data-route-b-next-turn-runtime-source-proof-rail-card-free="true"
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          下一回合來源證明
        </p>
        <p className="mt-1 truncate text-xs leading-5 text-muted-foreground">
          {runtimeSourceCount} 組來源・{sourceSummary}
        </p>
      </div>
      <Popover>
        <PopoverTrigger
          type="button"
          aria-label="下一回合來源證明"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-route-b-next-turn-runtime-source-proof-trigger="true"
        >
          <Info className="h-4 w-4" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="max-h-[min(75vh,620px)] w-[min(640px,calc(100vw-2rem))] overflow-y-auto rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
          data-route-b-next-turn-runtime-source-proof-popover="true"
          data-route-b-next-turn-runtime-source-proof-popover-card-free="true"
        >
          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                下一回合來源
              </p>
              <h4 className="mt-1 text-sm font-semibold text-ink">下一回合來源邊界</h4>
            </div>
            <div
              className="divide-y divide-hairline border-y border-hairline"
              data-route-b-next-turn-runtime-source-proof-row-list="true"
              data-route-b-next-turn-runtime-source-proof-row-list-card-free="true"
              data-route-b-next-turn-runtime-source-proof-row-list-surface="popover-row-list"
            >
              {meetingSignalRuntimeGrounding?.usedInNextTurnRuntime ? (
                <RouteBNextTurnMeetingSignalRuntimeGroundingPanel grounding={meetingSignalRuntimeGrounding} />
              ) : null}
              {relationshipEdgeShadowRuntimeGrounding?.usedInNextTurnRuntime ? (
                <RouteBNextTurnRelationshipEdgeShadowRuntimeGroundingPanel grounding={relationshipEdgeShadowRuntimeGrounding} />
              ) : null}
              {familyProfileRuntimeGrounding?.usedInNextTurnRuntime ? (
                <RouteBNextTurnFamilyProfileRuntimeGroundingPanel grounding={familyProfileRuntimeGrounding} />
              ) : null}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function RouteBNextTurnMeetingSignalRuntimeGroundingPanel({
  grounding,
}: {
  grounding: RouteBMeetingSignalRuntimeGrounding;
}) {
  return (
    <div
      className="py-3"
      data-route-b-next-turn-meeting-signal-runtime-grounding="true"
      data-route-b-next-turn-meeting-signal-runtime-grounding-card-free="true"
      data-route-b-next-turn-runtime-grounding-card-free="true"
      data-raw-meeting-session-id-included={String(grounding.boundary.rawMeetingSessionIdIncluded)}
      data-raw-person-id-included={String(grounding.boundary.rawPersonIdIncluded)}
      data-source-reference-ids-included={String(grounding.boundary.sourceReferenceIdsIncluded)}
      data-raw-provider-payload-included={String(grounding.boundary.rawProviderPayloadIncluded)}
    >
      <RouteBInlineMetricRail
        ariaLabel="下一回合會議訊號來源"
        metrics={[
          { label: "來源", value: "會議訊號" },
          { label: "訊號", value: grounding.cardCount },
          { label: "未知", value: grounding.unknownCount },
          { label: "旁白", value: grounding.narratorQuestionCount },
        ]}
      />

      <div className="mt-2 divide-y divide-hairline">
        {grounding.cards.slice(0, 2).map((card) => (
          <div key={card.cardLabel} className="py-2" data-route-b-next-turn-runtime-row-card-free="true">
            <RouteBInlineMetricRail
              ariaLabel={`${card.cardLabel} 會議訊號來源列`}
              metrics={[
                { label: "狀態", value: routeBMeetingSignalStatusLabel(card.status) },
                { label: "處置", value: card.actionLabel },
                { label: "優先", value: card.priorityLabel },
              ]}
            />
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{card.summary}</p>
          </div>
        ))}
      </div>

      <RouteBInlineMetricRail
        ariaLabel="下一回合會議訊號來源邊界"
        className="mt-3"
        metrics={[
          { label: "拜訪識別", value: routeBRawIdentifierExposureLabel(grounding.boundary.rawMeetingSessionIdIncluded) },
          { label: "人物識別", value: routeBRawIdentifierExposureLabel(grounding.boundary.rawPersonIdIncluded) },
          { label: "來源參照", value: routeBSourceReferenceLabel(grounding.boundary.sourceReferenceIdsIncluded) },
          { label: "AI 內容保留", value: routeBProviderBodyRetentionLabel(grounding.boundary.rawProviderPayloadIncluded) },
        ]}
      />
    </div>
  );
}

function RouteBNextTurnRelationshipEdgeShadowRuntimeGroundingPanel({
  grounding,
}: {
  grounding: RouteBRelationshipEdgeShadowRuntimeGrounding;
}) {
  const edgeTypeText = routeBCountMapText(grounding.edgeTypeCounts, "無", routeBEdgeTypeLabels);
  const statusText = routeBCountMapText(grounding.factStatusCounts, "無", routeBFactStatusLabels);
  const warningText = routeBWarningSummaryText(grounding.warningCodes);

  return (
    <div
      className="py-3"
      data-route-b-next-turn-edge-shadow-runtime-grounding="true"
      data-route-b-next-turn-edge-shadow-runtime-grounding-card-free="true"
      data-route-b-next-turn-runtime-grounding-card-free="true"
      data-raw-draft-edges-included={String(grounding.boundary.rawDraftEdgesIncluded)}
      data-client-facing-draft-edges-returned={String(grounding.boundary.clientFacingDraftEdgesReturned)}
      data-formal-schema-approved={String(grounding.boundary.formalSchemaApproved)}
      data-writes-relationship-graph={String(grounding.boundary.writesRelationshipGraph)}
    >
      <RouteBInlineMetricRail
        ariaLabel="下一回合關係候選來源"
        metrics={[
          { label: "來源", value: "關係候選" },
          { label: "關係", value: grounding.candidateEdgeCount },
          { label: "人物", value: grounding.sourceMemberCount },
          { label: "未支援", value: grounding.unsupportedRelationCount },
        ]}
      />

      <RouteBInlineMetricRail
        ariaLabel="下一回合關係候選分布"
        className="mt-2"
        metrics={[
          { label: "關係類型", value: edgeTypeText },
          { label: "確認狀態", value: statusText },
          { label: "提醒", value: warningText },
        ]}
      />

      <RouteBInlineMetricRail
        ariaLabel="下一回合關係候選來源邊界"
        className="mt-3"
        metrics={[
          { label: "草稿關係顯示", value: routeBRawIdentifierExposureLabel(grounding.boundary.rawDraftEdgesIncluded) },
          { label: "客戶可見", value: routeBExternalReturnLabel(grounding.boundary.clientFacingDraftEdgesReturned) },
          { label: "正式格式", value: routeBApprovalLabel(grounding.boundary.formalSchemaApproved) },
          { label: "關係圖寫入", value: routeBWriteBoundaryLabel(grounding.boundary.writesRelationshipGraph) },
        ]}
      />
    </div>
  );
}

function RouteBNextTurnFamilyProfileRuntimeGroundingPanel({
  grounding,
}: {
  grounding: RouteBFamilyProfileRuntimeGrounding;
}) {
  const statusText = routeBCountMapText(grounding.factStatusCounts, "無", routeBFactStatusLabels);

  return (
    <div
      className="py-3"
      data-route-b-next-turn-family-profile-runtime-grounding="true"
      data-route-b-next-turn-family-profile-runtime-grounding-card-free="true"
      data-route-b-next-turn-runtime-grounding-card-free="true"
      data-raw-metadata-included={String(grounding.boundary.rawMetadataIncluded)}
      data-source-reference-ids-included={String(grounding.boundary.sourceReferenceIdsIncluded)}
      data-raw-provider-payload-included={String(grounding.boundary.rawProviderPayloadIncluded)}
      data-writes-relationship-graph={String(grounding.boundary.writesRelationshipGraph)}
      data-writes-visit-plan={String(grounding.boundary.writesVisitPlan)}
      data-writes-confirmed-crm-fact={String(grounding.boundary.writesConfirmedCrmFact)}
    >
      <RouteBInlineMetricRail
        ariaLabel="下一回合人物脈絡來源"
        metrics={[
          { label: "來源", value: "人物脈絡" },
          { label: "人物", value: grounding.profiledMemberCount },
          { label: "線索", value: grounding.fieldCount },
          { label: "未知", value: grounding.unknownFieldCount },
        ]}
      />

      <RouteBInlineMetricRail
        ariaLabel="下一回合人物脈絡確認狀態"
        className="mt-2"
        metrics={[{ label: "確認狀態", value: statusText }]}
      />

      <div className="mt-2 divide-y divide-hairline">
        {grounding.fields.slice(0, 3).map((field) => (
          <div
            key={`${field.memberLabel}-${field.fieldLabel}-${field.valueSummary}`}
            className="py-2"
            data-route-b-next-turn-runtime-row-card-free="true"
          >
            <RouteBInlineMetricRail
              ariaLabel={`${field.memberLabel} 人物脈絡來源列`}
              metrics={[
                { label: "狀態", value: routeBFamilyProfileRuntimeStatusLabel(field.status) },
                { label: "關係", value: field.relationLabel },
              ]}
            />
            <p className="mt-2 line-clamp-2 text-xs font-medium leading-5 text-ink">
              {field.memberLabel}・{field.fieldLabel}
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{field.valueSummary}</p>
          </div>
        ))}
      </div>

      {grounding.unknownPrompts.length ? (
        <p className="mt-2 border-t border-hairline pt-2 text-xs leading-5 text-muted-foreground">
          待釐清：{grounding.unknownPrompts.slice(0, 2).join("・")}
        </p>
      ) : null}

      <RouteBInlineMetricRail
        ariaLabel="下一回合人物脈絡來源邊界"
        className="mt-3"
        metrics={[
          { label: "中繼資料顯示", value: routeBRawIdentifierExposureLabel(grounding.boundary.rawMetadataIncluded) },
          { label: "來源參照", value: routeBSourceReferenceLabel(grounding.boundary.sourceReferenceIdsIncluded) },
          { label: "AI 內容保留", value: routeBProviderBodyRetentionLabel(grounding.boundary.rawProviderPayloadIncluded) },
          { label: "關係圖寫入", value: routeBWriteBoundaryLabel(grounding.boundary.writesRelationshipGraph) },
          { label: "拜訪規劃寫入", value: routeBWriteBoundaryLabel(grounding.boundary.writesVisitPlan) },
          { label: "寫入 CRM 事實", value: routeBWriteBoundaryLabel(grounding.boundary.writesConfirmedCrmFact) },
        ]}
      />
    </div>
  );
}

function routeBFamilyProfileRuntimeStatusLabel(status: RouteBFamilyProfileRuntimeGrounding["fields"][number]["status"]) {
  if (status === "confirmed") return "確認事實";
  if (status === "inference") return "推論";
  return "待確認";
}

function RouteBCharacterRow({ character }: { character: RouteBSessionSnapshot["characters"][number] }) {
  const knownFacts = routeBRecords(character.knownFacts);
  const unknowns = routeBRecords(character.unknowns);
  const personaHints = routeBRecords(character.personaHints);

  return (
    <div className="py-3 first:pt-0 last:pb-0" data-route-b-character-row="true">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{character.displayName}</p>
          <p className="mt-1 text-xs text-muted-foreground">{ROUTE_B_ROLE_LABEL[character.role] ?? character.role}</p>
        </div>
        {character.isFocus ? (
          <Badge className="rounded-full">焦點</Badge>
        ) : (
          <Badge variant="outline" className="rounded-full">NPC</Badge>
        )}
      </div>
      <p className="mt-2 line-clamp-3 text-xs leading-5 text-muted-foreground">{character.publicBrief}</p>
      <RouteBInlineMetricRail
        ariaLabel={`${character.displayName} 舞台角色指標`}
        className="mt-2"
        metrics={[
          { label: "事實", value: knownFacts.length },
          { label: "推論", value: personaHints.length },
          { label: "未知", value: unknowns.length },
        ]}
      />
      {character.statePatchCount ? (
        <p className="mt-2 text-xs font-medium text-muted-foreground">狀態更新 {character.statePatchCount}</p>
      ) : null}
    </div>
  );
}

function RouteBInlineMetricRail({
  ariaLabel,
  className,
  metrics,
}: {
  ariaLabel?: string;
  className?: string;
  metrics: Array<{ label: string; value: number | string }>;
}) {
  return (
    <dl
      className={cn(
        "flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-hairline py-2 text-xs text-muted-foreground",
        className,
      )}
      aria-label={ariaLabel}
      data-route-b-inline-metrics="true"
    >
      {metrics.map((metric) => (
        <div key={metric.label} className="inline-flex min-w-0 items-baseline gap-1.5">
          <dt className="order-2 shrink-0 whitespace-nowrap">{metric.label}</dt>
          <dd className="order-1 min-w-0 max-w-full break-words text-sm font-semibold tabular-nums text-ink">{metric.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function RouteBTurnBubble({ snapshot, turn }: { snapshot: RouteBSessionSnapshot; turn: RouteBSessionSnapshot["turns"][number] }) {
  const isComment = isRouteBCommentTurn(turn);
  const content = isComment ? turn.content.replace(ROUTE_B_COMMENT_PREFIX, "").trim() : turn.content;
  const speaker =
    (isComment ? "情境注記" : null) ??
    snapshot.characters.find((character) => character.routeBCharacterId === turn.speakerRouteBCharacterId)?.displayName ??
    (turn.role === "ADVISOR" || turn.role === "AGENT"
      ? "顧問"
      : turn.role === "DIRECTOR" || turn.role === "SYSTEM"
        ? "導演"
        : turn.role === "NARRATOR"
          ? "旁白"
          : turn.role);
  const scopeLabel = turn.visibilityScope ? ROUTE_B_SCOPE_LABEL[turn.visibilityScope] ?? turn.visibilityScope : "群聊";
  const speakerKind =
    turn.role === "ADVISOR" || turn.role === "AGENT"
      ? "advisor"
      : turn.role === "DIRECTOR" || turn.role === "SYSTEM"
        ? "director"
        : turn.role === "NARRATOR"
          ? "narrator"
          : "character";
  const turnIcon =
    turn.role === "ADVISOR" || turn.role === "AGENT" ? (
      <MessageSquare className="h-3.5 w-3.5" />
    ) : turn.role === "DIRECTOR" || turn.role === "SYSTEM" ? (
      <Gamepad2 className="h-3.5 w-3.5" />
    ) : turn.role === "NARRATOR" ? (
      <Eye className="h-3.5 w-3.5" />
    ) : (
      <UserRound className="h-3.5 w-3.5" />
    );

  if (isComment) {
    const annotationTarget =
      routeBCharacterDisplayName(snapshot, turn.addresseeRouteBCharacterId ?? undefined) ??
      routeBCharacterDisplayName(snapshot, turn.speakerRouteBCharacterId ?? undefined);

    return (
      <div
        className="bg-background/70 px-3 py-2"
        data-route-b-turn-row="true"
        data-route-b-turn-card-free="true"
        data-route-b-turn-role="comment"
        data-route-b-turn-scope={turn.visibilityScope?.toLowerCase() ?? "group"}
        data-route-b-turn-speaker-kind="comment"
        data-route-b-comment-turn="true"
        data-route-b-comment-annotation-row="true"
        data-provider-call-attempted="false"
        data-ai-usage-log-written="false"
        data-writes-confirmed-crm-fact="false"
      >
        <div className="flex items-start gap-2">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink">
            <StickyNote className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground">
              <span className="font-semibold text-ink">{speaker}</span>
              <span>{turn.visibilityScope ? ROUTE_B_SCOPE_LABEL[turn.visibilityScope] ?? turn.visibilityScope : "群聊"}</span>
              {annotationTarget ? <span>對象：{annotationTarget}</span> : null}
              <Popover>
                <PopoverTrigger
                  type="button"
                  aria-label="注記邊界"
                  className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-route-b-comment-boundary-popover="true"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-[min(300px,calc(100vw-2rem))] rounded-none border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
                  data-route-b-comment-boundary-popover-content="true"
                  data-route-b-comment-boundary-popover-content-card-free="true"
                  style={{ backgroundColor: "var(--popover)", opacity: 1 }}
                >
                  <div
                    className="grid gap-2 text-[11px] text-muted-foreground"
                    data-route-b-comment-boundary-copy="advisor"
                    data-route-b-comment-boundary-fields="popover"
                    data-provider-call-attempted="false"
                    data-ai-usage-log-written="false"
                    data-requires-confirmation="true"
                    data-writes-confirmed-crm-fact="false"
                  >
                    <div
                      className="border-y border-hairline bg-background py-2"
                      data-route-b-comment-boundary-header="proof-rail"
                      data-route-b-comment-boundary-header-card-free="true"
                    >
                      <p className="text-sm font-semibold text-ink">注記邊界證明</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        已存注記・不呼叫 AI・不寫 CRM
                      </p>
                    </div>
                    <ContextLine label="AI 呼叫嘗試" value="未嘗試" />
                    <ContextLine label="回覆紀錄" value="未寫入" />
                    <ContextLine label="需顧問確認" value="需要" />
                    <ContextLine label="寫入 CRM 事實" value="不寫入" />
                  </div>
                </PopoverContent>
              </Popover>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{content}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="bg-transparent px-3 py-2"
      data-route-b-turn-row="true"
      data-route-b-turn-card-free="true"
      data-route-b-turn-role={turn.role.toLowerCase()}
      data-route-b-turn-scope={turn.visibilityScope?.toLowerCase() ?? "group"}
      data-route-b-turn-speaker-kind={speakerKind}
      data-provider-call-attempted="false"
      data-ai-usage-log-written="false"
      data-writes-confirmed-crm-fact="false"
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground">
          {turnIcon}
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground"
            data-route-b-turn-metadata="true"
          >
            <span className="font-semibold text-ink">{speaker}</span>
            <span>{scopeLabel}</span>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{content}</p>
        </div>
      </div>
    </div>
  );
}

function RouteBEmptyLane({ body, title }: { body: string; title: string }) {
  return (
    <div
      className="border-y border-hairline bg-background px-3 py-3"
      data-route-b-empty-lane="group"
      data-route-b-empty-lane-card-free="true"
      data-route-b-empty-lane-row="true"
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground"
          data-route-b-empty-lane-icon="true"
        >
          <MessageSquare className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1" data-route-b-empty-lane-copy="true">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
        </div>
        <Popover>
          <PopoverTrigger
            type="button"
            aria-label="群聊空狀態邊界"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-route-b-empty-lane-boundary-popover="true"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[min(300px,calc(100vw-2rem))] border border-hairline bg-popover p-3 opacity-100 shadow-none ring-0 [animation:none]"
            data-route-b-empty-lane-boundary-popover-content="true"
            style={{ backgroundColor: "var(--popover)", opacity: 1 }}
          >
            <div
              className="grid gap-2 text-[11px] text-muted-foreground"
              data-route-b-empty-lane-boundary-copy="advisor"
              data-provider-call-attempted="false"
              data-ai-usage-log-written="false"
              data-requires-confirmation="true"
              data-writes-confirmed-crm-fact="false"
            >
              <ContextLine label="AI 呼叫嘗試" value="未嘗試" />
              <ContextLine label="回覆紀錄" value="未寫入" />
              <ContextLine label="需顧問確認" value="需要" />
              <ContextLine label="寫入 CRM 事實" value="不寫入" />
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

function routeBRecords(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.filter(isRouteBRecord) : [];
}

function isRouteBRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function routeBRecordText(record: Record<string, unknown>): string {
  for (const key of ["summary", "text", "label", "content"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "未命名項目";
}

function routeBRecordField(record: Record<string, unknown>, key: string, fallback: string): string {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value : fallback;
}

function routeBSourceCount(record: Record<string, unknown>): string {
  const sourceRefs = record.sourceRefs;
  return Array.isArray(sourceRefs) ? String(sourceRefs.length) : "0";
}

function routeBFactStatusLabel(status: string): string {
  if (status === "FACT" || status === "CONFIRMED") return "確認事實";
  if (status === "INFERENCE") return "推論";
  return "待確認";
}

function routeBVisibilityScopeLabel(scope: string): string {
  if (scope === "GROUP") return "群聊";
  if (scope === "PRIVATE") return "私聊";
  return "舞台";
}

function latestRouteBTurn(turns: RouteBSessionSnapshot["turns"]) {
  return [...turns]
    .reverse()
    .find(
      (turn) =>
        turn.role !== "DIRECTOR" &&
        (turn.speakerRouteBCharacterId || turn.addresseeRouteBCharacterId),
    );
}

function isRouteBCommentTurn(turn: RouteBSessionSnapshot["turns"][number]) {
  return turn.content.trim().startsWith(ROUTE_B_COMMENT_PREFIX);
}

function routeBVisibilityText(record: Record<string, unknown>): string {
  const label = typeof record.label === "string" ? record.label : routeBRecordText(record);
  const visibleTo = typeof record.visibleTo === "string" ? record.visibleTo : "UNKNOWN";
  const canQuote = record.canBeQuotedInGroup === true ? "可引用" : "不可引用";
  return `${label}・${visibleTo}・${canQuote}`;
}

function routeBMeetingSignalStatusLabel(status: RouteBMeetingSignalGrounding["cards"][number]["status"]): string {
  if (status === "confirmed") return "確認事實";
  if (status === "inference") return "推論";
  return "待確認";
}

function routeBMeetingSignalActionLabel(action: string): string {
  if (action === "CREATE_CONFIRMATION_CARD") return "確認卡";
  if (action === "ASK_IN_NEXT_VISIT") return "補問";
  if (action === "KEEP_AS_CONTEXT") return "脈絡";
  return action || "脈絡";
}

function routeBMeetingSignalPriorityLabel(priority: string): string {
  if (priority === "high") return "高優先";
  if (priority === "medium") return "中優先";
  if (priority === "low") return "低優先";
  return priority || "未分級";
}

function firstRouteBText(value: unknown): string | undefined {
  return routeBRecords(value).map(routeBRecordText).find(Boolean);
}

function routeBCharacterDisplayName(snapshot: RouteBSessionSnapshot, routeBCharacterId?: string): string | undefined {
  if (!routeBCharacterId) return undefined;
  return snapshot.characters.find((character) => character.routeBCharacterId === routeBCharacterId)?.displayName;
}

function nextTurnStatusLabel(status: TheaterRouteBNextTurnDraft["status"]): string {
  if (status === "READY") return "可預覽";
  if (status === "NO_CHARACTER") return "缺角色";
  return "待顧問發話";
}

function routeBNextTurnGuardKindLabel(kind: string): string {
  if (kind === "Guard") return "防護";
  if (kind === "Rationale") return "理由";
  return kind;
}

function isSafeRouteBProviderCandidate(candidate: TheaterRouteBNextTurnAppendCandidate): boolean {
  return (
    candidate.generatedTextAllowed === true &&
    candidate.requiresAdvisorConfirmation === true &&
    candidate.writesConfirmedCrmFact === false &&
    candidate.storesRawProviderPayload === false &&
    candidate.rawPrivateTranscriptIncluded === false &&
    candidate.content.trim().length > 0
  );
}

function isRouteBComplianceReviewIntakePayload(value: unknown): value is RouteBComplianceReviewIntake {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const payload = value as Partial<RouteBComplianceReviewIntake>;
  const reviewBoundary = payload.reviewBoundary;
  const providerBoundary = payload.providerBoundary;

  return (
    payload.agentId === "asai.theater.route_b" &&
    payload.actionId === "route-b-red-line-compliance-review-intake" &&
    payload.registryReadiness === "internal-only" &&
    payload.sourceActionId === "route-b-red-line-action-feedback-consumption" &&
    Array.isArray(payload.candidates) &&
    reviewBoundary?.createsFormalFinding === false &&
    reviewBoundary.triggersExternalNotification === false &&
    reviewBoundary.writesConfirmedCrmFact === false &&
    providerBoundary?.providerCallAttempted === false &&
    providerBoundary.aiUsageLogWritten === false
  );
}

function isRouteBRedLineActionPersistencePayload(value: unknown): value is RouteBRedLineActionPersistenceState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const payload = value as Partial<RouteBRedLineActionPersistenceState>;

  return (
    payload.agentId === "asai.theater.route_b" &&
    payload.actionId === "route-b-severe-red-line-action-persistence" &&
    payload.registryReadiness === "internal-only" &&
    payload.sourceActionId === "route-b-severe-red-line-action-workflow" &&
    Array.isArray(payload.records) &&
    payload.records.every(
      (record) =>
        Boolean(record) &&
        typeof record === "object" &&
        !Array.isArray(record) &&
        typeof record.ruleId === "string" &&
        typeof record.state === "string" &&
        typeof record.advisorReasonCode === "string" &&
        typeof record.updatedAt === "string",
    )
  );
}

function nextTurnGuardLines(snapshot: RouteBSessionSnapshot, draft: TheaterRouteBNextTurnDraft): string[] {
  const guard = draft.nextTurn.guardEvidence;
  if (!guard) return [];

  const lines: string[] = [];
  if (guard.namedAddresseeMustAnswer) {
    lines.push(`被點名角色必答：${guard.namedAddresseeFound ? "找到指定對象" : "未找到指定對象"}`);
  }
  if (guard.consecutiveSpeakerBlockedCharacterIds.length) {
    const names = guard.consecutiveSpeakerBlockedCharacterIds
      .map((id) => routeBCharacterDisplayName(snapshot, id) ?? id)
      .join("、");
    lines.push(`防連續搶話：本回合避開 ${names}`);
  }
  if (guard.consecutiveSpeakerOverrideForNamedAddressee) {
    lines.push("被點名對象覆蓋連續發言限制，但仍只產生 provider-disabled preview。");
  }
  lines.push(`私聊歷史範圍：${guard.privateHistoryScopedToAddressee ? "只含指定對象可見內容" : "需要檢查"}`);

  return lines;
}

function LegacyHeaderMetaPopover({
  isCompleted,
  personaInfo,
  session,
}: {
  isCompleted: boolean;
  personaInfo: ReturnType<typeof theaterService.getPersonaDetails>;
  session: TheaterSession;
}) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="演練資訊"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-theater-legacy-header-meta-trigger="true"
      >
        <Info className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-theater-legacy-header-meta-popover="true"
        data-theater-legacy-header-meta-popover-card-free="true"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
            <Gamepad2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">劇場舞台</p>
            <p className="mt-1 truncate text-sm font-semibold text-ink">{session.clientName}</p>
          </div>
        </div>
        <div
          className="mt-3 divide-y divide-hairline border-y border-hairline text-sm"
          data-theater-legacy-header-meta-rows="true"
          data-theater-legacy-header-meta-rows-surface="row-list"
        >
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-muted-foreground">角色</span>
            <span className="truncate text-right font-medium text-ink">{personaInfo.label}</span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-muted-foreground">難度</span>
            <span className="font-medium text-ink">{session.difficulty}</span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-muted-foreground">狀態</span>
            <span className="font-medium text-ink">{isCompleted ? "已完成" : "演練中"}</span>
          </div>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">{personaInfo.style}</p>
      </PopoverContent>
    </Popover>
  );
}

function TensionPill({ value }: { value: number }) {
  return (
    <div className="min-w-40 rounded-full border border-hairline bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted-foreground">
        <span>緊張度</span>
        <span className="tabular-nums text-ink">{value}%</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-muted">
        <div className="h-1.5 rounded-full bg-ink transition-all" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function EmptyConversation({ personaLabel }: { personaLabel: string }) {
  return (
    <div
      className="flex items-start gap-3 border-y border-hairline py-4 text-left"
      data-theater-legacy-empty-chat="true"
      data-theater-legacy-empty-chat-card-free="true"
      data-theater-legacy-empty-chat-surface="opening-cue"
    >
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">模擬開始，客戶是{personaLabel}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">先用一句開場或核心問題切入，觀察緊張度如何變化。</p>
      </div>
    </div>
  );
}

function ConversationTurn({ turn }: { turn: TheaterTurn }) {
  const isAgent = turn.role === "agent";
  return (
    <li
      className="flex gap-3 py-4"
      data-theater-legacy-transcript-turn="true"
      data-theater-legacy-transcript-turn-card-free="true"
      data-theater-legacy-transcript-turn-role={turn.role}
    >
      <div
        className={cn(
          "mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline",
          isAgent ? "bg-ink text-paper" : "bg-background text-muted-foreground",
        )}
      >
        {isAgent ? <UserRound className="h-4 w-4" aria-hidden="true" /> : <BrainCircuit className="h-4 w-4" aria-hidden="true" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {isAgent ? "顧問" : "客戶"}
          </p>
          {turn.tensionDelta !== undefined && turn.tensionDelta !== 0 ? (
            <p className="text-xs tabular-nums text-muted-foreground">
              緊張度 {turn.tensionDelta > 0 ? `+${turn.tensionDelta}` : turn.tensionDelta}%
            </p>
          ) : null}
        </div>
        <p
          className={cn(
            "mt-2 whitespace-pre-wrap text-sm leading-6",
            isAgent ? "text-ink" : "text-muted-foreground",
          )}
          data-theater-legacy-transcript-turn-content="true"
        >
          {turn.content}
        </p>
      </div>
    </li>
  );
}

function TypingTurn() {
  return (
    <li className="flex py-4" data-theater-legacy-typing-row="true" data-theater-legacy-transcript-typing-row="true">
      <div className="flex gap-3">
        <div className="mt-1 flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
          <BrainCircuit className="h-4 w-4" />
        </div>
        <div
          className="border-y border-hairline bg-paper px-4 py-3"
          data-theater-legacy-typing-strip="true"
          data-theater-legacy-typing-strip-card-free="true"
        >
          <div className="flex gap-1" aria-label="客戶正在回應">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
          </div>
        </div>
      </div>
    </li>
  );
}

function LegacySessionSideRail({
  isCompleted,
  personaInfo,
  score,
  session,
  spinSummary,
}: {
  isCompleted: boolean;
  personaInfo: ReturnType<typeof theaterService.getPersonaDetails>;
  score?: TheaterScore;
  session: TheaterSession;
  spinSummary?: string;
}) {
  const average = score ? Math.round(SCORE_ITEMS.reduce((sum, item) => sum + score[item.key], 0) / SCORE_ITEMS.length) : null;

  return (
    <section
      id="legacy-theater-feedback"
      className="scroll-mt-6 border-y border-hairline bg-paper/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      tabIndex={-1}
      aria-label={score ? "評分摘要" : "評分回饋"}
      data-theater-legacy-side-rail="true"
      data-theater-legacy-side-rail-card-free="true"
      data-theater-legacy-side-rail-layout="single-surface"
      data-theater-legacy-side-rail-score={score ? "ready" : "pending"}
    >
      <div className="p-4" data-theater-legacy-feedback-rail="true">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Feedback</p>
            <h2 className="mt-1 text-sm font-semibold text-ink">{score ? "評分摘要" : "評分回饋"}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2" data-theater-legacy-side-rail-command-strip="true">
            <LegacySideRailContextPopover
              personaInfo={personaInfo}
              session={session}
              spinSummary={spinSummary}
            />
            {score ? (
              <span className="text-2xl font-semibold tabular-nums text-ink">{average}</span>
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                <CircleAlert className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>

        {score ? (
          <LegacyFeedbackSummary score={score} />
        ) : (
          <p className="mt-3 text-sm leading-6 text-muted-foreground" data-theater-legacy-feedback-pending="true">
            {isCompleted ? "這場演練尚未取得評分資料。" : "結束演練後會生成摘要分數、錯失契機與建議說法。"}
          </p>
        )}
      </div>
    </section>
  );
}

function LegacySideRailContextPopover({
  personaInfo,
  session,
  spinSummary,
}: {
  personaInfo: ReturnType<typeof theaterService.getPersonaDetails>;
  session: TheaterSession;
  spinSummary?: string;
}) {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              aria-label="查看演練脈絡"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              data-theater-legacy-side-rail-context-trigger="true"
            />
          }
        >
          <BrainCircuit className="h-4 w-4" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>演練脈絡</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-theater-legacy-side-rail-context-popover="true"
        data-theater-legacy-side-rail-context-popover-card-free="true"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
            <BrainCircuit className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">演練脈絡</p>
            <p className="mt-1 text-sm font-semibold text-ink">{session.clientName}</p>
          </div>
        </div>
        <div
          className="mt-3 divide-y divide-hairline border-y border-hairline text-sm"
          data-theater-legacy-side-rail-context-rows="true"
          data-theater-legacy-side-rail-context-rows-surface="row-list"
        >
          <LegacyContextLine label="角色" value={personaInfo.label} />
          <LegacyContextLine label="難度" value={session.difficulty} />
          <LegacyContextLine label="狀態" value={session.status === "COMPLETED" ? "已完成" : "演練中"} />
          <LegacyContextLine label="緊張度" value={`${session.tension}%`} />
          <LegacyContextLine label="SPIN 摘要" value={spinSummary ? "已連結" : "無摘要"} />
        </div>
        <ul className="mt-3 divide-y divide-hairline border-y border-hairline text-sm" data-theater-legacy-side-rail-trait-list="true">
          {personaInfo.traits.map((trait) => (
            <li key={trait} className="py-2 text-muted-foreground">
              {trait}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          {spinSummary ?? "這場演練沒有可顯示的 SPIN 摘要。"}
        </p>
      </PopoverContent>
    </Popover>
  );
}

function LegacyContextLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-semibold text-ink">{value}</span>
    </div>
  );
}

function ContextLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3 last:border-b-0 last:pb-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-semibold text-ink">{value}</span>
    </div>
  );
}

function LegacyFeedbackSummary({ score }: { score: TheaterScore }) {
  return (
    <div className="mt-4" data-theater-legacy-feedback-ready="true">
      <div
        className="divide-y divide-hairline border-y border-hairline"
        data-theater-legacy-score-rows="true"
        data-theater-legacy-score-rows-surface="row-list"
      >
        {SCORE_ITEMS.map((item) => {
          const value = score[item.key];
          return (
            <div key={item.key} className="py-3" data-theater-legacy-score-row="true">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="text-sm font-semibold tabular-nums text-ink">{value}</p>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-muted">
                <div className="h-1.5 rounded-full bg-ink" style={{ width: `${Math.min(100, Math.max(0, value * 10))}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="mt-3 flex items-center gap-2"
        data-theater-legacy-feedback-actions="true"
        data-theater-legacy-feedback-actions-surface="single-popover"
      >
        <FeedbackDetailsMenu score={score} />
      </div>
    </div>
  );
}

function FeedbackDetailsMenu({ score }: { score: TheaterScore }) {
  const detailGroups: Array<{
    icon: typeof CircleAlert;
    id: "missed-opportunities" | "improved-phrasing";
    items: string[];
    title: string;
  }> = [
    {
      icon: CircleAlert,
      id: "missed-opportunities",
      items: score.missedOpportunities,
      title: `錯失契機・${score.missedOpportunities.length} 項`,
    },
    {
      icon: Sparkles,
      id: "improved-phrasing",
      items: score.improvedPhrasing,
      title: `建議說法・${score.improvedPhrasing.length} 項`,
    },
  ];

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              aria-label="查看回饋細節"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              data-theater-legacy-feedback-detail-menu-trigger="true"
            />
          }
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>回饋細節</TooltipContent>
      </Tooltip>
      <PopoverContent
        aria-labelledby="legacy-feedback-detail-menu-title"
        align="end"
        className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-theater-legacy-feedback-detail-menu-popover="true"
        data-theater-legacy-feedback-detail-menu-popover-card-free="true"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">評分細節</p>
            <p id="legacy-feedback-detail-menu-title" className="mt-1 text-sm font-semibold text-ink">
              錯失契機與建議說法
            </p>
          </div>
        </div>
        <div
          className="mt-3 divide-y divide-hairline border-y border-hairline text-sm"
          data-theater-legacy-feedback-detail-menu-sections="true"
          data-theater-legacy-feedback-detail-menu-sections-surface="row-list"
        >
          {detailGroups.map(({ icon: Icon, id, items, title }) => (
            <section key={id} className="py-3 first:pt-0 last:pb-0" data-theater-legacy-feedback-detail-section={id}>
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink">{title}</h3>
              </div>
              <ul className="mt-2 space-y-2">
                {items.map((item) => (
                  <li key={item} className="leading-6 text-muted-foreground">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function QuickstartTheaterView({
  score,
  session,
  turns,
}: {
  score?: TheaterScore;
  session: TheaterSession;
  turns: TheaterTurn[];
}) {
  const step = getQuickstartStep("theater");
  const fixture = getQuickstartTheaterFixture(session.id, session.spinSessionId);
  const displayTurns = turns.length ? turns : fixture.turns;
  const displayScore = score ?? fixture.score;
  const personaInfo = theaterService.getPersonaDetails(session.personaType);
  const clientTurn = displayTurns.find((turn) => turn.role === "client") ?? fixture.turns[0];
  const agentTurn = displayTurns.find((turn) => turn.role === "agent") ?? fixture.turns[1];
  const averageScore = Math.round(
    (displayScore.empathy +
      displayScore.questioning +
      displayScore.clarity +
      displayScore.objectionHandling +
      displayScore.closing) /
      5,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 pb-28 sm:px-6 lg:px-8">
      <SpotlightTour steps={theaterTourSteps} />

      <QuickstartGuide
        currentStepId="theater"
        compact
        nextHref={`/reports?clientId=${session.clientId}&spinId=${session.spinSessionId}&theaterId=${session.id}&autoCreate=true&demo=quickstart`}
      />

      <section className="border-y border-hairline py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Quickstart Theater</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">{step.screenTitle}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.bodyCopy}</p>
      </section>

      <section data-tour="theater-persona" className="border-y border-hairline py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Persona</p>
            <p className="mt-1 text-lg font-semibold text-ink">{personaInfo.label}</p>
          </div>
          <Badge variant="outline" className="rounded-full">平均 {averageScore}</Badge>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{personaInfo.style}</p>
      </section>

      <div className="border-y border-hairline divide-y divide-hairline">
        <section data-tour="client-objection" className="py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">客戶疑慮</p>
          <p className="mt-2 text-sm font-semibold leading-6 text-ink">{clientTurn.content}</p>
        </section>

        <section data-tour="agent-response" className="py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">建議說法</p>
          <p className="mt-2 text-sm font-semibold leading-6 text-ink">
            {displayScore.improvedPhrasing[0] ?? agentTurn.content}
          </p>
        </section>
      </div>
    </div>
  );
}

function TheaterSessionMissing({ isQuickstart }: { isQuickstart: boolean }) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-hairline">
        <BrainCircuit className="h-5 w-5 text-muted-foreground" />
      </div>
      <h1 className="mt-5 text-lg font-semibold text-ink">{isQuickstart ? "載入 Quickstart AI 劇場演練..." : "找不到演練"}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">請回 AI 劇場演練中心重新建立一場演練。</p>
      <Button type="button" variant="mono" className="mt-5 rounded-full" onClick={() => window.location.assign("/theater")}>
        回 AI 劇場演練
      </Button>
    </div>
  );
}

function TheaterSessionReadError({ message }: { message: string }) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-hairline">
        <CircleAlert className="h-5 w-5 text-muted-foreground" />
      </div>
      <h1 className="mt-5 text-lg font-semibold text-ink">劇場舞台暫時無法讀取</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{message}</p>
      <Button type="button" variant="mono" className="mt-5 rounded-full" onClick={() => window.location.assign("/theater")}>
        回 AI 劇場演練
      </Button>
    </div>
  );
}

function TheaterSessionLoading() {
  return <div className="p-10 text-center text-sm font-medium text-muted-foreground">載入 AI 劇場演練...</div>;
}
