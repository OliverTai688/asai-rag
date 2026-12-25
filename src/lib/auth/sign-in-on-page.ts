export type SignInFailure =
  /** 有比對過，不對。triesLeft 快滿時才有；0 代表已經滿了，要等 waitMinutes。 */
  | { status: "rejected"; triesLeft?: number; waitMinutes?: number }
  | { status: "too-many"; waitMinutes: number }
  | { status: "unavailable" };

/**
 * 留在原頁登入。自己跟伺服器要憑證再送出，不用 next-auth 的 signIn：
 * 它連不上伺服器時會自己換頁，信箱就不見了。
 */
export async function signInOnPage(
  provider: "password" | "email-code" | "demo-credentials",
  credentials: Record<string, string>
): Promise<SignInFailure | { status: "signed-in"; url: string }> {
  try {
    const url = await postToAuth(`callback/${provider}`, credentials);
    const error = url.searchParams.get("error");

    if (!error) return { status: "signed-in", url: url.href };
    if (error !== "CredentialsSignin") return { status: "unavailable" };

    const [, kind, digits] = /^(wait|full|left)_(\d+)$/.exec(url.searchParams.get("code") ?? "") ?? [];
    if (!kind) return { status: "rejected" };
    if (kind === "left") return { status: "rejected", triesLeft: Number(digits) };

    const waitMinutes = Math.max(1, Math.ceil(Number(digits) / 60));
    return kind === "wait"
      ? { status: "too-many", waitMinutes }
      : { status: "rejected", triesLeft: 0, waitMinutes };
  } catch {
    return { status: "unavailable" };
  }
}

/** 拿到 Google 登入頁的網址；拿不到回 null，由呼叫的畫面說明。 */
export async function getGoogleSignInUrl() {
  try {
    const url = await postToAuth("signin/google", {});
    return url.searchParams.has("error") ? null : url.href;
  } catch {
    return null;
  }
}

async function postToAuth(path: string, fields: Record<string, string>) {
  const csrf = await fetch("/api/auth/csrf");
  if (!csrf.ok) throw new Error(`csrf ${csrf.status}`);
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };

  const response = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Auth-Return-Redirect": "1",
    },
    body: new URLSearchParams({ ...fields, csrfToken, callbackUrl: "/dashboard" }),
  });
  if (!response.ok) throw new Error(`${path} ${response.status}`);

  const { url } = (await response.json()) as { url: string };
  return new URL(url, window.location.origin);
}
