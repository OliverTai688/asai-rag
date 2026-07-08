import "server-only";

import { existsSync } from "node:fs";
import { join } from "node:path";
import { Prisma } from "@/generated/prisma/client";
import type { PublicCheckoutAvailabilityStatus, PublicStatusDto } from "@/domains/public/types";
import { prisma } from "@/lib/prisma";
import { readEcpayCheckoutConfig } from "@/lib/billing/ecpay-checkout-config";

const DEFAULT_FEATURE_FLAGS = {
  billingCheckoutEnabled: false,
  aiAssistantEnabled: true,
  publicLeadCaptureEnabled: true,
} as const;

const DEFAULT_PROVIDER_POLICY = {
  paymentProviderMode: "ECPAY_TEST_ONLY",
} as const;

type JsonObject = Record<string, unknown>;

type PublicSettingsRow = {
  featureFlags: Prisma.JsonValue | null;
  providerPolicy: Prisma.JsonValue | null;
  updatedAt: Date;
} | null;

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

function publicFileExists(path: string) {
  return existsSync(join(/* turbopackIgnore: true */ process.cwd(), path));
}

export async function getPublicStatus(): Promise<PublicStatusDto> {
  let settings: PublicSettingsRow = null;
  let dbAvailable = true;

  try {
    settings = await prisma.systemSettings.findUnique({
      where: { id: "default" },
      select: {
        featureFlags: true,
        providerPolicy: true,
        updatedAt: true,
      },
    });
  } catch (error) {
    if (!isPublicDatabaseUnavailableError(error)) throw error;
    dbAvailable = false;
  }

  const featureFlags = asObject(settings?.featureFlags);
  const providerPolicy = asObject(settings?.providerPolicy);
  const ecpayCheckoutConfig = readEcpayCheckoutConfig();
  const degradedReason = dbAvailable ? undefined : "database_unavailable";
  const billingCheckoutEnabledBySettings = boolOrDefault(
    featureFlags.billingCheckoutEnabled,
    DEFAULT_FEATURE_FLAGS.billingCheckoutEnabled,
  );
  const billingCheckoutEnabled = dbAvailable && ecpayCheckoutConfig.ready;
  const aiAssistantEnabled =
    boolOrDefault(featureFlags.aiAssistantEnabled, DEFAULT_FEATURE_FLAGS.aiAssistantEnabled) && dbAvailable;
  const publicLeadCaptureEnabled = boolOrDefault(
    featureFlags.publicLeadCaptureEnabled,
    DEFAULT_FEATURE_FLAGS.publicLeadCaptureEnabled,
  ) && dbAvailable;
  const paymentProviderMode = stringOrDefault(
    providerPolicy.paymentProviderMode,
    DEFAULT_PROVIDER_POLICY.paymentProviderMode,
    ["ECPAY_TEST_ONLY", "ECPAY_PRODUCTION_READY_DISABLED", "MANUAL_ONLY"] as const,
  );
  const checkoutStatus = buildCheckoutStatus({
    billingCheckoutEnabled,
    paymentProviderMode,
    checkoutMode: ecpayCheckoutConfig.mode,
  });
  const primaryCta = buildPrimaryCta(checkoutStatus, publicLeadCaptureEnabled);

  return {
    version: "asai.public_status.v1",
    generatedAt: new Date().toISOString(),
    updatedAt: settings?.updatedAt.toISOString() ?? new Date(0).toISOString(),
    source: dbAvailable ? (settings ? "database" : "fallback") : "degraded_local",
    dbAvailable,
    ...(degradedReason ? { degradedReason } : {}),
    maintenance: {
      status: dbAvailable ? "operational" : "maintenance",
      label: dbAvailable ? "私測服務運作中" : "公開狀態降級",
      message: dbAvailable
        ? "公開頁面可瀏覽；正式付款、電子郵件、通知與正式上線仍維持關閉。"
        : "公開頁面以安全降級狀態顯示；資料庫狀態暫不可確認，因此付款、名單保存、AI 服務商與通知皆維持關閉。",
    },
    aiAvailability: {
      status: aiAssistantEnabled ? "available_private_beta" : "disabled",
      label: aiAssistantEnabled ? "AI 模組需登入工作區後使用" : "AI 模組已停用",
      authenticatedOnly: true,
      usageLoggingRequired: true,
      modules: [
        { id: "assistant", label: "誠問 AI 助手", status: aiAssistantEnabled ? "available_private_beta" : "disabled" },
        { id: "interview", label: "AI 了解客戶", status: aiAssistantEnabled ? "available_private_beta" : "disabled" },
        { id: "visit", label: "拜訪準備包", status: aiAssistantEnabled ? "available_private_beta" : "disabled" },
        { id: "theater", label: "AI 劇場演練", status: "guarded_disabled" },
        { id: "rag", label: "RAG knowledge base", status: "guarded_disabled" },
      ],
    },
    checkoutAvailability: {
      status: checkoutStatus,
      label: buildCheckoutLabel(checkoutStatus),
      provider: "ECPAY",
      checkoutEnabled: billingCheckoutEnabled,
      productionPaymentEnabled: ecpayCheckoutConfig.productionPaymentEnabled,
      reason: buildCheckoutReason({
        checkoutStatus,
        dbAvailable,
        billingCheckoutEnabledBySettings,
      }),
    },
    primaryCta,
    leadCapture: {
      status: publicLeadCaptureEnabled ? "enabled_private_beta" : "deferred",
      endpointEnabled: publicLeadCaptureEnabled,
      endpoint: publicLeadCaptureEnabled ? "/api/public/lead" : null,
      consentVersion: "public-beta-2026-06-21",
      reason: publicLeadCaptureEnabled
        ? "Private beta lead capture is enabled with consent, honeypot spam protection, rate limiting, and allowlisted DB persistence."
        : dbAvailable
          ? "Public lead capture requires rate limit, spam protection, consent version, allowlisted persistence, and abuse/failure proof."
          : "Public lead capture is disabled while the database-backed persistence status is unavailable.",
      requiredProof: publicLeadCaptureEnabled
        ? ["rate_limit", "honeypot_spam_protection", "consent_version", "allowlisted_persistence", "abuse_failure_proof"]
        : ["rate_limit", "spam_protection", "consent_version", "allowlisted_persistence", "abuse_failure_proof"],
    },
    legalStatus: {
      privacyPage: publicFileExists("src/app/(public)/privacy/page.tsx") ? "available" : "missing",
      termsPage: publicFileExists("src/app/(public)/terms/page.tsx") ? "available" : "missing",
      aiDisclaimer: "private_beta_required",
    },
    externalRegistry: {
      status: "not_public_discovery",
      note: "This endpoint is not a NANDA, AgentFacts, third-party registry, signed publication, or cross-organization agent access surface.",
    },
  };
}

export function isPublicDatabaseUnavailableError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P1001") {
    return true;
  }

  const message = getErrorMessage(error);

  return [
    "DatabaseNotReachable",
    "Can't reach database server",
    "getaddrinfo",
    "ENOTFOUND",
    "ECONNREFUSED",
    "ETIMEDOUT",
  ].some((fragment) => message.includes(fragment));
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

function buildCheckoutStatus(input: {
  billingCheckoutEnabled: boolean;
  paymentProviderMode: "ECPAY_TEST_ONLY" | "ECPAY_PRODUCTION_READY_DISABLED" | "MANUAL_ONLY";
  checkoutMode: "sandbox" | "production";
}): PublicCheckoutAvailabilityStatus {
  if (!input.billingCheckoutEnabled || input.paymentProviderMode === "MANUAL_ONLY") {
    return "disabled";
  }

  if (input.checkoutMode === "production") {
    return "production_ready";
  }

  return "sandbox";
}

function buildCheckoutLabel(checkoutStatus: PublicCheckoutAvailabilityStatus): string {
  if (checkoutStatus === "sandbox" || checkoutStatus === "production_ready") {
    return "線上結帳可用";
  }

  return "尚未開放自助結帳";
}

function buildCheckoutReason(input: {
  checkoutStatus: PublicCheckoutAvailabilityStatus;
  dbAvailable: boolean;
  billingCheckoutEnabledBySettings: boolean;
}): string {
  if (input.checkoutStatus === "sandbox" || input.checkoutStatus === "production_ready") {
    return "線上自助付款已開放；付款完成後會確認訂單狀態。";
  }

  return buildCheckoutDisabledReason({
    dbAvailable: input.dbAvailable,
    billingCheckoutEnabledBySettings: input.billingCheckoutEnabledBySettings,
  });
}

function buildCheckoutDisabledReason(input: {
  dbAvailable: boolean;
  billingCheckoutEnabledBySettings: boolean;
}): string {
  if (!input.dbAvailable) {
    return "資料庫狀態暫不可確認，因此付款導轉維持關閉。";
  }

  if (!input.billingCheckoutEnabledBySettings) {
    return "自助結帳尚未開放；團隊方案可先留下需求，我們會協助評估導入與開通。";
  }

  return "自助結帳尚未開放；團隊方案可先留下需求，我們會協助評估導入與開通。";
}

function buildPrimaryCta(checkoutStatus: PublicCheckoutAvailabilityStatus, publicLeadCaptureEnabled: boolean) {
  if (checkoutStatus === "sandbox") {
    return {
      mode: "sandbox_checkout" as const,
      label: "開始訂閱",
      href: "/pricing",
      checkoutActionEnabled: true,
    };
  }

  if (checkoutStatus === "production_ready") {
    return {
      mode: "production_checkout" as const,
      label: "開始訂閱",
      href: "/pricing",
      checkoutActionEnabled: true,
    };
  }

  if (publicLeadCaptureEnabled) {
    return {
      mode: "private_beta_lead_capture" as const,
      label: "申請私測",
      href: "/pricing#private-beta-lead",
      checkoutActionEnabled: false,
    };
  }

  return {
    mode: "private_beta_invite" as const,
    label: "進入私測入口",
    href: "/login",
    checkoutActionEnabled: false,
  };
}
