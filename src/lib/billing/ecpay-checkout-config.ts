import "server-only";

import type { EcpayCheckMacHashInfo } from "@/domains/subscription/ecpay-checkmac";

export type EcpayCheckoutMode = "sandbox" | "production";

export type EcpayCheckoutConfig = {
  enabled: boolean;
  ready: boolean;
  mode: EcpayCheckoutMode;
  checkoutUrl: string;
  merchantId: string;
  hashInfo: EcpayCheckMacHashInfo | null;
  returnUrl: string;
  orderResultUrl: string | null;
  clientBackUrl: string | null;
  choosePayment: string;
  productionPaymentEnabled: boolean;
  missingEnv: string[];
  reason: string;
};

const DEFAULT_SANDBOX_CHECKOUT_URL = "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5";
const DEFAULT_PRODUCTION_CHECKOUT_URL = "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5";

export function readEcpayCheckoutConfig(): EcpayCheckoutConfig {
  const mode = normalizeMode(process.env.ECPAY_ENVIRONMENT);
  const enabled = normalizeBoolean(process.env.ECPAY_CHECKOUT_ENABLED);
  const productionPaymentEnabled = normalizeBoolean(process.env.ECPAY_PRODUCTION_PAYMENT_ENABLED);
  const checkoutUrl =
    normalizeString(process.env.ECPAY_CHECKOUT_URL) ??
    (mode === "production" ? DEFAULT_PRODUCTION_CHECKOUT_URL : DEFAULT_SANDBOX_CHECKOUT_URL);
  const merchantId = normalizeString(process.env.ECPAY_MERCHANT_ID) ?? "";
  const hashKey = normalizeString(process.env.ECPAY_HASH_KEY);
  const hashIv = normalizeString(process.env.ECPAY_HASH_IV);
  const returnUrl = normalizeString(process.env.ECPAY_RETURN_URL) ?? "";
  const orderResultUrl = normalizeString(process.env.ECPAY_ORDER_RESULT_URL);
  const clientBackUrl = normalizeString(process.env.ECPAY_CLIENT_BACK_URL);
  const choosePayment = normalizeString(process.env.ECPAY_CHOOSE_PAYMENT) ?? "ALL";
  const missingEnv = [
    enabled ? null : "ECPAY_CHECKOUT_ENABLED=true",
    merchantId ? null : "ECPAY_MERCHANT_ID",
    hashKey ? null : "ECPAY_HASH_KEY",
    hashIv ? null : "ECPAY_HASH_IV",
    returnUrl ? null : "ECPAY_RETURN_URL",
    checkoutUrl ? null : "ECPAY_CHECKOUT_URL",
    mode === "production" && !productionPaymentEnabled ? "ECPAY_PRODUCTION_PAYMENT_ENABLED=true" : null,
  ].filter((value): value is string => Boolean(value));
  const ready = missingEnv.length === 0;

  return {
    enabled,
    ready,
    mode,
    checkoutUrl,
    merchantId,
    hashInfo: hashKey && hashIv ? { hashKey, hashIv } : null,
    returnUrl,
    orderResultUrl,
    clientBackUrl,
    choosePayment,
    productionPaymentEnabled: mode === "production" && productionPaymentEnabled,
    missingEnv,
    reason: buildCheckoutReadinessReason({ enabled, ready, mode, missingEnv }),
  };
}

function normalizeMode(value: string | undefined): EcpayCheckoutMode {
  return value?.trim().toLowerCase() === "production" ? "production" : "sandbox";
}

function normalizeBoolean(value: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? "");
}

function normalizeString(value: string | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function buildCheckoutReadinessReason(input: {
  enabled: boolean;
  ready: boolean;
  mode: EcpayCheckoutMode;
  missingEnv: string[];
}): string {
  if (input.ready) {
    return input.mode === "production"
      ? "綠界正式付款 env 已完整，但方案啟用仍須等待 server notification 或 provider query 確認。"
      : "綠界測試付款 env 已完整，可建立 server-signed checkout form；方案啟用仍須等待 server notification 或 provider query 確認。";
  }

  if (!input.enabled) {
    return "綠界 checkout 尚未由 env 啟用；設定 ECPAY_CHECKOUT_ENABLED=true 與必要 Merchant/Hash/Callback 參數後才會開啟。";
  }

  return "綠界 checkout env 尚未完整；請在 secret manager 設定 Merchant、Hash、ReturnURL 與必要啟用開關。";
}
