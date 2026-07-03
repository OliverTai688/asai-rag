"use client";

import { Progress, ProgressTrack, ProgressIndicator } from "@/components/ui/progress";
import {
  Bot,
  TrendingUp,
  User,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { assistantService } from "@/domains/assistant/service";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const HEATS = [
  { name: "王大明", engagement: 95 },
  { name: "蔡佩芬", engagement: 82 },
  { name: "羅德華", engagement: 74 },
  { name: "李國樑", engagement: 68 },
  { name: "林建華", engagement: 45 },
];

type RiskAlerts = ReturnType<typeof assistantService.getRiskAlerts>;

function HeatPopover() {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              type="button"
              aria-label="查看客戶互動熱度"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-global-assistant-heat-trigger="true"
            />
          }
        >
          <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.5} />
        </TooltipTrigger>
        <TooltipContent side="left">客戶互動熱度</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
        data-global-assistant-heat-popover="true"
        data-global-assistant-heat-popover-card-free="true"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Engagement</p>
          <span className="text-[10px] tabular-nums text-muted-foreground">Top 3</span>
        </div>
        <div
          className="mt-3 space-y-3 border-y border-hairline py-3"
          data-global-assistant-heat-rail="true"
          data-global-assistant-heat-rail-card-free="true"
        >
          {HEATS.slice(0, 3).map((item) => (
            <div key={item.name} className="space-y-1.5" data-global-assistant-heat-row="true">
              <div className="flex items-center justify-between gap-3 text-[10px] font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground">
                    <User className="h-2.5 w-2.5" strokeWidth={1.5} />
                  </span>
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
      </PopoverContent>
    </Popover>
  );
}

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
    <div className="space-y-3" data-global-assistant-insights="true" data-global-assistant-insights-card-free="true">
      <section className="space-y-2" aria-label="智能風險提示">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Bot className="h-4 w-4" strokeWidth={1.5} />
            <span className="text-xs font-semibold text-ink">智能風險提示</span>
          </div>
          <HeatPopover />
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
    </div>
  );
}
