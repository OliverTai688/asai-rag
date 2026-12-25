"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Mail } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EMAIL_CODE_MAX_ATTEMPTS } from "@/lib/auth/email-code-rules";
import { postJson } from "@/lib/auth/fetch-with-deadline";
import { LOGIN_WINDOW_MINUTES } from "@/lib/auth/login-attempt-rules";
import { goToGoogleSignIn, signInOnPage, type SignInFailure } from "@/lib/auth/sign-in-on-page";
import { clearCarriedEmail, peekCarriedEmail } from "../_components/carried-email";

type LoginMethod = "password" | "code";

/** 把游標放回欄位並全選：留著的內容可以直接再送一次，重打就會整格換掉。 */
function refocus(input: HTMLInputElement | null) {
  input?.focus();
  input?.select();
}

const UNAVAILABLE_MESSAGE = "現在登入不了，請稍後再試。";

function describePasswordFailure(result: SignInFailure, emailCodeEnabled: boolean) {
  if (result.status === "unavailable") return UNAVAILABLE_MESSAGE;

  if (result.waitMinutes) {
    return `錯太多次了，請等 ${result.waitMinutes} 分鐘再試${emailCodeEnabled ? "，或改用電子郵件驗證碼登入" : ""}。`;
  }

  if (result.status === "rejected" && result.triesLeft) {
    return `信箱或密碼不對，再錯 ${result.triesLeft} 次就要等 ${LOGIN_WINDOW_MINUTES} 分鐘。${emailCodeEnabled ? "也可以改用電子郵件驗證碼登入。" : ""}`;
  }

  return "信箱或密碼不對，請再試一次。";
}

export function LoginAuthForm({
  googleEnabled,
  emailCodeEnabled,
  initialError = null,
}: {
  googleEnabled: boolean;
  emailCodeEnabled: boolean;
  initialError?: string | null;
}) {
  const [method, setMethod] = useState<LoginMethod>("password");
  const [email, setEmail] = useState(peekCarriedEmail);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [isPending, startTransition] = useTransition();
  const passwordRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const codeFailures = useRef(0);
  /** 連不上而留著內容時是 true，直到重打第一個字。這段時間點一下欄位也維持全選。 */
  const keepSelected = useRef(false);

  useEffect(() => {
    if (!peekCarriedEmail()) return;

    clearCarriedEmail();
    passwordRef.current?.focus();
  }, []);

  function switchMethod(next: LoginMethod) {
    setMethod(next);
    setError(null);
    setMessage(null);
  }

  function handlePasswordLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = await signInOnPage("password", { email, password });
      if (result.status === "returned") return;

      // 只有比對過、確定不對才清空；其他時候密碼可能是對的，留著再送一次就好。
      if (result.status === "rejected") setPassword("");
      keepSelected.current = result.status === "unavailable";
      setError(describePasswordFailure(result, emailCodeEnabled));
      refocus(passwordRef.current);
    });
  }

  function requestCode() {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await postJson("/api/auth/email-code/request", { email });

      if (!response) {
        setError("現在寄不出驗證碼，請稍後再試。");
        return;
      }

      if (response.status >= 400) {
        setError(
          response.status === 400
            ? "這個信箱寄不出去，請確認有沒有打對。"
            : "現在寄不出驗證碼，請稍後再試，或用密碼登入。"
        );
        return;
      }

      codeFailures.current = 0;
      setCode("");
      setMessage("驗證碼已寄出，請在 10 分鐘內輸入。");
      codeRef.current?.focus();
    });
  }

  function handleCodeLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = await signInOnPage("email-code", { email, code });
      if (result.status === "returned") return;

      keepSelected.current = result.status === "unavailable";
      if (result.status === "rejected") {
        setCode("");
        codeFailures.current += 1;
        setError(
          codeFailures.current < EMAIL_CODE_MAX_ATTEMPTS
            ? "驗證碼不對或已經過期，請再試一次，或重新寄送。"
            : "驗證碼不對或已經過期，請重新寄送。"
        );
      } else {
        setError(UNAVAILABLE_MESSAGE);
      }
      refocus(codeRef.current);
    });
  }

  // 點在選取的字上，瀏覽器放開時會取消選取。所以按下時先取消，點完再全選，才留得住。
  const keepSelectedOnClick = {
    onMouseDown(event: React.MouseEvent<HTMLInputElement>) {
      if (keepSelected.current) event.currentTarget.setSelectionRange(0, 0);
    },
    onClick(event: React.MouseEvent<HTMLInputElement>) {
      if (keepSelected.current) event.currentTarget.select();
    },
  };

  function handleGoogleLogin() {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      if ((await goToGoogleSignIn()) === "unavailable") setError(UNAVAILABLE_MESSAGE);
    });
  }

  const errorNote = error ? (
    <p
      role="alert"
      className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-5 text-destructive"
    >
      {error}
    </p>
  ) : null;

  const emailField = (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-muted-foreground">電子郵件</span>
      <Input
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        placeholder="advisor@example.com"
        autoComplete="username"
        aria-label="電子郵件"
      />
    </label>
  );

  const passwordForm = (
    <form className="space-y-3" onSubmit={handlePasswordLogin}>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground">密碼</span>
        <Input
          ref={passwordRef}
          value={password}
          onChange={(event) => {
            keepSelected.current = false;
            setPassword(event.target.value);
          }}
          {...keepSelectedOnClick}
          type="password"
          placeholder="輸入密碼"
          autoComplete="current-password"
          aria-label="密碼"
        />
      </label>
      {errorNote}
      <button
        className={buttonVariants({ variant: "mono", size: "lg", className: "w-full" })}
        disabled={isPending}
      >
        {isPending ? "登入中…" : "帳號密碼登入"}
        <ArrowRight className="size-4" />
      </button>
    </form>
  );

  return (
    <Card className="bg-surface">
      <CardHeader>
        <CardTitle>登入工作台</CardTitle>
        <p className="text-sm leading-6 text-muted-foreground">
          正式客戶資料只在登入後的工作區中處理。
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {emailCodeEnabled ? (
          <Tabs
            value={method}
            onValueChange={(value) => switchMethod(value as LoginMethod)}
            className="gap-4"
            data-testid="login-method-tabs"
          >
            <TabsList
              aria-label="登入方式"
              className="grid w-full grid-cols-2 gap-1 rounded-lg group-data-horizontal/tabs:h-auto border border-hairline bg-paper-2 p-1"
            >
              <TabsTrigger
                type="button"
                value="password"
                tabIndex={0}
                data-testid="login-method-password"
                className="h-10 rounded-md py-1.5 font-semibold data-active:border-hairline data-active:bg-card data-active:text-ink"
              >
                帳號密碼
              </TabsTrigger>
              <TabsTrigger
                type="button"
                value="code"
                tabIndex={0}
                data-testid="login-method-code"
                className="h-10 rounded-md py-1.5 font-semibold data-active:border-hairline data-active:bg-card data-active:text-ink"
              >
                電子郵件驗證碼
              </TabsTrigger>
            </TabsList>

            {emailField}

            <TabsContent value="password" tabIndex={-1} className="mt-0">
              {passwordForm}
            </TabsContent>

            <TabsContent value="code" tabIndex={-1} className="mt-0" data-testid="login-code-panel">
              <form className="space-y-3" onSubmit={handleCodeLogin}>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">驗證碼</span>
                  <div className="flex gap-2">
                    <Input
                      ref={codeRef}
                      value={code}
                      onChange={(event) => {
                        keepSelected.current = false;
                        setCode(event.target.value);
                      }}
                      {...keepSelectedOnClick}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="6 位數驗證碼"
                      aria-label="驗證碼"
                    />
                    <button
                      type="button"
                      className={buttonVariants({ variant: "monoOutline", size: "default", className: "shrink-0" })}
                      onClick={requestCode}
                      disabled={!email || isPending}
                    >
                      <Mail className="size-4" />
                      寄送
                    </button>
                  </div>
                </label>
                {errorNote}
                <button
                  className={buttonVariants({ variant: "mono", size: "lg", className: "w-full" })}
                  disabled={isPending}
                >
                  {isPending ? "登入中…" : "電子郵件驗證碼登入"}
                  <ArrowRight className="size-4" />
                </button>
              </form>
            </TabsContent>
          </Tabs>
        ) : (
          <div className="space-y-4">
            {emailField}
            {passwordForm}
            <p className="text-xs leading-5 text-muted-foreground">
              {googleEnabled
                ? "電子郵件驗證碼還沒開放。沒設過密碼的話，請用同一個信箱的 Google 帳號登入。"
                : "電子郵件驗證碼還沒開放，目前只能用密碼登入。"}
            </p>
          </div>
        )}

        {googleEnabled ? (
          <>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-hairline" />
              或
              <span className="h-px flex-1 bg-hairline" />
            </div>
            <button
              type="button"
              className={buttonVariants({ variant: "monoOutline", size: "lg", className: "w-full" })}
              disabled={isPending}
              onClick={handleGoogleLogin}
            >
              使用 Google 登入
              <ArrowRight className="size-4" />
            </button>
          </>
        ) : null}

        {message ? (
          <p role="status" className="text-xs leading-5 text-muted-foreground">{message}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
