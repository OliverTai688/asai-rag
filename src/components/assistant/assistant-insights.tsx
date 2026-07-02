"use client";

import { Progress, ProgressTrack, ProgressIndicator } from "@/components/ui/progress";
import {
  Bot,
  TrendingUp,
  User,
} from "lucide-react";
import { assistantService } from "@/domains/assistant/service";

const HEATS = [
  { name: "王大明", engagement: 95 },
  { name: "蔡佩芬", engagement: 82 },
  { name: "羅德華", engagement: 74 },
  { name: "李國樑", engagement: 68 },
  { name: "林建華", engagement: 45 },
];

type RiskAlerts = ReturnType<typeof assistantService.getRiskAlerts>;

export function AssistantInsights() {
  const alerts = assistantService.getRiskAlerts();
  const signals: Array<{
    id: keyof RiskAlerts;
    label: string;
    count: number;
    description: string;
  }> = [
    {
      id: "overdue",
      label: "跟進逾期",
      count: alerts.overdue.count,
      description: alerts.overdue.description,
    },
    {
      id: "spinGap",
      label: "SPIN 缺口",
      count: alerts.spinGap.count,
      description: alerts.spinGap.description,
    },
  ];

  return (
    <div className="space-y-5" data-global-assistant-insights="true" data-global-assistant-insights-card-free="true">
      <section className="space-y-2" aria-label="智能風險提示">
        <div className="flex items-center gap-2 px-1 text-muted-foreground">
          <Bot className="h-4 w-4" strokeWidth={1.5} />
          <span className="text-xs font-semibold text-ink">智能風險提示</span>
        </div>
        <div
          className="divide-y divide-hairline border-y border-hairline"
          data-global-assistant-signal-rail="true"
          data-global-assistant-signal-rail-card-free="true"
        >
          {signals.map((signal) => (
            <div
              key={signal.id}
              className="grid grid-cols-[auto_1fr] gap-x-3 py-3"
              data-global-assistant-signal-row="true"
              data-global-assistant-signal-row-card-free="true"
            >
              <span className="text-lg font-semibold leading-none tabular-nums text-ink">{signal.count}</span>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-ink">{signal.label}</p>
                <p className="text-[11px] leading-5 text-muted-foreground">{signal.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-label="客戶互動熱度">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-muted-foreground">
            <TrendingUp className="h-4 w-4" strokeWidth={1.5} />
            <span className="text-xs font-semibold text-ink">客戶互動熱度</span>
          </div>
        </div>
        <div className="space-y-3 border-y border-hairline py-3" data-global-assistant-heat-rail="true">
          {HEATS.slice(0, 3).map((item) => (
            <div key={item.name} className="space-y-1.5" data-global-assistant-heat-row="true">
              <div className="flex items-center justify-between gap-3 text-[10px] font-semibold">
                <div className="flex items-center gap-1.5">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                    <User className="h-2.5 w-2.5" strokeWidth={1.5} />
                  </div>
                  <span className="text-ink">{item.name}</span>
                </div>
                <span className="tabular-nums text-muted-foreground">{item.engagement}%</span>
              </div>
              <Progress value={item.engagement}>
                <ProgressTrack className="h-1 bg-muted">
                  <ProgressIndicator className="bg-ink" />
                </ProgressTrack>
              </Progress>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
