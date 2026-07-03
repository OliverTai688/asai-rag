"use client";

import { Landmark, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PaymentProvider } from "@/domains/subscription/types";
import type { BillingCheckoutInput } from "@/domains/subscription/checkout";
import type { PublicStatusDto } from "@/domains/public/types";

type BuyerFormState = Omit<BillingCheckoutInput["buyer"], "consentAccepted"> & {
  consentAccepted: boolean;
};

type CheckoutState = {
  status: "idle" | "submitting" | "ready" | "auth_required" | "disabled" | "error";
  message: string;
};

interface StepPaymentDetailsProps {
  buyer: BuyerFormState;
  checkoutState: CheckoutState;
  canSubmit: boolean;
  paymentProvider: PaymentProvider | null;
  status: PublicStatusDto;
  onBuyerChange: (buyer: BuyerFormState) => void;
  onSelectProvider: (provider: PaymentProvider) => void;
}

export function StepPaymentDetails({
  buyer,
  checkoutState,
  canSubmit,
  paymentProvider,
  status,
  onBuyerChange,
  onSelectProvider,
}: StepPaymentDetailsProps) {
  function updateBuyer(patch: Partial<BuyerFormState>) {
    onBuyerChange({ ...buyer, ...patch });
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          買方資訊
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">姓名</span>
            <Input
              value={buyer.name}
              autoComplete="name"
              maxLength={80}
              onChange={(event) => updateBuyer({ name: event.target.value })}
              required
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Email</span>
            <Input
              value={buyer.email}
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              type="email"
              onChange={(event) => updateBuyer({ email: event.target.value })}
              required
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">公司 / 通訊處</span>
            <Input
              value={buyer.company ?? ""}
              autoComplete="organization"
              maxLength={120}
              onChange={(event) => updateBuyer({ company: event.target.value })}
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">統一編號</span>
            <Input
              value={buyer.taxId ?? ""}
              inputMode="numeric"
              maxLength={8}
              pattern="[0-9]{8}"
              onChange={(event) => updateBuyer({ taxId: event.target.value.replace(/\D/g, "") })}
            />
          </label>
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-muted-foreground">聯絡電話</span>
            <Input
              value={buyer.phone ?? ""}
              autoComplete="tel"
              maxLength={32}
              onChange={(event) => updateBuyer({ phone: event.target.value })}
            />
          </label>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          付款方式
        </p>
        <div className="grid gap-3">
          <button
            type="button"
            onClick={() => onSelectProvider("ECPAY")}
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25",
              paymentProvider === "ECPAY"
                ? "border-ink bg-paper-2 text-ink"
                : "border-hairline text-muted-foreground hover:bg-paper-2"
            )}
          >
            <span className="flex items-center gap-2">
              <Landmark className="h-4 w-4" />
              綠界 ECPay 導轉付款
            </span>
            <span className="text-xs text-muted-foreground">第一版指定</span>
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-hairline bg-muted/20 p-4">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">付款狀態以伺服器確認為準</p>
            <p className="text-xs leading-5 text-muted-foreground">
              按下確認後，系統會建立 SubscriptionOrder 與 PaymentTransaction，導轉至綠界付款頁；方案啟用必須等待綠界 server notification 或 provider query 確認，不會只依前端導回啟用。
            </p>
          </div>
        </div>
      </div>

      <label className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <input
          className="mt-1"
          type="checkbox"
          checked={buyer.consentAccepted}
          onChange={(event) => updateBuyer({ consentAccepted: event.target.checked })}
          required
        />
        <span>我確認購買資訊正確，並同意依 privacy / terms / AI disclaimer 處理本次訂閱與付款資料。</span>
      </label>

      <div
        className="rounded-lg border border-hairline bg-paper p-3 text-xs leading-5 text-muted-foreground"
        data-checkout-form-readiness={canSubmit ? "ready" : "incomplete"}
        data-ecpay-checkout-enabled={status.checkoutAvailability.checkoutEnabled}
      >
        <span className="font-medium text-ink">{status.checkoutAvailability.label}</span>
        <span className="ml-1">{status.checkoutAvailability.reason}</span>
      </div>

      {checkoutState.status !== "idle" && checkoutState.status !== "submitting" && checkoutState.message ? (
        <p
          className={cn(
            "rounded-lg border px-3 py-2 text-xs leading-5",
            checkoutState.status === "auth_required"
              ? "border-hairline bg-paper text-foreground"
              : "border-destructive/30 bg-destructive/10 text-destructive",
          )}
          role="status"
        >
          {checkoutState.message}
        </p>
      ) : null}
    </div>
  );
}
