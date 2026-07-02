"use client";

import { Check, Loader2, X, Target, MessageCircleQuestion, ShieldAlert, Clock, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssistantArtifact, AssistantRunStep } from "@/domains/assistant/types";

/** Visible "plan → gather → draft" reasoning trail for a copilot run. */
export function StepTrail({ steps }: { steps: AssistantRunStep[] }) {
  if (steps.length === 0) return null;

  return (
    <ol
      aria-label="助理處理步驟"
      className="mb-2 w-full divide-y divide-hairline border-y border-hairline"
      data-global-assistant-step-trail="true"
      data-global-assistant-step-trail-card-free="true"
    >
      {steps.map((step) => (
        <li key={step.id} className="flex items-center gap-2 py-2 text-xs">
          <span className="shrink-0" aria-hidden="true">
            {step.status === "active" && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-ink motion-reduce:animate-none" strokeWidth={2} />
            )}
            {step.status === "done" && <Check className="w-3.5 h-3.5 text-ink" strokeWidth={2.5} />}
            {step.status === "error" && <X className="w-3.5 h-3.5 text-destructive" strokeWidth={2.5} />}
          </span>
          <span
            className={cn(
              "leading-snug",
              step.status === "active" ? "font-medium text-ink" : "text-muted-foreground",
            )}
          >
            {step.label ?? ""}
          </span>
        </li>
      ))}
    </ol>
  );
}

const PURPOSE_LABEL: Record<string, string> = {
  FIRST_VISIT: "初訪",
  ADD_ON: "加保",
  RENEWAL: "續約",
  CARE: "關懷",
  REFERRAL: "轉介紹",
};

const SPIN_LABEL: Record<string, string> = {
  S: "情境",
  P: "問題",
  I: "暗示",
  N: "需求",
};

// Minimal shape of the generated visit package we render. The full object is the
// same one `/api/ai/visit` returns; we only read the fields shown in the card.
interface VisitPackageData {
  objectives?: { id: string; description: string }[];
  spinQuestions?: { id: string; type: string; question: string }[];
  objections?: { id: string; expectedObjection: string; suggestedResponse: string }[];
  timeline?: { label: string; duration: number }[];
  materials?: { id: string; name: string }[];
  evidenceSummary?: {
    facts?: unknown[];
    inferences?: unknown[];
    unknowns?: { label: string }[];
  };
}

function SectionHeading({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h5 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
      <span aria-hidden="true" className="text-ink">{icon}</span>
      {children}
    </h5>
  );
}

/** Rich card for a generated 訪前規劃 / 拜訪準備包 draft. */
export function VisitPackageCard({ artifact }: { artifact: AssistantArtifact }) {
  const data = artifact.data as VisitPackageData;
  const objectives = data.objectives ?? [];
  const spinQuestions = data.spinQuestions ?? [];
  const objections = data.objections ?? [];
  const timeline = data.timeline ?? [];
  const materials = data.materials ?? [];
  const unknowns = data.evidenceSummary?.unknowns ?? [];

  return (
    <div
      className="w-full border-y border-hairline bg-background"
      aria-label={`拜訪準備包草稿：${artifact.clientName}`}
      data-global-assistant-visit-package="true"
      data-global-assistant-visit-package-card-free="true"
    >
      <div className="border-b border-hairline px-1 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">拜訪準備包 · 草稿</p>
        <p className="mt-0.5 text-sm font-semibold text-ink">
          {artifact.clientName}
          <span className="ml-2 text-[11px] font-semibold text-muted-foreground">
            {PURPOSE_LABEL[artifact.purpose] ?? artifact.purpose}
          </span>
        </p>
      </div>

      <div className="divide-y divide-hairline text-[13px] text-ink">
        {objectives.length > 0 && (
          <section className="space-y-1.5 py-3">
            <SectionHeading icon={<Target className="w-3 h-3" strokeWidth={2} />}>拜訪目標</SectionHeading>
            <ul className="space-y-1">
              {objectives.map((o) => (
                <li key={o.id} className="flex gap-1.5 leading-snug">
                  <span className="text-muted-foreground">•</span>
                  <span>{o.description}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {spinQuestions.length > 0 && (
          <section className="space-y-1.5 py-3">
            <SectionHeading icon={<MessageCircleQuestion className="w-3 h-3" strokeWidth={2} />}>
              SPIN 提問 · {spinQuestions.length} 題
            </SectionHeading>
            <ul className="space-y-1.5">
              {spinQuestions.map((q) => (
                <li key={q.id} className="flex gap-2 leading-snug">
                  <span className="mt-0.5 shrink-0 text-[9px] font-semibold text-muted-foreground">
                    {SPIN_LABEL[q.type] ?? q.type}
                  </span>
                  <span>{q.question}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {objections.length > 0 && (
          <section className="space-y-1.5 py-3">
            <SectionHeading icon={<ShieldAlert className="w-3 h-3" strokeWidth={2} />}>預期疑問與回應</SectionHeading>
            <ul className="space-y-1.5">
              {objections.map((o) => (
                <li key={o.id} className="leading-snug">
                  <p className="font-semibold">Q：{o.expectedObjection}</p>
                  <p className="text-muted-foreground">A：{o.suggestedResponse}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {timeline.length > 0 && (
          <section className="space-y-1.5 py-3">
            <SectionHeading icon={<Clock className="w-3 h-3" strokeWidth={2} />}>時間分配</SectionHeading>
            <ul className="space-y-1">
              {timeline.map((t, i) => (
                <li
                  key={`${t.label}-${i}`}
                  className="flex justify-between gap-3 text-[11px] text-muted-foreground"
                >
                  <span>{t.label}</span>
                  <span className="tabular-nums">{t.duration} 分</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {materials.length > 0 && (
          <section className="space-y-1.5 py-3">
            <SectionHeading icon={<FileText className="w-3 h-3" strokeWidth={2} />}>應帶資料</SectionHeading>
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {materials.map((m) => (
                <li key={m.id} className="text-muted-foreground">• {m.name}</li>
              ))}
            </ul>
          </section>
        )}

        {unknowns.length > 0 && (
          <section className="space-y-1.5 py-3" data-global-assistant-unknowns="true">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">拜訪前待確認</p>
            <ul className="mt-1 space-y-0.5">
              {unknowns.slice(0, 4).map((u, i) => (
                <li key={i} className="text-[12px] leading-snug text-ink">• {u.label}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
