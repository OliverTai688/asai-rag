"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useAssistantStore } from "@/domains/assistant/store";
import { useClientStore } from "@/domains/client/store";
import { assistantService } from "@/domains/assistant/service";
import type {
  AssistantMessage,
  AssistantStreamEvent,
  AssistantRunStep,
  AssistantArtifact,
  AssistantSuggestion,
  Conversation,
} from "@/domains/assistant/types";
import { StepTrail, VisitPackageCard } from "./assistant-artifacts";
import {
  Bot,
  X,
  Sparkles,
  ArrowRight,
  SquarePen,
  Clock,
  Trash2,
  MessageSquare,
  Info,
  Theater,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormattedTime } from "@/components/ui/formatted-time";
import { AssistantInsights } from "./assistant-insights";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

async function describeChatError(res: Response): Promise<{ message: string; shouldRelogin: boolean }> {
  let code: string | undefined;
  let serverMessage: string | undefined;
  try {
    const data = await res.json();
    code = typeof data?.error === "string" ? data.error : undefined;
    serverMessage = typeof data?.message === "string" ? data.message : undefined;
  } catch {
    // ignore non-JSON error bodies
  }

  if (res.status === 401 || code === "UNAUTHENTICATED") {
    return { message: "登入狀態已失效，請重新登入後再使用助理。", shouldRelogin: true };
  }
  if (res.status === 429) {
    return { message: serverMessage ?? "AI 使用額度已用完，請聯絡管理員或升級方案。", shouldRelogin: false };
  }
  if (res.status === 400) {
    return { message: "訊息格式不正確，請重新輸入後再送出。", shouldRelogin: false };
  }
  return { message: serverMessage ?? "助理暫時無法回應，請稍後再試。", shouldRelogin: false };
}

function parseStreamEvent(line: string): AssistantStreamEvent | null {
  try {
    return JSON.parse(line) as AssistantStreamEvent;
  } catch {
    return null;
  }
}

/**
 * Apply one streamed event to the in-flight assistant message. Steps and
 * artifacts are written straight to the store (so they render live); the final
 * text / error are returned to the caller for the typewriter / toast.
 */
function applyStreamEvent(event: AssistantStreamEvent): { text?: string; error?: string } {
  const store = useAssistantStore.getState();
  const conv = store.conversations.find((c) => c.id === store.activeConversationId);
  const last = conv?.messages[conv.messages.length - 1];

  switch (event.type) {
    case "step": {
      const existing: AssistantRunStep[] = last?.steps ?? [];
      const idx = existing.findIndex((s) => s.id === event.id);
      const nextSteps: AssistantRunStep[] =
        idx >= 0
          ? existing.map((s, i) =>
              i === idx ? { ...s, status: event.status, label: event.label ?? s.label } : s,
            )
          : [...existing, { id: event.id, label: event.label ?? "", status: event.status }];
      store.patchLastMessage({ steps: nextSteps });
      return {};
    }
    case "artifact": {
      const existing: AssistantArtifact[] = last?.artifacts ?? [];
      store.patchLastMessage({ artifacts: [...existing, event.artifact] });
      return {};
    }
    case "text":
      return { text: event.content };
    case "error":
      return { error: event.message };
    default:
      return {};
  }
}

export function GlobalAssistant() {
  const pathname = usePathname();
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const wasPanelOpenRef = useRef(false);

  const {
    conversations,
    activeConversationId,
    addMessage,
    createConversation,
    switchConversation,
    deleteConversation,
    isPanelOpen,
    togglePanel,
    suggestions,
    setSuggestions
  } = useAssistantStore();

  const messages = useMemo(
    () => conversations.find(c => c.id === activeConversationId)?.messages ?? [],
    [activeConversationId, conversations]
  );

  // Surface the active client when viewing a /crm/<clientId> page so the assistant
  // can ground questions about that specific client (incl. "X是誰" / pronoun follow-ups).
  const crmClientId = useMemo(() => {
    const match = pathname.match(/^\/crm\/([^/]+)/);
    return match?.[1];
  }, [pathname]);
  const activeClientName = useClientStore((state) =>
    crmClientId ? state.getClientById(crmClientId)?.name : undefined,
  );

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeTab, setActiveTab] = useState("insights");
  const [showHistory, setShowHistory] = useState(false);
  // Id of the assistant message currently being revealed with the typewriter
  // effect. Drives the blinking caret and suppresses the "awaiting" dots.
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const messageIdCounter = useRef(0);
  const typewriterRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prefersReducedMotion = useReducedMotion();

  // Clear any running typewriter interval when the panel unmounts.
  useEffect(() => {
    return () => {
      if (typewriterRef.current) clearInterval(typewriterRef.current);
    };
  }, []);

  // Reveal the assistant's reply progressively, like a copilot typing back.
  // Speed adapts to length so short replies feel snappy and long ones stay
  // under a couple of seconds. Reduced-motion users get the full text at once.
  const revealReply = useCallback(
    (messageId: string, fullText: string) =>
      new Promise<void>((resolve) => {
        if (typewriterRef.current) {
          clearInterval(typewriterRef.current);
          typewriterRef.current = null;
        }

        if (prefersReducedMotion || fullText.length <= 2) {
          useAssistantStore.getState().updateLastMessage(fullText);
          resolve();
          return;
        }

        setStreamingId(messageId);
        const total = fullText.length;
        const step = Math.min(6, Math.max(1, Math.ceil(total / 60)));
        let index = 0;

        typewriterRef.current = setInterval(() => {
          index = Math.min(total, index + step);
          useAssistantStore.getState().updateLastMessage(fullText.slice(0, index));
          if (index >= total) {
            if (typewriterRef.current) clearInterval(typewriterRef.current);
            typewriterRef.current = null;
            setStreamingId(null);
            resolve();
          }
        }, 24);
      }),
    [prefersReducedMotion],
  );

  useEffect(() => {
    const context = { route: pathname };
    const nextSuggestions = assistantService.getStaticSuggestions(context);
    setSuggestions(nextSuggestions);
  }, [pathname, setSuggestions]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  useEffect(() => {
    const wasPanelOpen = wasPanelOpenRef.current;

    if (isPanelOpen && !wasPanelOpen) {
      const activeElement = document.activeElement;
      restoreFocusRef.current = activeElement instanceof HTMLElement ? activeElement : null;

      window.requestAnimationFrame(() => {
        if (window.matchMedia("(max-width: 1023px)").matches) {
          closeButtonRef.current?.focus({ preventScroll: true });
        }
      });
    }

    if (!isPanelOpen && wasPanelOpen) {
      const savedFocus = restoreFocusRef.current;
      const isMobileViewport = window.matchMedia("(max-width: 1023px)").matches;
      const mobileMenuTrigger = document.querySelector<HTMLElement>(
        '[data-top-bar-mobile-menu-trigger="true"], [data-mobile-menu-trigger="true"], [aria-label="開啟導覽選單"]'
      );
      const savedFocusTarget =
        savedFocus && savedFocus.isConnected && savedFocus.getClientRects().length > 0
          ? savedFocus
          : null;
      const restoreTarget = isMobileViewport ? mobileMenuTrigger ?? savedFocusTarget : savedFocusTarget ?? mobileMenuTrigger;

      window.requestAnimationFrame(() => {
        restoreTarget?.focus({ preventScroll: true });
      });
    }

    wasPanelOpenRef.current = isPanelOpen;
  }, [isPanelOpen]);

  useEffect(() => {
    if (!isPanelOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (!window.matchMedia("(max-width: 1023px)").matches) return;

      const openAssistantPopover = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-global-assistant-history="true"], [data-global-assistant-info-popover="true"], [data-global-assistant-suggestions-popover="true"], [data-global-assistant-heat-popover="true"], [data-global-assistant-workbench-switch-popover="true"]'
        ),
      ].some((node) => node.getClientRects().length > 0);

      if (openAssistantPopover) return;

      event.preventDefault();
      setShowHistory(false);
      togglePanel(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isPanelOpen, togglePanel]);

  const handleSend = async (overrideInput?: string) => {
    const text = overrideInput || input;
    if (!text.trim() || isTyping) return;
    setActiveTab("chat");
    setShowHistory(false);

    const userMsg: AssistantMessage = {
      id: `user-${activeConversationId ?? "new"}-${messageIdCounter.current++}`,
      role: 'user',
      content: text.trim(),
      createdAt: new Date().toISOString(),
    };

    const currentMessages = messages;
    setInput("");
    addMessage(userMsg);
    setIsTyping(true);

    const assistantMsg: AssistantMessage = {
      id: `assistant-${activeConversationId ?? "new"}-${messageIdCounter.current++}`,
      role: 'assistant',
      content: "",
      createdAt: new Date().toISOString(),
    };

    // Empty placeholder — while it is blank the bouncing dots stand in for it.
    addMessage({ ...assistantMsg });

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...currentMessages, userMsg],
          context: {
            route: pathname,
            conversationId: activeConversationId ?? undefined,
            clientId: crmClientId,
            clientName: activeClientName,
          }
        }),
      });

      if (!res.ok) {
        const { message, shouldRelogin } = await describeChatError(res);
        useAssistantStore.getState().replaceLastMessage({ ...assistantMsg, content: message });
        toast.error(message);
        if (shouldRelogin) {
          router.push("/login");
        }
        return;
      }

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      // The server streams newline-delimited JSON events (step / artifact / text).
      // We apply steps + artifacts to the assistant message live so the reasoning
      // trail appears as it happens, and hold the final text for the typewriter.
      let buffer = "";
      let finalText = "";
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          if (!line) continue;
          const event = parseStreamEvent(line);
          if (!event) continue;
          const outcome = applyStreamEvent(event);
          if (outcome.text !== undefined) finalText = outcome.text;
          if (outcome.error !== undefined) streamError = outcome.error;
        }
      }
      const tail = buffer.trim();
      if (tail) {
        const event = parseStreamEvent(tail);
        if (event) {
          const outcome = applyStreamEvent(event);
          if (outcome.text !== undefined) finalText = outcome.text;
          if (outcome.error !== undefined) streamError = outcome.error;
        }
      }

      if (streamError) {
        useAssistantStore.getState().patchLastMessage({ content: streamError });
        toast.error(streamError);
        return;
      }

      const tools = assistantService.parseTools(finalText);
      tools.forEach(tool => {
        if (tool.action === 'NAVIGATE') {
          toast.info(`正在導航至 ${tool.params}`);
          router.push(tool.params);
        }
      });

      const finalContent = assistantService.cleanResponse(finalText);
      await revealReply(assistantMsg.id, finalContent);

    } catch {
      const message = "助理連線失敗，請稍後再試。";
      useAssistantStore.getState().replaceLastMessage({ ...assistantMsg, content: message });
      toast.error(message);
    } finally {
      setIsTyping(false);
    }
  };

  const handleNewChat = () => {
    createConversation();
    setActiveTab("chat");
    setShowHistory(false);
  };

  const handleHistoryOpenChange = (open: boolean) => {
    setShowHistory(open);
    if (open) setActiveTab("chat");
  };

  const handleCloseAssistant = () => {
    setShowHistory(false);
    togglePanel(false);
  };

  // Show the bouncing dots only while waiting for the very first stream event;
  // once a step / text / artifact lands, the reasoning trail takes over.
  const lastMessage = messages[messages.length - 1];
  const awaitingFirstEvent =
    isTyping &&
    !streamingId &&
    (!lastMessage ||
      lastMessage.role !== 'assistant' ||
      (lastMessage.content.length === 0 &&
        (lastMessage.steps?.length ?? 0) === 0 &&
        (lastMessage.artifacts?.length ?? 0) === 0));

  return (
    <>
      {isPanelOpen ? (
        <button
          type="button"
          aria-label="關閉誠問 AI 助手背景"
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-[1px] transition-opacity motion-reduce:transition-none lg:hidden"
          onClick={handleCloseAssistant}
          data-global-assistant-mobile-backdrop="true"
          data-global-assistant-mobile-backdrop-card-free="true"
        />
      ) : null}
      <div
        ref={panelRef}
        className={cn(
          "z-30 flex h-full flex-col overflow-hidden border-r border-hairline bg-background transition-all duration-300 motion-reduce:transition-none lg:relative max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-50 max-lg:h-[100dvh] max-lg:max-w-[calc(100vw-2rem)] max-lg:border-l max-lg:border-r-0 max-lg:shadow-none",
          isPanelOpen
            ? "opacity-100 lg:w-80 max-lg:w-[min(100vw,22rem)] max-lg:translate-x-0"
            : "border-none opacity-0 lg:w-0 max-lg:w-[min(100vw,22rem)] max-lg:translate-x-full max-lg:pointer-events-none"
        )}
        data-global-assistant-panel="true"
        data-global-assistant-panel-card-free="true"
        data-global-assistant-mobile-surface="overlay"
        data-global-assistant-panel-state={isPanelOpen ? "open" : "closed"}
        data-global-assistant-responsive-surface="mobile-overlay desktop-rail"
        data-global-assistant-focus-managed="true"
      >
      <div className="flex h-full w-full min-w-0 flex-col lg:min-w-[20rem]">
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between border-b border-hairline bg-background px-4 py-3"
          data-global-assistant-header="true"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-paper text-ink">
              <Bot className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="truncate text-sm font-semibold leading-tight text-ink">誠問 AI</h2>
              <Popover>
                <PopoverTrigger
                  aria-label="誠問 AI 工作台資訊"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-global-assistant-info-trigger="true"
                >
                  <Info className="h-3.5 w-3.5" />
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
                  data-global-assistant-info-popover="true"
                  data-global-assistant-info-popover-card-free="true"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Sincere Question Copilot</p>
                  <p className="mt-2 text-sm leading-6 text-ink">
                    {activeClientName ? `目前聚焦：${activeClientName}` : "依目前工作頁面提供摘要、導覽與下一步建議。"}
                  </p>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <AssistantWorkbenchSwitchPopover />
            <Popover open={showHistory} onOpenChange={handleHistoryOpenChange}>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <PopoverTrigger
                      aria-label={showHistory ? "關閉對話歷史" : "開啟對話歷史"}
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        showHistory && "bg-paper-2 text-ink"
                      )}
                      data-global-assistant-history-trigger="true"
                    />
                  }
                >
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                </TooltipTrigger>
                <TooltipContent side="bottom">對話歷史</TooltipContent>
              </Tooltip>
              <AssistantHistoryPopoverContent
                activeConversationId={activeConversationId}
                conversations={conversations}
                onDelete={deleteConversation}
                onSwitch={(conversationId) => {
                  switchConversation(conversationId);
                  setShowHistory(false);
                }}
              />
            </Popover>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNewChat}
              aria-label="開始新對話"
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-ink"
            >
              <SquarePen className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Button>
            <Button
              ref={closeButtonRef}
              variant="ghost"
              size="icon"
              onClick={handleCloseAssistant}
              aria-label="關閉誠問 AI 助手"
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-ink"
              data-global-assistant-close="true"
              data-global-assistant-close-button="true"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar"
        >
          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); if (v !== "chat") setShowHistory(false); }} className="w-full">
            <TabsList
              variant="line"
              className="mb-4 grid h-9 w-full grid-cols-2 rounded-none border-y border-hairline bg-background p-0"
              data-global-assistant-tab-rail-card-free="true"
              data-global-assistant-tab-rail-surface="icon-tabs"
            >
              <Tooltip>
                <TooltipTrigger
                  render={
                    <TabsTrigger
                      value="insights"
                      aria-label="AI 洞察"
                      className="rounded-none text-muted-foreground data-active:bg-ink data-active:text-paper"
                      data-global-assistant-tab-trigger="insights"
                      data-global-assistant-tab-trigger-icon-only="true"
                    >
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="sr-only">AI 洞察</span>
                    </TabsTrigger>
                  }
                />
                <TooltipContent side="bottom">AI 洞察</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <TabsTrigger
                      value="chat"
                      aria-label="智能對話"
                      className="rounded-none text-muted-foreground data-active:bg-ink data-active:text-paper"
                      data-global-assistant-tab-trigger="chat"
                      data-global-assistant-tab-trigger-icon-only="true"
                    >
                      <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span className="sr-only">智能對話</span>
                    </TabsTrigger>
                  }
                />
                <TooltipContent side="bottom">智能對話</TooltipContent>
              </Tooltip>
            </TabsList>

            <TabsContent value="insights" className="mt-0 animate-in fade-in slide-in-from-left-4 duration-300">
              <AssistantInsights />
            </TabsContent>

            <TabsContent
              value="chat"
              className="mt-0 space-y-4 animate-in fade-in slide-in-from-right-4 duration-300"
              data-global-assistant-chat="true"
            >
              {messages.length === 0 && (
                <div
                  className="border-y border-hairline py-10 text-center"
                  data-global-assistant-empty-state="true"
                  data-global-assistant-chat-empty="true"
                  data-global-assistant-empty-state-card-free="true"
                >
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-background text-ink">
                    <Sparkles className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="mt-4">
                    <h4 className="text-[15px] font-semibold text-ink">有什麼我可以幫您的？</h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      可詢問此頁重點，或請我帶你到下一個工作區。
                    </p>
                  </div>
                </div>
              )}

              {messages.map((m) => {
                const isAssistant = m.role === 'assistant';
                const hasContent = m.content.length > 0;
                const steps = m.steps ?? [];
                const artifacts = m.artifacts ?? [];

                // A blank assistant message with no steps / artifacts is the
                // placeholder awaiting a reply — the dots represent it.
                if (isAssistant && !hasContent && steps.length === 0 && artifacts.length === 0) {
                  return null;
                }

                const caret =
                  m.id === streamingId
                    ? '<span class="inline-block w-[2px] h-[1em] -mb-[2px] ml-0.5 align-baseline bg-current animate-pulse rounded-full"></span>'
                    : '';

                return (
                  <div
                    key={m.id}
                    className={cn("flex flex-col", m.role === 'user' ? "items-end" : "items-start")}
                    data-global-assistant-message-row="true"
                    data-global-assistant-message-role={m.role}
                  >
                    {isAssistant && steps.length > 0 && <StepTrail steps={steps} />}

                    {hasContent && (
                      <div className={cn(
                        "max-w-[90%] border-y border-hairline px-3 py-2 text-sm leading-relaxed shadow-none whitespace-pre-wrap",
                        m.role === 'user'
                          ? "bg-paper text-ink font-medium"
                          : "bg-ink text-paper"
                      )}
                        data-global-assistant-message="true"
                        data-global-assistant-message-card-free="true"
                        dangerouslySetInnerHTML={{
                          __html: m.content
                            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                            .replace(/\n/g, '<br/>') + caret
                        }}
                      />
                    )}

                    {isAssistant && artifacts.map((a) => (
                      <div key={a.id} className="mt-2 w-full max-w-full">
                        {a.kind === 'visit_package' && <VisitPackageCard artifact={a} />}
                      </div>
                    ))}

                    <span className="mt-1 text-[9px] font-semibold uppercase tracking-tighter text-muted-foreground">
                      {m.role} · <FormattedTime isoString={m.createdAt} />
                    </span>
                  </div>
                );
              })}

              {awaitingFirstEvent && (
                <div
                  className="flex items-center gap-1.5 border-y border-hairline py-2 pl-1"
                  aria-label="誠問 AI 正在整理回覆"
                  data-global-assistant-typing="true"
                  data-global-assistant-typing-card-free="true"
                >
                  <div className="h-1.5 w-1.5 rounded-full bg-ink animate-bounce [animation-delay:-0.3s]" />
                  <div className="h-1.5 w-1.5 rounded-full bg-ink animate-bounce [animation-delay:-0.15s]" />
                  <div className="h-1.5 w-1.5 rounded-full bg-ink animate-bounce" />
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Input Area */}
        <div
          className="shrink-0 border-t border-hairline bg-background px-4 py-3"
          data-global-assistant-composer="true"
          data-global-assistant-composer-card-free="true"
        >
          <div
            className="flex items-end gap-2 border-y border-hairline bg-background py-2"
            data-global-assistant-command-dock="true"
            data-global-assistant-command-dock-card-free="true"
            data-global-assistant-command-dock-surface="rail"
          >
            {!showHistory && suggestions.length > 0 ? (
              <AssistantSuggestionPopover suggestions={suggestions} onSelect={handleSend} />
            ) : null}
            <Textarea
              placeholder="輸入指令或問題"
              className="min-h-11 max-h-[120px] flex-1 resize-none rounded-none border-0 bg-transparent px-0 py-2 text-sm font-medium text-ink shadow-none placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-0 disabled:bg-transparent dark:bg-transparent dark:disabled:bg-transparent"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.key === "Process") {
                  return;
                }

                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              aria-label="輸入誠問 AI 助手訊息"
              data-global-assistant-input="true"
            />
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label="送出誠問 AI 助手訊息"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                    disabled={!input.trim() || isTyping}
                    onClick={() => handleSend()}
                    data-global-assistant-send="true"
                  />
                }
              >
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </TooltipTrigger>
              <TooltipContent side="top">送出</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
      </div>
    </>
  );
}

type AssistantWorkbenchId = "assistant" | "interview" | "theater";
type AssistantWorkbenchEntry = {
  id: AssistantWorkbenchId;
  href?: string;
  current?: boolean;
  label: string;
  description: string;
  Icon: typeof MessageSquare;
};

const assistantWorkbenchEntries: AssistantWorkbenchEntry[] = [
  {
    id: "assistant",
    current: true,
    label: "問誠問 AI",
    description: "頁面摘要與下一步",
    Icon: Bot,
  },
  {
    id: "interview",
    href: "/interview",
    label: "AI 了解客戶",
    description: "訪談、記憶與資料補強",
    Icon: MessageSquare,
  },
  {
    id: "theater",
    href: "/theater",
    label: "AI 劇場演練",
    description: "關係舞台與情境練習",
    Icon: Theater,
  },
];

function AssistantWorkbenchSwitchPopover() {
  const [activeWorkbenchId, setActiveWorkbenchId] = useState<AssistantWorkbenchId>("assistant");
  const tabRefs = useRef<Record<AssistantWorkbenchId, HTMLButtonElement | null>>({
    assistant: null,
    interview: null,
    theater: null,
  });
  const activeEntry = assistantWorkbenchEntries.find((entry) => entry.id === activeWorkbenchId) ?? assistantWorkbenchEntries[0]!;
  const ActiveIcon = activeEntry.Icon;

  const activateWorkbench = useCallback((id: AssistantWorkbenchId, focusTab = false) => {
    setActiveWorkbenchId(id);
    if (focusTab) {
      window.requestAnimationFrame(() => tabRefs.current[id]?.focus());
    }
  }, []);

  const handleTabKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>, id: AssistantWorkbenchId) => {
      const currentIndex = assistantWorkbenchEntries.findIndex((entry) => entry.id === id);
      const lastIndex = assistantWorkbenchEntries.length - 1;
      let nextIndex = currentIndex;

      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = currentIndex === lastIndex ? 0 : currentIndex + 1;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = currentIndex === 0 ? lastIndex : currentIndex - 1;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = lastIndex;

      if (nextIndex !== currentIndex) {
        event.preventDefault();
        activateWorkbench(assistantWorkbenchEntries[nextIndex]!.id, true);
      }
    },
    [activateWorkbench]
  );

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              aria-label="切換 AI 工作台"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-global-assistant-workbench-switch-trigger="true"
            />
          }
        >
          <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
        </TooltipTrigger>
        <TooltipContent side="bottom">切換 AI 工作台</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-global-assistant-workbench-switch-popover="true"
        data-global-assistant-workbench-switch-popover-card-free="true"
        data-global-assistant-workbench-switch-surface="icon-tabs-focused-panel"
        >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">AI 工作台</p>
        <div
          className="mt-3 grid grid-cols-3 border-y border-hairline"
          aria-label="AI 工作台"
          data-global-assistant-workbench-tabs="true"
          data-global-assistant-workbench-switch-list="true"
          role="tablist"
        >
          {assistantWorkbenchEntries.map(({ id, label, Icon }) => {
            const isActive = activeWorkbenchId === id;
            const tabId = `global-assistant-workbench-tab-${id}`;
            const panelId = `global-assistant-workbench-panel-${id}`;

            return (
              <button
                key={id}
                ref={(node) => {
                  tabRefs.current[id] = node;
                }}
                id={tabId}
                type="button"
                role="tab"
                aria-label={label}
                aria-controls={panelId}
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                title={label}
                data-active={isActive ? "true" : undefined}
                data-global-assistant-workbench-tab={id}
                data-global-assistant-workbench-tab-icon-only="true"
                className={cn(
                  "inline-flex h-10 items-center justify-center border-x border-b-2 border-x-transparent border-b-transparent bg-transparent text-muted-foreground transition-colors hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive && "border-b-ring bg-background text-ink hover:text-ink"
                )}
                onClick={() => activateWorkbench(id)}
                onKeyDown={(event) => handleTabKeyDown(event, id)}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            );
          })}
        </div>
        <div
          id={`global-assistant-workbench-panel-${activeEntry.id}`}
          className="mt-3 border-y border-hairline py-3"
          aria-labelledby={`global-assistant-workbench-tab-${activeEntry.id}`}
          data-global-assistant-workbench-panel={activeEntry.id}
          role="tabpanel"
        >
          {activeEntry.current ? (
            <div
              className="flex items-center gap-3 text-left"
              aria-current="true"
              data-global-assistant-workbench-current="assistant"
              data-global-assistant-workbench-row="assistant"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                <ActiveIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">{activeEntry.label}</span>
                <span className="block truncate text-[11px] leading-5 text-muted-foreground">{activeEntry.description}</span>
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">目前</span>
            </div>
          ) : activeEntry.href ? (
            <Link
              href={activeEntry.href}
              className="flex items-center gap-3 text-left transition-colors hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-global-assistant-workbench-link={activeEntry.id}
              data-global-assistant-workbench-row={activeEntry.id}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                <ActiveIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">{activeEntry.label}</span>
                <span className="block truncate text-[11px] leading-5 text-muted-foreground">{activeEntry.description}</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
            </Link>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function AssistantHistoryPopoverContent({
  activeConversationId,
  conversations,
  onDelete,
  onSwitch,
}: {
  activeConversationId: string | null;
  conversations: Conversation[];
  onDelete: (conversationId: string) => void;
  onSwitch: (conversationId: string) => void;
}) {
  return (
    <PopoverContent
      align="end"
      side="bottom"
      className="w-80 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
      data-global-assistant-history="true"
      data-global-assistant-history-popover-card-free="true"
    >
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">對話歷史</p>
        <span className="text-[10px] tabular-nums text-muted-foreground">{conversations.length} 則對話</span>
      </div>
      {conversations.length === 0 ? (
        <div className="border-y border-hairline py-8 text-center" data-global-assistant-history-empty="true">
          <MessageSquare className="mx-auto mb-3 h-7 w-7 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">尚無歷史對話</p>
        </div>
      ) : (
        <div
          className="divide-y divide-hairline border-y border-hairline"
          role="list"
          data-global-assistant-history-rail="true"
          data-global-assistant-history-rail-surface="list-actions"
        >
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              role="listitem"
              className={cn(
                "group px-2 py-3 transition-colors",
                conversation.id === activeConversationId ? "bg-paper" : "hover:bg-paper"
              )}
              data-global-assistant-history-row="true"
              data-global-assistant-history-item="true"
              data-global-assistant-history-row-card-free="true"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  aria-label={`切換到對話：${conversation.title}`}
                  aria-current={conversation.id === activeConversationId ? "true" : undefined}
                  onClick={() => onSwitch(conversation.id)}
                  className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  data-global-assistant-history-switch="true"
                >
                  <span className="block truncate text-sm font-semibold leading-snug text-ink">
                    {conversation.title}
                  </span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    {conversation.messages.length} 則訊息 · <FormattedTime isoString={conversation.updatedAt} />
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`刪除對話：${conversation.title}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(conversation.id);
                  }}
                  className="mt-0.5 shrink-0 text-muted-foreground opacity-100 transition-opacity hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  data-global-assistant-history-delete="true"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PopoverContent>
  );
}

function AssistantSuggestionPopover({
  onSelect,
  suggestions,
}: {
  onSelect: (value: string) => void;
  suggestions: AssistantSuggestion[];
}) {
  const suggestionTypeMeta: Record<
    AssistantSuggestion["type"],
    { label: string; Icon: typeof Sparkles }
  > = {
    INFO: { label: "資訊", Icon: Info },
    ACTION: { label: "動作", Icon: ArrowRight },
    ALERT: { label: "警示", Icon: ShieldAlert },
  };

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              aria-label="開啟建議提示"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-global-assistant-suggestions-trigger="true"
            />
          }
        >
          <Sparkles className="h-4 w-4" strokeWidth={1.5} />
        </TooltipTrigger>
        <TooltipContent side="top">建議提示</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        side="top"
        className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-global-assistant-suggestions-popover="true"
        data-global-assistant-suggestions-popover-card-free="true"
        data-global-assistant-suggestions-surface="icon-command-list"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">建議提示</p>
        <div
          className="mt-3 divide-y divide-hairline border-y border-hairline"
          data-global-assistant-suggestions-list="true"
          data-global-assistant-suggestions-list-surface="icon-command-list"
          role="list"
        >
          {suggestions.map((suggestion) => {
            const { label: typeLabel, Icon } = suggestionTypeMeta[suggestion.type];

            return (
              <div
                key={suggestion.id}
                role="listitem"
                data-global-assistant-suggestion-row="true"
                data-global-assistant-suggestion-type={suggestion.type}
              >
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm text-ink transition-colors hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => onSelect(suggestion.label)}
                  data-global-assistant-suggestion-action="true"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                    <Icon
                      className="h-3.5 w-3.5"
                      strokeWidth={1.5}
                      aria-hidden="true"
                      data-global-assistant-suggestion-icon={suggestion.type}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{suggestion.label}</span>
                    <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      {typeLabel}
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
