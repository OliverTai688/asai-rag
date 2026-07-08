"use client";

import { useSpinStore } from "@/domains/spin/store";
import { clientService } from "@/domains/client/service";
import type { Client } from "@/domains/client/types";
import type { SpinSession } from "@/domains/spin/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { 
  MessageSquare, 
  Plus, 
  ChevronRight, 
  Clock, 
  User,
  Search
} from "lucide-react";
import Link from "next/link";
import { useState, useMemo, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import { Input } from "@/components/ui/input";
import { FormattedTime } from "@/components/ui/formatted-time";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { QuickstartGuide } from "@/components/demo/quickstart-guide";
import { getQuickstartSpinFixture } from "@/domains/demo/quickstart";
import { toast } from "sonner";

const phaseLabel: Record<string, string> = {
  SITUATION: "情況",
  PROBLEM: "問題",
  IMPLICATION: "影響",
  NEED_PAYOFF: "需求效益",
  COMPLETE: "完成",
};

function SpinListContent() {
  const router = useRouter();
  const { sessions, createSession, updateSession, addMessage, upsertSession } = useSpinStore();
  const searchParams = useCurrentSearchParams();
  const demoParam = searchParams.get("demo");
  const autoCreate = searchParams.get("autoCreate");
  const clientId = searchParams.get("clientId");
  const isQuickstart = demoParam === "quickstart";
  const autoCreateStartedRef = useRef(false);
  const [search, setSearch] = useState("");
  const [serverClients, setServerClients] = useState<Client[]>([]);
  const [serverSessions, setServerSessions] = useState<SpinSession[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const localClients = useMemo(() => clientService.getAllClients(), []);
  const allClients = isQuickstart ? localClients : serverClients;
  const visibleSessions = isQuickstart ? sessions : serverSessions;

  const startServerSession = useCallback(async (selectedClientId: string) => {
    setIsCreating(true);
    try {
      const res = await fetch("/api/spin/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: selectedClientId }),
      });

      if (!res.ok) {
        throw new Error("Failed to create SPIN session");
      }

      const payload = await res.json();
      if (!payload.session) {
        throw new Error("Missing SPIN session payload");
      }

      upsertSession(payload.session, payload.messages ?? []);
      setServerSessions((current) => [payload.session, ...current.filter((session) => session.id !== payload.session.id)]);
      router.push(`/spin/${payload.session.id}`);
    } catch {
      toast.error("建立 SPIN 對話失敗，請稍後再試");
    } finally {
      setIsCreating(false);
    }
  }, [router, upsertSession]);

  useEffect(() => {
    if (isQuickstart) return;

    let cancelled = false;

    async function loadWorkspace() {
      try {
        const [clientsRes, sessionsRes] = await Promise.all([
          fetch("/api/clients", { cache: "no-store" }),
          fetch("/api/spin/sessions", { cache: "no-store" }),
        ]);

        if (!clientsRes.ok || !sessionsRes.ok) {
          throw new Error("Failed to load SPIN workspace");
        }

        const [clientsPayload, sessionsPayload] = await Promise.all([clientsRes.json(), sessionsRes.json()]);

        if (cancelled) return;

        const nextClients: Client[] = Array.isArray(clientsPayload.clients) ? clientsPayload.clients : [];
        const nextSessions: SpinSession[] = Array.isArray(sessionsPayload.sessions) ? sessionsPayload.sessions : [];
        setServerClients(nextClients);
        setServerSessions(nextSessions);
        nextSessions.forEach((session) => upsertSession(session));
      } catch {
        if (!cancelled) {
          toast.error("讀取 SPIN 對話工作區失敗");
        }
      }
    }

    loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [isQuickstart, upsertSession]);

  useEffect(() => { 
    if (autoCreate === "true" && clientId) {
      if (!isQuickstart) {
        if (autoCreateStartedRef.current) return;
        autoCreateStartedRef.current = true;
        startServerSession(clientId);
        return;
      }

      const client = allClients.find(c => c.id === clientId);
      if (client) {
        const existingQuickstartSession = isQuickstart
          ? sessions.find(
              (session) =>
                session.clientId === client.id &&
                session.phase === "COMPLETE" &&
                session.summary?.keyInsights?.some((insight) => insight.includes("家庭責任"))
            )
          : undefined;
        const session = existingQuickstartSession ?? createSession(client.id, client.name);

        if (isQuickstart && !existingQuickstartSession) {
          const fixture = getQuickstartSpinFixture(session.id);
          updateSession(session.id, {
            phase: fixture.session.phase,
            mode: fixture.session.mode,
            outputs: fixture.session.outputs,
            transitions: fixture.session.transitions,
            summary: fixture.session.summary,
          });
          fixture.messages.forEach((message) => addMessage(session.id, message));
        }

        router.replace(`/spin/${session.id}${isQuickstart ? "?demo=quickstart" : ""}`);
      }
    }
  }, [addMessage, allClients, autoCreate, clientId, createSession, isQuickstart, router, sessions, startServerSession, updateSession]);

  const filteredClients = useMemo(() => {
    return allClients.filter(c => c.name.includes(search));
  }, [allClients, search]);

  const handleStartSession = (clientId: string, clientName: string) => {
    if (!isQuickstart) {
      startServerSession(clientId);
      return;
    }

    const session = createSession(clientId, clientName);
    router.push(`/spin/${session.id}${isQuickstart ? "?demo=quickstart" : ""}`);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">AI 了解客戶</h1>
          <p className="text-muted-foreground font-medium">用白話陪你釐清客戶狀況，背後以 SPIN 架構整理需求與下一步。</p>
        </div>
        
        <Dialog>
          <DialogTrigger>
            <div className={cn(buttonVariants({ variant: "mono", size: "lg" }), "cursor-pointer")}>
              <Plus className="w-5 h-5 mr-2" /> 開始新對話
            </div>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-lg border-hairline">
            <DialogHeader>
              <DialogTitle>選擇客戶</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="搜尋客戶姓名..."
                  className="pl-10 h-11 rounded-lg bg-muted border-none"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {filteredClients.map(client => (
                  <button
                    key={client.id}
                    onClick={() => handleStartSession(client.id, client.name)}
                    disabled={isCreating}
                    className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-muted transition-colors text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                        <User className="w-4 h-4 text-primary" />
                      </div>
                      <span className="font-bold">{client.name}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-1 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isQuickstart ? <QuickstartGuide currentStepId="spin" /> : null}

      {visibleSessions.length === 0 ? (
        <div className="text-center py-32 bg-card rounded-lg border border-dashed border-hairline">
          <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-bold mb-2">尚無對話記錄</h3>
          <p className="text-muted-foreground mb-6">點擊上方按鈕，開始為您的客戶規劃 SPIN 銷售策略。</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleSessions.map((session) => (
            <Link key={session.id} href={`/spin/${session.id}`}>
              <Card className="rounded-lg border-hairline hover:border-hairline-2 transition-colors group overflow-hidden">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-lg">{session.clientName}</span>
                        <Badge variant="outline" className="text-[10px] py-0 h-4 bg-muted border-none font-bold">
                          {phaseLabel[session.phase] ?? session.phase}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3" /> 最後更新於 <FormattedTime isoString={session.updatedAt} />
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:translate-x-1 transition-all" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SpinListPage() {
  return <SpinListContent />;
}

function useCurrentSearchParams() {
  const search = useSyncExternalStore(
    subscribeToLocationChanges,
    getLocationSearchSnapshot,
    () => ""
  );

  return useMemo(() => new URLSearchParams(search), [search]);
}

function getLocationSearchSnapshot() {
  return typeof window === "undefined" ? "" : window.location.search;
}

function subscribeToLocationChanges(onStoreChange: () => void) {
  const originalPushState = window.history.pushState.bind(window.history) as History["pushState"];
  const originalReplaceState = window.history.replaceState.bind(window.history) as History["replaceState"];
  const urlChangeEvent = "asai-spin-url-change";
  const emitUrlChange = () => setTimeout(() => window.dispatchEvent(new Event(urlChangeEvent)));
  const patchedPushState: History["pushState"] = (...args) => {
    const result = originalPushState(...args);
    emitUrlChange();
    return result;
  };
  const patchedReplaceState: History["replaceState"] = (...args) => {
    const result = originalReplaceState(...args);
    emitUrlChange();
    return result;
  };

  window.history.pushState = patchedPushState;
  window.history.replaceState = patchedReplaceState;
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener(urlChangeEvent, onStoreChange);

  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener(urlChangeEvent, onStoreChange);
    if (window.history.pushState === patchedPushState) {
      window.history.pushState = originalPushState;
    }
    if (window.history.replaceState === patchedReplaceState) {
      window.history.replaceState = originalReplaceState;
    }
  };
}
