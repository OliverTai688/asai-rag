import { leaveFor, withDeadline } from "@/lib/auth/fetch-with-deadline";

export type SignInFailure =
  /** 有比對過，不對。triesLeft 快滿時才有；0 代表已經滿了，要等 waitMinutes。 */
  | { status: "rejected"; triesLeft?: number; waitMinutes?: number }
  | { status: "too-many"; waitMinutes: number }
  | { status: "unavailable" };

/** 換過去之後又按上一頁回來，不用說明。 */
type Returned = { status: "returned" };

/**
 * 留在原頁登入，成功就換到工作台，所以只有沒換過去、或又按上一頁回來才會回傳。自己跟伺服器要憑證再送出，不用 next-auth 的 signIn：
 * 它連不上伺服器時會自己換頁，信箱就不見了。
 */
export async function signInOnPage(
  provider: "password" | "email-code" | "demo-credentials",
  credentials: Record<string, string>
): Promise<SignInFailure | Returned> {
  try {
    const url = await postToAuth(`callback/${provider}`, credentials);
    const error = url.searchParams.get("error");

    if (!error) {
      return { status: (await leaveFor(url.href)) === "returned" ? "returned" : "unavailable" };
    }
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

/** 換到 Google 的登入頁。沒換成、或又按上一頁回來才會回傳。 */
export async function goToGoogleSignIn(): Promise<"unavailable" | "returned"> {
  try {
    const url = await postToAuth("signin/google", {});
    if (!url.searchParams.has("error") && (await leaveFor(url.href)) === "returned") return "returned";
  } catch {
    // 連不上和被拒絕都一樣：留在原頁。
  }

  return "unavailable";
}

function postToAuth(path: string, fields: Record<string, string>) {
  return withDeadline(async (signal) => {
    const csrf = await fetch("/api/auth/csrf", { signal });
    if (!csrf.ok) throw new Error(`csrf ${csrf.status}`);
    const { csrfToken } = (await csrf.json()) as { csrfToken: string };

    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Auth-Return-Redirect": "1",
      },
      body: new URLSearchParams({ ...fields, csrfToken, callbackUrl: "/dashboard" }),
      signal,
    });
    if (!response.ok) throw new Error(`${path} ${response.status}`);

    const { url } = (await response.json()) as { url: string };
    return new URL(url, window.location.origin);
  });
}
