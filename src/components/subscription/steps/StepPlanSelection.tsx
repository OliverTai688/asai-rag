import { Check, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PlanType } from "@/domains/subscription/hooks/useSubscriptionForm";
import type { PublicPricingPlanDto, PublicStatusDto } from "@/domains/public/types";
import { SELF_SERVE_CHECKOUT_MIN_SEATS } from "@/domains/subscription/checkout";
import { cn } from "@/lib/utils";

interface StepPlanSelectionProps {
  selectedPlan: PlanType | null;
  selectedPricingPlan: PublicPricingPlanDto | null;
  status: PublicStatusDto;
}

export function StepPlanSelection({ selectedPlan, selectedPricingPlan, status }: StepPlanSelectionProps) {
  const plan = selectedPricingPlan;

  if (!plan) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        尚未選擇方案，請返回方案頁面選擇。
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "rounded-lg border border-hairline p-4",
          plan.highlighted ? "bg-ink text-paper" : "bg-paper text-ink",
        )}
        data-checkout-selected-plan={selectedPlan}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <Badge
              variant={plan.highlighted ? "outline" : "secondary"}
              className={cn(
                "h-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                plan.highlighted && "border-paper/20 text-paper",
              )}
            >
              <Sparkles className="h-3 w-3" />
              {plan.name}
            </Badge>
            <p className={cn("mt-2 text-sm leading-5", plan.highlighted ? "text-paper/70" : "text-muted-foreground")}>
              {plan.description}
            </p>
          </div>
          <div className="text-right">
            <p className={cn("tabular text-2xl font-semibold", plan.highlighted ? "text-paper" : "text-ink")}>
              {plan.price}
            </p>
            {plan.period && (
              <p className={cn("text-xs font-medium", plan.highlighted ? "text-paper/60" : "text-muted-foreground")}>
                {plan.period}
              </p>
            )}
            {selectedPlan === "PRO" ? (
              <p className="mt-1 text-xs font-medium text-paper/60">
                {SELF_SERVE_CHECKOUT_MIN_SEATS.PRO} 人起購
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          方案內容
        </p>
        <ul className="space-y-2">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <div aria-hidden="true" data-checkout-availability={status.checkoutAvailability.status} />
    </div>
  );
}
