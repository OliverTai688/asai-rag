"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TrialDaysSettingsCard() {
  const [trialDays, setTrialDays] = useState(14);

  const handleSaveTrialDays = () => {
    toast.success(`已更新預設試用天數為 ${trialDays} 天`);
  };

  return (
    <Card className="border-hairline bg-card">
      <CardContent className="space-y-5 p-5">
        <div>
          <h2 className="text-base font-semibold text-ink">試用設定</h2>
          <p className="mt-1 text-sm text-muted-foreground">調整全站預設試用天數。</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="trial-days">預設試用天數</Label>
          <div className="flex items-center gap-2">
            <Input
              id="trial-days"
              type="number"
              min={0}
              value={trialDays}
              onChange={(event) => setTrialDays(Number(event.target.value))}
              className="h-10 w-28"
            />
            <span className="text-sm text-muted-foreground">天</span>
          </div>
        </div>
        <Button variant="mono" onClick={handleSaveTrialDays} className="h-10 w-full">
          儲存設定
        </Button>
      </CardContent>
    </Card>
  );
}
