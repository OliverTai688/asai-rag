import { signIn } from "next-auth/react";

type SignInOutcome =
  | { status: "signed-in"; url: string }
  | { status: "rejected" }
  | { status: "unavailable" };

/** 留在原頁登入。signIn 的 ok 只代表伺服器有回應，登入成不成功要看 error。 */
export async function signInOnPage(
  provider: "password" | "email-code" | "demo-credentials",
  credentials: Record<string, string>
): Promise<SignInOutcome> {
  try {
    const result = await signIn(provider, {
      ...credentials,
      redirect: false,
      callbackUrl: "/dashboard",
    });

    if (result?.ok && !result.error) {
      return { status: "signed-in", url: result.url ?? "/dashboard" };
    }

    return { status: result?.error === "CredentialsSignin" ? "rejected" : "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
