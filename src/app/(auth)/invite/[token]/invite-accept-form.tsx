"use client";

import { useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { LoginMethods } from "@/lib/auth/login-methods";

function describeLoginAfterAccept({ google, emailCode }: LoginMethods) {
  const withoutPassword = [google && " Google ", emailCode && "電子郵件驗證碼"].filter(Boolean).join("或").trimEnd();

  return withoutPassword
    ? `接受後用同一個信箱登入：設過密碼就用密碼，沒設過就用${withoutPassword}。`
    : "設過密碼的話，接受後就能登入。沒設過的話，接受後會先加入通訊處，但現在還不能登入，請聯絡邀請你的人。";
}

const DEFAULT_ERROR = "邀請驗證失敗，請確認電子郵件，或聯絡邀請你的人。";

const ERROR_MESSAGES: Record<string, string> = {
  INVITE_EMAIL_MISMATCH: "這不是受邀的信箱，請改用收到邀請的那一個。",
  INVITE_ALREADY_ACCEPTED: "這份邀請已經接受過了，請直接登入。",
  INVITE_EXPIRED: "這份邀請已經過期，請聯絡邀請你的人重新邀請。",
  INVITE_NOT_FOUND: "找不到這份邀請，請確認連結是否完整，或聯絡邀請你的人。",
  INVITE_NOT_ACCEPTABLE: "這份邀請已經不能用了，請聯絡邀請你的人。",
  INVITE_ORGANIZATION_INACTIVE: "這個通訊處目前停用，請聯絡邀請你的人。",
};

export function InviteAcceptForm({ token, loginMethods }: { token: string; loginMethods: LoginMethods }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const response = await fetch(`/api/invite/${encodeURIComponent(token)}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, name }),
      }).catch(() => null);

      if (!response || response.status >= 500) {
        setError("現在連不上，請稍後再試。");
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(ERROR_MESSAGES[body?.error ?? ""] ?? DEFAULT_ERROR);
        return;
      }

      window.location.assign("/login");
    });
  }

  return (
    <Card className="bg-surface">
      <CardHeader>
        <CardTitle>接受邀請</CardTitle>
        <p className="text-sm leading-6 text-muted-foreground">
          請輸入收到邀請的電子郵件。{describeLoginAfterAccept(loginMethods)}
        </p>
      </CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">受邀電子郵件</span>
            <Input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">顯示名稱</span>
            <Input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          {error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5 text-destructive">{error}</p> : null}
          <button className={buttonVariants({ variant: "mono", size: "lg", className: "w-full" })} disabled={isPending}>
            {isPending ? "驗證中..." : "接受邀請"}
            <ArrowRight className="size-4" />
          </button>
        </form>
      </CardContent>
    </Card>
  );
}
