type SignInOutcome =
  | { status: "signed-in"; url: string }
  | { status: "rejected" }
  | { status: "too-many"; waitMinutes: number }
  | { status: "unavailable" };

/**
 * 留在原頁登入。自己跟伺服器要憑證再送出，不用 next-auth 的 signIn：
 * 它連不上伺服器時會自己換頁，信箱就不見了。
 */
export async function signInOnPage(
  provider: "password" | "email-code" | "demo-credentials",
  credentials: Record<string, string>
): Promise<SignInOutcome> {
  try {
    const url = await postToAuth(`callback/${provider}`, credentials);
    const error = url.searchParams.get("error");

    if (!error) return { status: "signed-in", url: url.href };
    if (error !== "CredentialsSignin") return { status: "unavailable" };

    const wait = /^wait_(\d+)$/.exec(url.searchParams.get("code") ?? "");
    return wait
      ? { status: "too-many", waitMinutes: Math.max(1, Math.ceil(Number(wait[1]) / 60)) }
      : { status: "rejected" };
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
