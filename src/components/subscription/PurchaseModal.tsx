"use client";

import { useMemo, useState } from "react";
import { Check, LogIn } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSubscriptionForm, type PlanType } from "@/domains/subscription/hooks/useSubscriptionForm";
import { StepPlanSelection } from "@/components/subscription/steps/StepPlanSelection";
import { StepPaymentDetails } from "@/components/subscription/steps/StepPaymentDetails";
import { StepSuccess } from "@/components/subscription/steps/StepSuccess";
import type { PublicPricingDto, PublicStatusDto } from "@/domains/public/types";
import type {
  BillingCheckoutDto,
  BillingCheckoutInput,
  BillingCheckoutReadyDto,
  SelfServeCheckoutPlan,
} from "@/domains/subscription/checkout";

const STEPS = [
  { step: 1, label: "確認方案" },
  { step: 2, label: "買方資訊" },
  { step: 3, label: "綠界導轉" },
];

type BuyerFormState = Omit<BillingCheckoutInput["buyer"], "consentAccepted"> & {
  consentAccepted: boolean;
};

type CheckoutState =
  | { status: "idle"; message: "" }
  | { status: "submitting"; message: "" }
  | { status: "ready"; message: ""; checkout: BillingCheckoutReadyDto }
  | { status: "auth_required" | "disabled" | "error"; message: string };

const initialBuyerForm: BuyerFormState = {
  name: "",
  email: "",
  company: "",
  taxId: "",
  phone: "",
  consentAccepted: false,
};

interface PurchaseModalProps {
  pricing: PublicPricingDto;
  status: PublicStatusDto;
}

export function PurchaseModal({ pricing, status }: PurchaseModalProps) {
  const {
    isOpen,
    closeModal,
    currentStep,
    selectedPlan,
    nextStep,
    prevStep,
    paymentProvider,
    setPaymentProvider,
    reset,
  } = useSubscriptionForm();
  const [buyer, setBuyer] = useState<BuyerFormState>(initialBuyerForm);
  const [checkoutState, setCheckoutState] = useState<CheckoutState>({ status: "idle", message: "" });
  const selectedPricingPlan = useMemo(
    () => pricing.plans.find((plan) => plan.id === selectedPlan) ?? null,
    [pricing.plans, selectedPlan],
  );
  const canSubmitBuyer = Boolean(
    buyer.name.trim() &&
      buyer.email.trim() &&
      buyer.consentAccepted &&
      (!buyer.taxId || /^\d{8}$/.test(buyer.taxId)),
  );

  const handleFinish = () => {
    closeModal();
    reset();
    setBuyer(initialBuyerForm);
    setCheckoutState({ status: "idle", message: "" });
  };

  async function handlePrimaryAction() {
    if (currentStep === 1) {
      nextStep();
      return;
    }

    if (currentStep === 2) {
      await submitCheckout();
    }
  }

  async function submitCheckout() {
    if (!selectedPlan || !isSelfServeCheckoutPlan(selectedPlan) || !canSubmitBuyer || checkoutState.status === "submitting") {
      if (selectedPlan && !isSelfServeCheckoutPlan(selectedPlan)) {
        setCheckoutState({
          status: "disabled",
          message: "此方案不支援自助綠界結帳，請改選 Starter / Pro 或留下導入需求。",
        });
      }
      return;
    }

    setCheckoutState({ status: "submitting", message: "" });

    const response = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        plan: selectedPlan,
        source: "pricing",
        buyer: normalizeBuyerForm(buyer),
      } satisfies BillingCheckoutInput),
    });
    const body = await readCheckoutResponse(response);

    if (response.ok && body.checkout?.status === "ready") {
      setCheckoutState({ status: "ready", message: "", checkout: body.checkout });
      nextStep();
      return;
    }

    if (response.status === 401) {
      setCheckoutState({
        status: "auth_required",
        message: "請先登入或建立 workspace，系統才會用您的 organization 建立付款訂單。",
      });
      return;
    }

    if (body.checkout?.status === "disabled") {
      setCheckoutState({
        status: "disabled",
        message: body.checkout.message,
      });
      return;
    }

    setCheckoutState({
      status: "error",
      message: body.message || "建立綠界訂單失敗，請稍後再試。",
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) closeModal();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>訂閱方案結帳</DialogTitle>
          <DialogDescription>確認方案與買方資訊後，系統會建立訂單並導向綠界付款。</DialogDescription>
        </DialogHeader>

        {/* Stepper */}
        <div className="flex items-center gap-2 px-1">
          {STEPS.map((s, index) => {
            const isCompleted = currentStep > s.step;
            const isActive = currentStep === s.step;
            return (
              <div key={s.step} className="flex flex-1 items-center gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                      isCompleted && "border-ink bg-ink text-paper",
                      isActive && "border-ink bg-ink text-paper",
                      !isCompleted && !isActive && "border-hairline bg-paper text-muted-foreground"
                    )}
                  >
                    {isCompleted ? <Check className="h-3.5 w-3.5" /> : s.step}
                  </div>
                  <span
                    className={cn(
                      "hidden text-xs font-medium sm:inline",
                      isActive || isCompleted ? "text-ink" : "text-muted-foreground"
                    )}
                  >
                    {s.label}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={cn(
                      "h-px flex-1 transition-colors",
                      isCompleted ? "bg-ink" : "bg-hairline"
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Step content */}
        <div className="min-h-[320px]">
          {currentStep === 1 && (
            <StepPlanSelection selectedPlan={selectedPlan} selectedPricingPlan={selectedPricingPlan} status={status} />
          )}
          {currentStep === 2 && (
            <StepPaymentDetails
              buyer={buyer}
              checkoutState={checkoutState}
              canSubmit={canSubmitBuyer}
              paymentProvider={paymentProvider}
              status={status}
              onBuyerChange={setBuyer}
              onSelectProvider={setPaymentProvider}
            />
          )}
          {currentStep === 3 && (
            <StepSuccess
              checkout={checkoutState.status === "ready" ? checkoutState.checkout : null}
              selectedPlan={selectedPlan}
              selectedPricingPlan={selectedPricingPlan}
            />
          )}
        </div>

        <DialogFooter>
          {currentStep < 3 ? (
            <>
              <Button
                variant="outline"
                onClick={prevStep}
                disabled={currentStep === 1 || checkoutState.status === "submitting"}
              >
                上一步
              </Button>
              {checkoutState.status === "auth_required" ? (
                <Button variant="monoOutline" onClick={() => window.location.assign("/login")}>
                  <LogIn className="h-4 w-4" />
                  前往登入
                </Button>
              ) : null}
              <Button
                variant="mono"
                onClick={handlePrimaryAction}
                disabled={
                  !selectedPlan ||
                  checkoutState.status === "submitting" ||
                  (currentStep === 2 && !canSubmitBuyer)
                }
              >
                {currentStep === 1
                  ? "填寫買方資訊"
                  : checkoutState.status === "submitting"
                    ? "建立訂單中..."
                    : "前往綠界付款"}
              </Button>
            </>
          ) : (
            <Button variant="monoOutline" className="w-full sm:w-auto" onClick={handleFinish}>
              回到方案頁
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function normalizeBuyerForm(buyer: BuyerFormState): BillingCheckoutInput["buyer"] {
  return {
    name: buyer.name.trim(),
    email: buyer.email.trim(),
    company: buyer.company?.trim() || undefined,
    taxId: buyer.taxId?.trim() || undefined,
    phone: buyer.phone?.trim() || undefined,
    consentAccepted: true,
  };
}

function isSelfServeCheckoutPlan(plan: PlanType): plan is SelfServeCheckoutPlan {
  return plan === "STARTER" || plan === "PRO";
}

async function readCheckoutResponse(response: Response): Promise<{
  checkout?: BillingCheckoutDto;
  message?: string;
}> {
  const body: unknown = await response.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return {};
  }

  const candidate = body as { checkout?: unknown; message?: unknown; error?: unknown };

  return {
    checkout: isBillingCheckoutDto(candidate.checkout) ? candidate.checkout : undefined,
    message: typeof candidate.message === "string" ? candidate.message : undefined,
  };
}

function isBillingCheckoutDto(value: unknown): value is BillingCheckoutDto {
  if (!value || typeof value !== "object") return false;
  const status = (value as { status?: unknown }).status;
  return status === "ready" || status === "disabled";
}
