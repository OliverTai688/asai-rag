"use client";

import { Sparkles } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function AssistantFAB() {
  return (
    <div className="fixed bottom-6 right-6 z-50">
      <Tooltip>
        <TooltipTrigger>
          <button
            type="button"
            aria-label="開啟誠問 AI 助手"
            className="group flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-background text-ink shadow-none transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted motion-reduce:transition-none"
            data-ai-assistant-fab-card-free="true"
          >
            <Sparkles
              className="h-5 w-5 transition-transform duration-180 group-hover:rotate-12 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="left"
          className="mb-2 border-hairline bg-popover text-[12px] font-semibold text-popover-foreground"
        >
          誠問 AI 助手 (⌘K)
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
