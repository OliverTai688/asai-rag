"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlanType } from "@/domains/subscription/hooks/useSubscriptionForm";
import type { BillingCheckoutReadyDto } from "@/domains/subscription/checkout";
import type { PublicPricingPlanDto } from "@/domains/public/types";

interface StepSuccessProps {
  checkout: BillingCheckoutReadyDto | null;
  selectedPlan: PlanType | null;
  selectedPricingPlan: PublicPricingPlanDto | null;
}

export function StepSuccess({ checkout, selectedPlan, selectedPricingPlan }: StepSuccessProps) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!checkout) return;

    const timer = window.setTimeout(() => {
      formRef.current?.submit();
    }, 900);

    return () => window.clearTimeout(timer);
  }, [checkout]);

  return (
    <div className="flex flex-col items-center py-6 text-center">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="flex h-14 w-14 items-center justify-center rounded-full border border-hairline bg-paper-2 text-ink"
      >
        <CheckCircle2 className="h-8 w-8" />
      </motion.div>
      <h3 className="mt-4 text-lg font-semibold text-ink">訂單已建立</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {selectedPricingPlan
          ? `您選擇 ${selectedPricingPlan.name} 方案${checkout ? `，共 ${checkout.seats} 人` : ""}。`
          : selectedPlan
            ? `您選擇 ${selectedPlan} 方案。`
            : "您的訂單已建立。"}
        即將前往綠界付款頁；付款後仍會等待伺服器通知或查詢確認再啟用方案。
      </p>
      {checkout ? (
        <>
          <dl className="mt-5 grid w-full max-w-md grid-cols-2 gap-2 rounded-lg border border-hairline bg-paper p-3 text-left text-xs">
            <div>
              <dt className="text-muted-foreground">訂單編號</dt>
              <dd className="mt-1 font-medium text-ink">{checkout.checkout.merchantTradeNo}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">金額</dt>
              <dd className="mt-1 font-medium text-ink">NT${checkout.checkout.amount.toLocaleString("zh-TW")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">人數</dt>
              <dd className="mt-1 font-medium text-ink">{checkout.seats} 人</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">單價</dt>
              <dd className="mt-1 font-medium text-ink">NT${checkout.unitAmount.toLocaleString("zh-TW")} / 人 / 月</dd>
            </div>
          </dl>
          <form
            ref={formRef}
            method={checkout.checkout.form.method}
            action={checkout.checkout.form.action}
            className="mt-5"
            data-ecpay-checkout-form
          >
            {Object.entries(checkout.checkout.form.fields).map(([key, value]) => (
              <input key={key} type="hidden" name={key} value={value} />
            ))}
            <Button type="submit" variant="mono" className="rounded-full">
              <ExternalLink className="h-4 w-4" />
              前往綠界付款
            </Button>
          </form>
        </>
      ) : (
        <p className="mt-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          尚未取得綠界導轉資料，請回上一步重新建立訂單。
        </p>
      )}
    </div>
  );
}
