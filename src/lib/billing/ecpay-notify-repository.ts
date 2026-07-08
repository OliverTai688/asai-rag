import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { OrganizationPlan, PaymentTransactionStatus, SubscriptionOrderStatus } from "@/generated/prisma/enums";
import { DEFAULT_PLAN_CONFIGS } from "@/domains/subscription/plan-config";
import { buildGuardedEcpayCheckMacValidation, type EcpayCheckMacHashInfo } from "@/domains/subscription/ecpay-checkmac";
import type { EcpayNotifyInput } from "@/domains/subscription/ecpay";
import { prisma } from "@/lib/prisma";

type JsonObject = Record<string, unknown>;
type DecimalLike = { toString(): string };

type EcpayNotifyRejectCode =
  | "checkmac_not_configured"
  | "checkmac_missing"
  | "checkmac_invalid"
  | "merchant_mismatch"
  | "order_not_found";

type EcpayNotifyAcceptAction =
  | "payment_activated"
  | "payment_failed"
  | "manual_review"
  | "duplicate_processed";

export type EcpayNotifyProcessingResult =
  | {
      status: "accepted";
      action: EcpayNotifyAcceptAction;
      merchantTradeNo: string;
      orderId: string;
      transactionId: string | null;
      organizationId: string;
      subscriptionActivated: boolean;
      responseText: "1|OK";
    }
  | {
      status: "rejected";
      code: EcpayNotifyRejectCode;
      merchantTradeNo: string | null;
      httpStatus: 400 | 404 | 503;
      responseText: string;
    };

export async function processEcpayNotification(
  input: EcpayNotifyInput,
  options: {
    hashInfo: EcpayCheckMacHashInfo | null;
    merchantId: string;
    now?: Date;
  },
): Promise<EcpayNotifyProcessingResult> {
  const now = options.now ?? new Date();
  const merchantTradeNo = input.MerchantTradeNo;
  const checkMacValidation = buildGuardedEcpayCheckMacValidation(input, options.hashInfo);

  if (checkMacValidation.status === "missing") {
    return rejectNotify("checkmac_missing", merchantTradeNo, 400);
  }

  if (checkMacValidation.status === "not_configured") {
    return rejectNotify("checkmac_not_configured", merchantTradeNo, 503);
  }

  if (!checkMacValidation.verified) {
    return rejectNotify("checkmac_invalid", merchantTradeNo, 400);
  }

  if (!options.merchantId || input.MerchantID !== options.merchantId) {
    return rejectNotify("merchant_mismatch", merchantTradeNo, 400);
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.subscriptionOrder.findFirst({
      where: {
        paymentProvider: "ECPAY",
        providerOrderId: merchantTradeNo,
      },
      select: {
        id: true,
        organizationId: true,
        plan: true,
        amount: true,
        currency: true,
        status: true,
        providerTradeNo: true,
        paidAt: true,
        confirmedAt: true,
        failedAt: true,
        metadata: true,
      },
    });

    if (!order) {
      return rejectNotify("order_not_found", merchantTradeNo, 404);
    }

    const payment = classifyNotification(input, order.amount);
    const providerTradeNo = getProviderTradeNo(input);
    const existingTransaction = await findExistingNotificationTransaction(tx, {
      merchantTradeNo,
      providerTradeNo,
    });
    const transactionStatus = payment.transactionStatus;
    const verifiedAt = payment.verified ? now : null;
    const providerSummary = buildProviderSummary(input, payment);
    const metadata = mergeJsonObject(order.metadata, {
      ecpayLastNotification: providerSummary,
      ecpayNotificationUpdatedAt: now.toISOString(),
      activationBoundary: payment.activatesSubscription
        ? "server_notification_checkmac_verified"
        : "manual_review_or_failed_notification",
    });
    const transaction = await upsertNotificationTransaction(tx, {
      existingTransaction,
      orderId: order.id,
      organizationId: order.organizationId,
      merchantTradeNo,
      providerTradeNo,
      amount: payment.amount,
      status: transactionStatus,
      verifiedAt,
      providerSummary,
    });
    const orderStatus = payment.orderStatus;

    await tx.subscriptionOrder.update({
      where: { id: order.id },
      data: {
        status: orderStatus,
        providerTradeNo: providerTradeNo ?? order.providerTradeNo,
        notificationAt: now,
        confirmedAt: payment.confirmed ? order.confirmedAt ?? now : order.confirmedAt,
        paidAt: payment.activatesSubscription ? order.paidAt ?? now : order.paidAt,
        failedAt: payment.failed ? order.failedAt ?? now : order.failedAt,
        rawProviderStatus: buildRawProviderStatus(input),
        metadata,
      },
    });

    if (payment.activatesSubscription && order.plan) {
      await activateSubscriptionFromOrder(tx, {
        organizationId: order.organizationId,
        orderId: order.id,
        plan: order.plan,
        merchantTradeNo,
        providerTradeNo,
        metadata: order.metadata,
        now,
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: order.organizationId,
        action: "BILLING_UPDATE",
        sensitivity: payment.activatesSubscription ? "HIGH" : "MEDIUM",
        resourceType: "SUBSCRIPTION_ORDER",
        resourceId: order.id,
        reason: buildAuditReason(payment),
        metadata: {
          source: "ecpay_notify",
          merchantTradeNo,
          providerTradeNo,
          orderStatus,
          transactionStatus,
          subscriptionActivated: payment.activatesSubscription,
          checkMacVerified: true,
          simulatePaid: payment.simulatePaid,
          amountMatched: payment.amountMatched,
          recurring: payment.recurring,
          totalSuccessTimes: input.TotalSuccessTimes ?? null,
          rawCheckMacValueStored: false,
        } satisfies Prisma.InputJsonObject,
      },
    });

    return {
      status: "accepted",
      action: determineAcceptedAction(order.status, payment),
      merchantTradeNo,
      orderId: order.id,
      transactionId: transaction?.id ?? null,
      organizationId: order.organizationId,
      subscriptionActivated: payment.activatesSubscription,
      responseText: "1|OK",
    };
  });
}

function rejectNotify(
  code: EcpayNotifyRejectCode,
  merchantTradeNo: string | null,
  httpStatus: 400 | 404 | 503,
): EcpayNotifyProcessingResult {
  return {
    status: "rejected",
    code,
    merchantTradeNo,
    httpStatus,
    responseText: `0|${code}`,
  };
}

function classifyNotification(input: EcpayNotifyInput, orderAmount: DecimalLike) {
  const amount = getNotificationAmount(input);
  const amountMatched = amount !== null && amount === Number(orderAmount.toString());
  const rtnCodePaid = input.RtnCode === 1;
  const simulatePaid = input.SimulatePaid === 1;
  const recurring = Boolean(input.PeriodType || input.TotalSuccessTimes || input.ProcessDate || input.gwsr);
  const failed = !rtnCodePaid;
  const requiresManualReview = rtnCodePaid && (!amountMatched || simulatePaid);
  const activatesSubscription = rtnCodePaid && amountMatched && !simulatePaid;
  const orderStatus: SubscriptionOrderStatus = activatesSubscription
    ? "PAID"
    : failed
      ? "FAILED"
      : "MANUAL_REVIEW";
  const transactionStatus: PaymentTransactionStatus = activatesSubscription
    ? "PAID"
    : failed
      ? "FAILED"
      : "NOTIFIED";

  return {
    amount,
    amountMatched,
    activatesSubscription,
    confirmed: activatesSubscription,
    failed,
    orderStatus,
    transactionStatus,
    verified: activatesSubscription,
    simulatePaid,
    recurring,
    requiresManualReview,
  };
}

async function findExistingNotificationTransaction(
  tx: Prisma.TransactionClient,
  input: {
    merchantTradeNo: string;
    providerTradeNo: string | null;
  },
) {
  if (input.providerTradeNo) {
    const providerTransaction = await tx.paymentTransaction.findFirst({
      where: {
        provider: "ECPAY",
        merchantTradeNo: input.merchantTradeNo,
        providerTradeNo: input.providerTradeNo,
      },
      select: {
        id: true,
        providerTradeNo: true,
        kind: true,
        status: true,
      },
      orderBy: { createdAt: "asc" },
    });

    if (providerTransaction) return providerTransaction;
  }

  return tx.paymentTransaction.findFirst({
    where: {
      provider: "ECPAY",
      merchantTradeNo: input.merchantTradeNo,
      kind: "CHECKOUT",
    },
    select: {
      id: true,
      providerTradeNo: true,
      kind: true,
      status: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

async function upsertNotificationTransaction(
  tx: Prisma.TransactionClient,
  input: {
    existingTransaction:
      | {
          id: string;
          providerTradeNo: string | null;
          kind: "CHECKOUT" | "NOTIFICATION" | "QUERY" | "REFUND" | "MANUAL_ADJUSTMENT";
          status: PaymentTransactionStatus;
        }
      | null;
    organizationId: string;
    orderId: string;
    merchantTradeNo: string;
    providerTradeNo: string | null;
    amount: number | null;
    status: PaymentTransactionStatus;
    verifiedAt: Date | null;
    providerSummary: Prisma.InputJsonObject;
  },
) {
  const amount = input.amount ?? 0;
  const existing = input.existingTransaction;
  const canReuseCheckout =
    existing?.kind === "CHECKOUT" &&
    (!existing.providerTradeNo || existing.providerTradeNo === input.providerTradeNo);

  if (existing && (existing.kind !== "CHECKOUT" || canReuseCheckout)) {
    return tx.paymentTransaction.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        providerTradeNo: input.providerTradeNo ?? existing.providerTradeNo,
        amount,
        currency: "TWD",
        rawPayload: input.providerSummary,
        verifiedAt: input.verifiedAt,
      },
      select: { id: true },
    });
  }

  return tx.paymentTransaction.create({
    data: {
      organizationId: input.organizationId,
      orderId: input.orderId,
      provider: "ECPAY",
      kind: "NOTIFICATION",
      status: input.status,
      merchantTradeNo: input.merchantTradeNo,
      providerTradeNo: input.providerTradeNo,
      amount,
      currency: "TWD",
      rawPayload: input.providerSummary,
      verifiedAt: input.verifiedAt,
    },
    select: { id: true },
  });
}

async function activateSubscriptionFromOrder(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string;
    orderId: string;
    plan: OrganizationPlan;
    merchantTradeNo: string;
    providerTradeNo: string | null;
    metadata: Prisma.JsonValue | null;
    now: Date;
  },
) {
  const planConfig = await tx.planConfig.findUnique({
    where: { plan: input.plan },
    select: {
      maxMembers: true,
      monthlyAiQuota: true,
      maxCollaborators: true,
      maxUnits: true,
      shareBrandingEnabled: true,
      clientPortalEnabled: true,
    },
  });
  const fallback = DEFAULT_PLAN_CONFIGS[input.plan];
  const seats = getPurchasedSeats(input.metadata, input.plan);
  const monthlyAiQuota = (planConfig?.monthlyAiQuota ?? fallback.monthlyAiQuota) * Math.max(1, seats);
  const seatLimit = input.plan === "STARTER" ? 1 : seats;
  const providerMetadata = {
    source: "ecpay_notify",
    orderId: input.orderId,
    merchantTradeNo: input.merchantTradeNo,
    providerTradeNo: input.providerTradeNo,
    plan: input.plan,
    seats,
    activatedAt: input.now.toISOString(),
    rawProviderPayloadStored: false,
  } satisfies Prisma.InputJsonObject;

  await tx.organization.update({
    where: { id: input.organizationId },
    data: {
      plan: input.plan,
      status: "ACTIVE",
      seatLimit,
      monthlyAiQuota,
      paymentProvider: "ECPAY",
      providerSubscriptionId: input.merchantTradeNo,
    },
  });

  await tx.paymentAccount.upsert({
    where: {
      organizationId_provider: {
        organizationId: input.organizationId,
        provider: "ECPAY",
      },
    },
    create: {
      organizationId: input.organizationId,
      provider: "ECPAY",
      providerSubscriptionId: input.merchantTradeNo,
      isActive: true,
      metadata: providerMetadata,
    },
    update: {
      providerSubscriptionId: input.merchantTradeNo,
      isActive: true,
      metadata: providerMetadata,
    },
  });
}

function getNotificationAmount(input: EcpayNotifyInput): number | null {
  if (typeof input.TradeAmt === "number") return input.TradeAmt;
  if (typeof input.Amount === "number") return input.Amount;
  if (typeof input.FirstAuthAmount === "number") return input.FirstAuthAmount;
  return null;
}

function getProviderTradeNo(input: EcpayNotifyInput): string | null {
  if (input.TradeNo?.trim()) return input.TradeNo.trim();
  if (input.gwsr !== undefined) return String(input.gwsr);
  return null;
}

function getProviderProcessedAt(input: EcpayNotifyInput): string | null {
  const rawDate = input.PaymentDate ?? input.ProcessDate;
  const parsed = parseEcpayTaipeiDate(rawDate);
  return parsed?.toISOString() ?? rawDate ?? null;
}

function parseEcpayTaipeiDate(value: string | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  return new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour) - 8,
      Number(minute),
      Number(second),
    ),
  );
}

function getPurchasedSeats(metadata: Prisma.JsonValue | null, plan: OrganizationPlan): number {
  const fallbackSeats = plan === "PRO" ? 2 : 1;
  const value = asObject(metadata).seats;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : fallbackSeats;
}

function buildProviderSummary(input: EcpayNotifyInput, payment: ReturnType<typeof classifyNotification>): Prisma.InputJsonObject {
  return {
    provider: "ECPAY",
    merchantId: input.MerchantID,
    merchantTradeNo: input.MerchantTradeNo,
    providerTradeNo: getProviderTradeNo(input),
    rtnCode: input.RtnCode,
    rtnMsg: input.RtnMsg ?? null,
    amount: payment.amount,
    amountMatched: payment.amountMatched,
    paymentType: input.PaymentType ?? null,
    processedAt: getProviderProcessedAt(input),
    recurring: payment.recurring,
    periodType: input.PeriodType ?? null,
    frequency: input.Frequency ?? null,
    execTimes: input.ExecTimes ?? null,
    totalSuccessTimes: input.TotalSuccessTimes ?? null,
    simulatePaid: payment.simulatePaid,
    rawCheckMacValueStored: false,
  };
}

function buildRawProviderStatus(input: EcpayNotifyInput): string {
  const message = input.RtnMsg ? `:${input.RtnMsg}` : "";
  return `ECPAY:${input.RtnCode}${message}`.slice(0, 240);
}

function buildAuditReason(payment: ReturnType<typeof classifyNotification>): string {
  if (payment.activatesSubscription) {
    return "ECPay notification CheckMacValue verified; paid order activated subscription.";
  }

  if (payment.failed) {
    return "ECPay notification CheckMacValue verified; provider returned a failed status.";
  }

  return "ECPay notification CheckMacValue verified; order requires manual billing review.";
}

function determineAcceptedAction(
  previousOrderStatus: SubscriptionOrderStatus,
  payment: ReturnType<typeof classifyNotification>,
): EcpayNotifyAcceptAction {
  if (previousOrderStatus === "PAID" && payment.activatesSubscription) {
    return "duplicate_processed";
  }

  if (payment.activatesSubscription) return "payment_activated";
  if (payment.failed) return "payment_failed";
  return "manual_review";
}

function mergeJsonObject(existing: Prisma.JsonValue | null, patch: JsonObject): Prisma.InputJsonObject {
  return {
    ...asObject(existing),
    ...patch,
  } as Prisma.InputJsonObject;
}

function asObject(value: Prisma.JsonValue | null | undefined): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as JsonObject;
}
