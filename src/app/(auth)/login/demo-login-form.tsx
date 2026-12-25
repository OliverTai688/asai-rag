"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";

import { signInOnPage } from "@/lib/auth/sign-in-on-page";
import { cn } from "@/lib/utils";

type DemoAccount = {
  email: string;
  label: string;
  password: string;
  role: string;
};

export function DemoLoginForm({
  accounts,
  demoLoginEnabled,
}: {
  accounts: DemoAccount[];
  demoLoginEnabled: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  if (!demoLoginEnabled || accounts.length === 0) {
    return null;
  }

  function login(account: DemoAccount) {
    setError(null);
    setPendingEmail(account.email);

    startTransition(async () => {
      const result = await signInOnPage("demo-credentials", {
        email: account.email,
        password: account.password,
      });

      if (result.status === "signed-in") {
        window.location.assign(result.url);
        return;
      }

      setPendingEmail(null);
      setError(
        result.status === "rejected"
          ? "體驗帳號登入失敗，請確認體驗資料已準備完成。"
          : "現在登入不了，請稍後再試。"
      );
    });
  }

  return (
    <div className="mt-4 rounded-xl border border-hairline bg-paper-2 p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
          <Sparkles className="size-3" />
          開發體驗
        </span>
        <p className="text-xs text-muted-foreground">點任一帳號即可一鍵登入</p>
      </div>

      {error ? (
        <p
          ref={errorRef}
          role="alert"
          className="mb-3 scroll-my-4 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5 text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-3">
        {accounts.map((account) => {
          const isLoading = pendingEmail === account.email;

          return (
            <button
              key={account.email}
              type="button"
              onClick={() => login(account)}
              disabled={pendingEmail !== null}
              aria-label={`一鍵登入${account.label}`}
              className={cn(
                "flex flex-col gap-0.5 rounded-lg border border-hairline bg-paper px-3 py-2.5 text-left transition-colors",
                "hover:border-primary disabled:opacity-60",
                isLoading && "border-primary bg-primary/5"
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{account.label}</span>
                {isLoading ? (
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                ) : null}
              </span>
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                {account.email}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
