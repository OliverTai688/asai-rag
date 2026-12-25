import { isTransactionalEmailConfigured } from "@/lib/email/send-email";

export type LoginMethods = ReturnType<typeof getLoginMethods>;

/** 密碼以外，這個站現在真的能用的登入方式。畫面只提這裡有的。 */
export function getLoginMethods() {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    emailCode: isTransactionalEmailConfigured(),
  };
}
