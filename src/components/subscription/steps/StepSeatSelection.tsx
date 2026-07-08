"use client";

import { Minus, Plus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface StepSeatSelectionProps {
  seats: number;
  minSeats: number;
  maxSeats: number;
  unitAmount: number;
  totalAmount: number;
  onSeatsChange: (seats: number) => void;
}

export function StepSeatSelection({
  seats,
  minSeats,
  maxSeats,
  unitAmount,
  totalAmount,
  onSeatsChange,
}: StepSeatSelectionProps) {
  const canDecrement = seats > minSeats;
  const canIncrement = seats < maxSeats;

  function updateSeats(nextSeats: number) {
    onSeatsChange(clampSeats(nextSeats, minSeats, maxSeats));
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-hairline bg-paper p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper-2 text-ink">
            <UsersRound className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">選擇團隊人數</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              團隊方案以人為單位計費，每人每月 NT${unitAmount.toLocaleString("zh-TW")}，至少 {minSeats} 人起購。
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.9fr)] sm:items-end">
          <label className="space-y-2">
            <span className="text-xs font-semibold text-muted-foreground">購買人數</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="減少團隊人數"
                disabled={!canDecrement}
                onClick={() => updateSeats(seats - 1)}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                className="h-11 text-center text-base font-semibold tabular"
                type="number"
                inputMode="numeric"
                min={minSeats}
                max={maxSeats}
                value={seats}
                onChange={(event) => updateSeats(Number.parseInt(event.target.value, 10))}
                aria-describedby="team-seat-range"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="增加團隊人數"
                disabled={!canIncrement}
                onClick={() => updateSeats(seats + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <p id="team-seat-range" className="text-xs leading-5 text-muted-foreground">
              可選 {minSeats} 到 {maxSeats} 人；超過上限請改選企業方案。
            </p>
          </label>

          <dl className="grid grid-cols-3 rounded-lg border border-hairline bg-paper-2 p-3 text-xs">
            <div>
              <dt className="text-muted-foreground">單價</dt>
              <dd className="mt-1 font-semibold text-ink tabular">NT${unitAmount.toLocaleString("zh-TW")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">人數</dt>
              <dd className="mt-1 font-semibold text-ink tabular">{seats} 人</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">月費</dt>
              <dd className="mt-1 font-semibold text-ink tabular">NT${totalAmount.toLocaleString("zh-TW")}</dd>
            </div>
          </dl>
        </div>
      </div>

      <p
        className={cn(
          "rounded-lg border px-3 py-2 text-xs leading-5",
          seats >= minSeats
            ? "border-hairline bg-muted/20 text-muted-foreground"
            : "border-destructive/30 bg-destructive/10 text-destructive",
        )}
        role="status"
      >
        目前選擇 {seats} 人，首月合計 NT${totalAmount.toLocaleString("zh-TW")}；團隊方案需至少 {minSeats} 人才能購買。
      </p>
    </div>
  );
}

function clampSeats(value: number, minSeats: number, maxSeats: number): number {
  if (!Number.isFinite(value)) return minSeats;
  return Math.min(maxSeats, Math.max(minSeats, value));
}
