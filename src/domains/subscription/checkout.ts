import { z } from "zod";
import { DEFAULT_PLAN_CONFIGS } from "./plan-config";
import type { PlanType } from "./types";

export const BILLING_CHECKOUT_CONTRACT_VERSION = "asai.billing.checkout.v1";

export const selfServeCheckoutPlans = ["STARTER", "PRO"] as const satisfies readonly PlanType[];

export type SelfServeCheckoutPlan = (typeof selfServeCheckoutPlans)[number];

// Unit price per seat per month. STARTER is a single-seat personal plan; PRO
// (團隊) is billed per person and requires at least SELF_SERVE_CHECKOUT_MIN_SEATS.PRO seats.
export const SELF_SERVE_CHECKOUT_AMOUNTS: Record<SelfServeCheckoutPlan, number> = {
  STARTER: 300,
  PRO: 600,
};

export const SELF_SERVE_CHECKOUT_MIN_SEATS: Record<SelfServeCheckoutPlan, number> = {
  STARTER: 1,
  PRO: 2,
};

export const SELF_SERVE_CHECKOUT_MAX_SEATS: Record<SelfServeCheckoutPlan, number> = {
  STARTER: 1,
  PRO: DEFAULT_PLAN_CONFIGS.PRO.maxMembers,
};

export function computeSelfServeCheckoutAmount(plan: SelfServeCheckoutPlan, seats: number): number {
  return SELF_SERVE_CHECKOUT_AMOUNTS[plan] * seats;
}

export const billingCheckoutBuyerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(254),
  company: z.string().trim().max(120).optional(),
  taxId: z.string().trim().regex(/^\d{8}$/, "Tax ID must be 8 digits.").optional(),
  phone: z.string().trim().max(32).optional(),
  consentAccepted: z.literal(true),
});

export const billingCheckoutInputSchema = z
  .object({
    plan: z.enum(selfServeCheckoutPlans),
    seats: z.coerce.number().int().positive().max(999).optional(),
    source: z.enum(["pricing", "workspace", "manual"]).default("pricing"),
    buyer: billingCheckoutBuyerSchema,
  })
  .transform((value, ctx) => {
    const minSeats = SELF_SERVE_CHECKOUT_MIN_SEATS[value.plan];
    const maxSeats = SELF_SERVE_CHECKOUT_MAX_SEATS[value.plan];
    const seats = value.seats ?? minSeats;

    if (seats < minSeats) {
      ctx.addIssue({
        code: "custom",
        message: `此方案每次訂閱至少需要 ${minSeats} 人。`,
        path: ["seats"],
      });
      return z.NEVER;
    }

    if (seats > maxSeats) {
      ctx.addIssue({
        code: "custom",
        message: `此方案單次訂閱最多支援 ${maxSeats} 人。`,
        path: ["seats"],
      });
      return z.NEVER;
    }

    return { ...value, seats };
  });

export type BillingCheckoutInput = z.infer<typeof billingCheckoutInputSchema>;
export type BillingCheckoutBuyerInput = z.infer<typeof billingCheckoutBuyerSchema>;

type BillingCheckoutDataBoundaryDto = {
  providerCredentialsReturned: false;
  providerRawPayloadReturned: false;
  providerRawPayloadStored: false;
  browserGeneratedChecksumAllowed: false;
  browserReceivesSignedPayload: boolean;
};

type BillingCheckoutActivationDto = {
  allowed: false;
  reason: "server_notification_or_query_required";
};

export type BillingCheckoutDisabledDto = {
  version: typeof BILLING_CHECKOUT_CONTRACT_VERSION;
  status: "disabled";
  mode: "production_disabled" | "sandbox_disabled";
  provider: "ECPAY";
  plan: SelfServeCheckoutPlan;
  seats: number;
  unitAmount: number;
  source: BillingCheckoutInput["source"];
  orderCreated: false;
  transactionCreated: false;
  redirect: null;
  productionPaymentEnabled: false;
  providerAttempted: false;
  dataBoundary: BillingCheckoutDataBoundaryDto & {
    browserReceivesSignedPayload: false;
  };
  activation: BillingCheckoutActivationDto;
  requiredProof: Array<"server_signed_payload" | "notify_callback_verification" | "query_confirmation" | "idempotency">;
  message: string;
  readiness: {
    enabledByEnv: boolean;
    envReady: boolean;
    missingEnv: string[];
  };
};

export type BillingCheckoutReadyDto = {
  version: typeof BILLING_CHECKOUT_CONTRACT_VERSION;
  status: "ready";
  mode: "sandbox" | "production";
  provider: "ECPAY";
  plan: SelfServeCheckoutPlan;
  seats: number;
  unitAmount: number;
  source: BillingCheckoutInput["source"];
  orderCreated: true;
  transactionCreated: true;
  providerAttempted: false;
  productionPaymentEnabled: boolean;
  checkout: {
    orderId: string;
    merchantTradeNo: string;
    amount: number;
    currency: "TWD";
    expiresAt: string;
    form: {
      method: "POST";
      action: string;
      fields: Record<string, string>;
    };
  };
  dataBoundary: BillingCheckoutDataBoundaryDto & {
    browserReceivesSignedPayload: true;
  };
  activation: BillingCheckoutActivationDto & {
    redirectOnlyActivationAllowed: false;
  };
  requiredProof: Array<"notify_callback_verification" | "query_confirmation" | "idempotency" | "confirmed_activation">;
  message: string;
};

export type BillingCheckoutDto = BillingCheckoutDisabledDto | BillingCheckoutReadyDto;
