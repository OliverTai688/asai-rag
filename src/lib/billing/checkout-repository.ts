import "server-only";

import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { AppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  BILLING_CHECKOUT_CONTRACT_VERSION,
  SELF_SERVE_CHECKOUT_AMOUNTS,
  computeSelfServeCheckoutAmount,
  type BillingCheckoutDto,
  type BillingCheckoutDisabledDto,
  type BillingCheckoutInput,
  type BillingCheckoutReadyDto,
} from "@/domains/subscription/checkout";
import { createEcpayCheckMacValue } from "@/domains/subscription/ecpay-checkmac";
import { PLAN_DETAILS } from "@/domains/subscription/plans";
import { readEcpayCheckoutConfig, type EcpayCheckoutConfig } from "./ecpay-checkout-config";

type JsonObject = Record<string, unknown>;

function asObject(value: Prisma.JsonValue | null | undefined): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as JsonObject;
}

function boolOrDefault(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function stringOrDefault<T extends string>(value: unknown, fallback: T, allowed: readonly T[]): T {
  return typeof value === "string" && allowed.includes(value as T) ? (value as T) : fallback;
}

export async function buildBillingCheckout(
  session: AppSession,
  input: BillingCheckoutInput,
): Promise<BillingCheckoutDto> {
  const checkoutConfig = readEcpayCheckoutConfig();
  const hashInfo = checkoutConfig.hashInfo;

  if (!checkoutConfig.ready || hashInfo === null) {
    return buildDisabledBillingCheckout(session, input, checkoutConfig);
  }
  const readyCheckoutConfig = { ...checkoutConfig, hashInfo };

  const amount = computeSelfServeCheckoutAmount(input.plan, input.seats);
  const merchantTradeNo = createMerchantTradeNo();
  const tradeDate = formatTaipeiTradeDate(new Date());
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  const fields = buildEcpayCheckoutFields({
    input,
    checkoutConfig: readyCheckoutConfig,
    merchantTradeNo,
    tradeDate,
    amount,
  });
  const [order, transaction] = await prisma.$transaction(async (tx) => {
    const createdOrder = await tx.subscriptionOrder.create({
      data: {
        organizationId: session.organization.id,
        plan: input.plan,
        amount,
        currency: "TWD",
        status: "PENDING",
        paymentProvider: "ECPAY",
        providerOrderId: merchantTradeNo,
        checkoutUrl: readyCheckoutConfig.checkoutUrl,
        provider: "ecpay_aio",
        metadata: buildCheckoutMetadata({
          input,
          checkoutConfig: readyCheckoutConfig,
          merchantTradeNo,
          expiresAt,
        }),
      },
      select: {
        id: true,
      },
    });

    const createdTransaction = await tx.paymentTransaction.create({
      data: {
        organizationId: session.organization.id,
        orderId: createdOrder.id,
        provider: "ECPAY",
        kind: "CHECKOUT",
        status: "CREATED",
        merchantTradeNo,
        amount,
        currency: "TWD",
      },
      select: {
        id: true,
      },
    });

    return [createdOrder, createdTransaction] as const;
  });

  return buildReadyCheckoutDto({
    input,
    checkoutConfig: readyCheckoutConfig,
    orderId: order.id,
    transactionId: transaction.id,
    merchantTradeNo,
    amount,
    expiresAt,
    fields,
  });
}

export async function buildDisabledBillingCheckout(
  session: AppSession,
  input: BillingCheckoutInput,
  checkoutConfig = readEcpayCheckoutConfig(),
): Promise<BillingCheckoutDisabledDto> {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
    select: {
      featureFlags: true,
      providerPolicy: true,
    },
  });

  const featureFlags = asObject(settings?.featureFlags);
  const providerPolicy = asObject(settings?.providerPolicy);
  const billingCheckoutEnabled = boolOrDefault(featureFlags.billingCheckoutEnabled, false);
  const paymentProviderMode = stringOrDefault(
    providerPolicy.paymentProviderMode,
    "ECPAY_TEST_ONLY",
    ["ECPAY_TEST_ONLY", "ECPAY_PRODUCTION_READY_DISABLED", "MANUAL_ONLY"] as const,
  );
  const mode = billingCheckoutEnabled && paymentProviderMode === "ECPAY_TEST_ONLY"
    ? "sandbox_disabled"
    : "production_disabled";

  return {
    version: BILLING_CHECKOUT_CONTRACT_VERSION,
    status: "disabled",
    mode,
    provider: "ECPAY",
    plan: input.plan,
    seats: input.seats,
    unitAmount: SELF_SERVE_CHECKOUT_AMOUNTS[input.plan],
    source: input.source,
    orderCreated: false,
    transactionCreated: false,
    redirect: null,
    productionPaymentEnabled: false,
    providerAttempted: false,
    dataBoundary: {
      providerCredentialsReturned: false,
      providerRawPayloadReturned: false,
      providerRawPayloadStored: false,
      browserGeneratedChecksumAllowed: false,
      browserReceivesSignedPayload: false,
    },
    activation: {
      allowed: false,
      reason: "server_notification_or_query_required",
    },
    requiredProof: [
      "server_signed_payload",
      "notify_callback_verification",
      "query_confirmation",
      "idempotency",
    ],
    readiness: {
      enabledByEnv: checkoutConfig.enabled,
      envReady: checkoutConfig.ready,
      missingEnv: checkoutConfig.missingEnv.map(toSafeMissingEnvLabel),
    },
    message:
      mode === "sandbox_disabled"
        ? "測試環境結帳暫停，請稍後再試或聯繫服務團隊。"
        : "線上自助付款正在準備中，請稍後再試或聯繫服務團隊。",
  };
}

function toSafeMissingEnvLabel(value: string): string {
  if (value.includes("CHECKOUT_ENABLED")) return "checkout_enable_flag";
  if (value.includes("MERCHANT")) return "merchant_id";
  if (value.includes("HASH")) return "server_hash_material";
  if (value.includes("RETURN_URL")) return "server_return_url";
  if (value.includes("CHECKOUT_URL")) return "checkout_url";
  if (value.includes("PRODUCTION_PAYMENT_ENABLED")) return "production_enable_flag";
  return "payment_provider_setting";
}

function buildReadyCheckoutDto(input: {
  input: BillingCheckoutInput;
  checkoutConfig: EcpayCheckoutConfig;
  orderId: string;
  transactionId: string;
  merchantTradeNo: string;
  amount: number;
  expiresAt: Date;
  fields: Record<string, string>;
}): BillingCheckoutReadyDto {
  return {
    version: BILLING_CHECKOUT_CONTRACT_VERSION,
    status: "ready",
    mode: input.checkoutConfig.mode,
    provider: "ECPAY",
    plan: input.input.plan,
    seats: input.input.seats,
    unitAmount: SELF_SERVE_CHECKOUT_AMOUNTS[input.input.plan],
    source: input.input.source,
    orderCreated: true,
    transactionCreated: true,
    providerAttempted: false,
    productionPaymentEnabled: input.checkoutConfig.productionPaymentEnabled,
    checkout: {
      orderId: input.orderId,
      merchantTradeNo: input.merchantTradeNo,
      amount: input.amount,
      currency: "TWD",
      expiresAt: input.expiresAt.toISOString(),
      form: {
        method: "POST",
        action: input.checkoutConfig.checkoutUrl,
        fields: input.fields,
      },
    },
    dataBoundary: {
      providerCredentialsReturned: false,
      providerRawPayloadReturned: false,
      providerRawPayloadStored: false,
      browserGeneratedChecksumAllowed: false,
      browserReceivesSignedPayload: true,
    },
    activation: {
      allowed: false,
      reason: "server_notification_or_query_required",
      redirectOnlyActivationAllowed: false,
    },
    requiredProof: [
      "notify_callback_verification",
      "query_confirmation",
      "idempotency",
      "confirmed_activation",
    ],
    message: `訂單 ${input.transactionId} 已建立，請導轉至綠界付款；方案啟用仍以 server notification 或 provider query 確認為準。`,
  };
}

function buildEcpayCheckoutFields(input: {
  input: BillingCheckoutInput;
  checkoutConfig: EcpayCheckoutConfig & { hashInfo: NonNullable<EcpayCheckoutConfig["hashInfo"]> };
  merchantTradeNo: string;
  tradeDate: string;
  amount: number;
}): Record<string, string> {
  const baseFields: Record<string, string> = {
    MerchantID: input.checkoutConfig.merchantId,
    MerchantTradeNo: input.merchantTradeNo,
    MerchantTradeDate: input.tradeDate,
    PaymentType: "aio",
    TotalAmount: String(input.amount),
    TradeDesc: "ASAI subscription checkout",
    ItemName: `ASAI ${PLAN_DETAILS[input.input.plan].name} ${input.input.seats} seats monthly plan`,
    ReturnURL: input.checkoutConfig.returnUrl,
    ChoosePayment: input.checkoutConfig.choosePayment,
    EncryptType: "1",
  };
  const optionalFields = {
    OrderResultURL: input.checkoutConfig.orderResultUrl,
    ClientBackURL: input.checkoutConfig.clientBackUrl,
    Remark: `ASAI ${input.input.plan} seats=${input.input.seats}`,
  };
  const fields = compactRecord({
    ...baseFields,
    ...optionalFields,
  });

  return {
    ...fields,
    CheckMacValue: createEcpayCheckMacValue(fields, input.checkoutConfig.hashInfo),
  };
}

function buildCheckoutMetadata(input: {
  input: BillingCheckoutInput;
  checkoutConfig: EcpayCheckoutConfig;
  merchantTradeNo: string;
  expiresAt: Date;
}): Prisma.InputJsonObject {
  return compactJsonObject({
    contractVersion: BILLING_CHECKOUT_CONTRACT_VERSION,
    source: input.input.source,
    seats: input.input.seats,
    unitAmount: SELF_SERVE_CHECKOUT_AMOUNTS[input.input.plan],
    amount: computeSelfServeCheckoutAmount(input.input.plan, input.input.seats),
    checkoutMode: input.checkoutConfig.mode,
    merchantTradeNo: input.merchantTradeNo,
    expiresAt: input.expiresAt.toISOString(),
    buyer: compactJsonObject({
      name: input.input.buyer.name,
      email: input.input.buyer.email,
      company: input.input.buyer.company,
      taxId: input.input.buyer.taxId,
      phone: input.input.buyer.phone,
      consentAccepted: input.input.buyer.consentAccepted,
    }),
    ecpay: compactJsonObject({
      checkoutUrl: input.checkoutConfig.checkoutUrl,
      choosePayment: input.checkoutConfig.choosePayment,
      returnUrlConfigured: Boolean(input.checkoutConfig.returnUrl),
      orderResultUrlConfigured: Boolean(input.checkoutConfig.orderResultUrl),
      clientBackUrlConfigured: Boolean(input.checkoutConfig.clientBackUrl),
      checkMacValueStored: false,
      hashKeyStored: false,
      hashIvStored: false,
    }),
    activationBoundary: "server_notification_or_query_required",
  });
}

function createMerchantTradeNo(): string {
  return `AS${formatTaipeiTradeNoTimestamp(new Date())}${randomBytes(2).toString("hex").toUpperCase()}`;
}

function formatTaipeiTradeNoTimestamp(date: Date): string {
  const parts = getTaipeiDateParts(date);
  return `${parts.year.slice(2)}${parts.month}${parts.day}${parts.hour}${parts.minute}${parts.second}`;
}

function formatTaipeiTradeDate(date: Date): string {
  const parts = getTaipeiDateParts(date);
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

function getTaipeiDateParts(date: Date): Record<"year" | "month" | "day" | "hour" | "minute" | "second", string> {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const entries = formatter.formatToParts(date).map((part) => [part.type, part.value]);
  const parts = Object.fromEntries(entries);

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

function compactRecord(input: Record<string, string | null | undefined>): Record<string, string> {
  const output: Record<string, string> = {};

  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" && value.trim()) {
      output[key] = value.trim();
    }
  }

  return output;
}

function compactJsonObject(input: Record<string, unknown>): Prisma.InputJsonObject {
  const output: Record<string, Prisma.InputJsonValue> = {};

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || value === "") continue;
    output[key] = value as Prisma.InputJsonValue;
  }

  return output as Prisma.InputJsonObject;
}
