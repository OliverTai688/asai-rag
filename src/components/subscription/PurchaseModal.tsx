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
import { StepSeatSelection } from "@/components/subscription/steps/StepSeatSelection";
import { StepPaymentDetails } from "@/components/subscription/steps/StepPaymentDetails";
import { StepSuccess } from "@/components/subscription/steps/StepSuccess";
import type { PublicPricingDto, PublicStatusDto } from "@/domains/public/types";
import type {
  BillingCheckoutDto,
  BillingCheckoutInput,
  BillingCheckoutReadyDto,
  SelfServeCheckoutPlan,
} from "@/domains/subscription/checkout";
import {
  computeSelfServeCheckoutAmount,
  SELF_SERVE_CHECKOUT_AMOUNTS,
  SELF_SERVE_CHECKOUT_MAX_SEATS,
  SELF_SERVE_CHECKOUT_MIN_SEATS,
} from "@/domains/subscription/checkout";

const STANDARD_STEPS = [
  { id: "plan", label: "確認方案" },
  { id: "buyer", label: "買方資訊" },
  { id: "redirect", label: "綠界導轉" },
] as const;

const TEAM_STEPS = [
  { id: "plan", label: "確認方案" },
  { id: "seats", label: "選擇人數" },
  { id: "buyer", label: "買方資訊" },
  { id: "redirect", label: "綠界導轉" },
] as const;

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
    currentStep,
    selectedPlan,
    nextStep,
    prevStep,
    paymentProvider,
    setPaymentProvider,
    reset,
  } = useSubscriptionForm();
  const [buyer, setBuyer] = useState<BuyerFormState>(initialBuyerForm);
  const [seatCount, setSeatCount] = useState(SELF_SERVE_CHECKOUT_MIN_SEATS.PRO);
  const [checkoutState, setCheckoutState] = useState<CheckoutState>({ status: "idle", message: "" });
  const selectedPricingPlan = useMemo(
    () => pricing.plans.find((plan) => plan.id === selectedPlan) ?? null,
    [pricing.plans, selectedPlan],
  );
  const checkoutSteps = selectedPlan === "PRO" ? TEAM_STEPS : STANDARD_STEPS;
  const activeStep = checkoutSteps[Math.min(currentStep, checkoutSteps.length) - 1]?.id ?? "plan";
  const checkoutPlan = selectedPlan && isSelfServeCheckoutPlan(selectedPlan) ? selectedPlan : null;
  const checkoutSeats = checkoutPlan === "PRO" ? seatCount : SELF_SERVE_CHECKOUT_MIN_SEATS.STARTER;
  const checkoutMinSeats = checkoutPlan ? SELF_SERVE_CHECKOUT_MIN_SEATS[checkoutPlan] : SELF_SERVE_CHECKOUT_MIN_SEATS.STARTER;
  const checkoutMaxSeats = checkoutPlan ? SELF_SERVE_CHECKOUT_MAX_SEATS[checkoutPlan] : SELF_SERVE_CHECKOUT_MAX_SEATS.STARTER;
  const checkoutUnitAmount = checkoutPlan ? SELF_SERVE_CHECKOUT_AMOUNTS[checkoutPlan] : 0;
  const checkoutTotalAmount = checkoutPlan ? computeSelfServeCheckoutAmount(checkoutPlan, checkoutSeats) : 0;
  const canSubmitSeats = Boolean(checkoutPlan && checkoutSeats >= checkoutMinSeats && checkoutSeats <= checkoutMaxSeats);
  const canSubmitBuyer = Boolean(
    buyer.name.trim() &&
      buyer.email.trim() &&
      buyer.consentAccepted &&
      (!buyer.taxId || /^\d{8}$/.test(buyer.taxId)),
  );

  const resetLocalCheckout = () => {
    setSeatCount(SELF_SERVE_CHECKOUT_MIN_SEATS.PRO);
    setBuyer(initialBuyerForm);
    setCheckoutState({ status: "idle", message: "" });
  };

  const handleClose = () => {
    reset();
    resetLocalCheckout();
  };

  const handleFinish = () => {
    reset();
    resetLocalCheckout();
  };

  function handleSeatCountChange(nextSeatCount: number) {
    const normalizedSeatCount = clampSeatCount(nextSeatCount, "PRO");
    setSeatCount(normalizedSeatCount);
    setCheckoutState({ status: "idle", message: "" });
  }

  async function handlePrimaryAction() {
    if (activeStep === "plan" || activeStep === "seats") {
      nextStep();
      return;
    }

    if (activeStep === "buyer") {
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
        seats: checkoutSeats,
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
        message: "請先登入或建立帳號，系統才會替你的工作區建立付款訂單。",
      });
      return;
    }

    if (body.checkout?.status === "disabled") {
      setCheckoutState({
        status: "disabled",
        message: getPublicCheckoutUnavailableMessage(status),
      });
      return;
    }

    setCheckoutState({
      status: "error",
      message: "建立付款訂單暫時失敗，請稍後再試。",
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>訂閱方案結帳</DialogTitle>
          <DialogDescription>確認方案與買方資訊後，系統會建立訂單並導向綠界付款。</DialogDescription>
        </DialogHeader>

        {/* Stepper */}
        <div className="flex items-center gap-2 px-1">
          {checkoutSteps.map((s, index) => {
            const stepNumber = index + 1;
            const isCompleted = currentStep > stepNumber;
            const isActive = currentStep === stepNumber;
            return (
              <div key={s.id} className="flex flex-1 items-center gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                      isCompleted && "border-ink bg-ink text-paper",
                      isActive && "border-ink bg-ink text-paper",
                      !isCompleted && !isActive && "border-hairline bg-paper text-muted-foreground"
                    )}
                  >
                    {isCompleted ? <Check className="h-3.5 w-3.5" /> : stepNumber}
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
                {index < checkoutSteps.length - 1 && (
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
          {activeStep === "plan" && (
            <StepPlanSelection selectedPlan={selectedPlan} selectedPricingPlan={selectedPricingPlan} status={status} />
          )}
          {activeStep === "seats" && (
            <StepSeatSelection
              seats={checkoutSeats}
              minSeats={checkoutMinSeats}
              maxSeats={checkoutMaxSeats}
              unitAmount={checkoutUnitAmount}
              totalAmount={checkoutTotalAmount}
              onSeatsChange={handleSeatCountChange}
            />
          )}
          {activeStep === "buyer" && (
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
          {activeStep === "redirect" && (
            <StepSuccess
              checkout={checkoutState.status === "ready" ? checkoutState.checkout : null}
              selectedPlan={selectedPlan}
              selectedPricingPlan={selectedPricingPlan}
            />
          )}
        </div>

        <DialogFooter>
          {currentStep < checkoutSteps.length ? (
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
                  (activeStep === "seats" && !canSubmitSeats) ||
                  (activeStep === "buyer" && !canSubmitBuyer)
                }
              >
                {getPrimaryActionLabel(activeStep, selectedPlan === "PRO", checkoutState.status === "submitting")}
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

function getPublicCheckoutUnavailableMessage(status: PublicStatusDto): string {
  if (status.leadCapture.endpointEnabled) {
    return "線上自助付款正在準備中，請先留下導入需求，我們會協助開通。";
  }

  return "線上自助付款正在準備中，請稍後再試或聯繫服務團隊。";
}

function clampSeatCount(seats: number, plan: SelfServeCheckoutPlan): number {
  if (!Number.isFinite(seats)) return SELF_SERVE_CHECKOUT_MIN_SEATS[plan];
  return Math.min(SELF_SERVE_CHECKOUT_MAX_SEATS[plan], Math.max(SELF_SERVE_CHECKOUT_MIN_SEATS[plan], seats));
}

function getPrimaryActionLabel(
  activeStep: (typeof TEAM_STEPS)[number]["id"],
  hasSeatStep: boolean,
  isSubmitting: boolean,
): string {
  if (activeStep === "plan") return hasSeatStep ? "選擇人數" : "填寫買方資訊";
  if (activeStep === "seats") return "填寫買方資訊";
  if (isSubmitting) return "建立訂單中...";
  return "前往綠界付款";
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
