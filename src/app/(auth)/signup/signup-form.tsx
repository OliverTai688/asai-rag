"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { carryEmailToLogin } from "../_components/carried-email";

export function SignupForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setEmailTaken(false);

    startTransition(async () => {
      const response = await fetch("/api/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      if (response.status === 409) {
        setEmailTaken(true);
        return;
      }

      if (!response.ok) {
        setError("註冊失敗，請確認資料後再試一次。");
        return;
      }

      const result = await signIn("password", {
        email,
        password,
        redirect: false,
        callbackUrl: "/dashboard",
      });

      window.location.assign(result?.url ?? "/dashboard");
    });
  }

  return (
    <Card className="bg-surface">
      <CardHeader>
        <CardTitle>建立帳號</CardTitle>
        <p className="text-sm leading-6 text-muted-foreground">
          建立個人工作區後即可整理客戶資料；正式使用前仍需完成法遵、監控與通知設定。
        </p>
      </CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">姓名</span>
            <Input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">電子郵件</span>
            <Input value={email} onChange={(event) => { setEmail(event.target.value); setEmailTaken(false); }} type="email" autoComplete="username" required />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">密碼</span>
            <Input value={password} onChange={(event) => setPassword(event.target.value)} type="password" minLength={10} autoComplete="new-password" required />
          </label>
          {error ? <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5 text-destructive">{error}</p> : null}
          {emailTaken ? (
            <div role="alert" className="flex items-center justify-between gap-3 border-l-2 border-primary pl-3 text-sm leading-6 text-ink">
              <span>這個信箱已經有帳號了，<span className="inline-block">請直接登入。</span></span>
              <Link
                href="/login"
                onNavigate={() => carryEmailToLogin(email)}
                className={cn(buttonVariants({ variant: "monoOutline" }))}
              >
                登入
              </Link>
            </div>
          ) : null}
          <button className={buttonVariants({ variant: "mono", size: "lg", className: "w-full" })} disabled={isPending}>
            {isPending ? "建立中..." : "建立帳號"}
            <ArrowRight className="size-4" />
          </button>
        </form>
      </CardContent>
    </Card>
  );
}
