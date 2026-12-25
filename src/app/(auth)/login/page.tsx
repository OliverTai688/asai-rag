import { redirect } from "next/navigation";
import { connection } from "next/server";

import { buttonVariants } from "@/components/ui/button";
import { getLoginMethods } from "@/lib/auth/login-methods";
import { getNoWorkspaceNextStep } from "@/lib/auth/no-workspace";
import { signOutAction } from "@/lib/auth/session-actions";
import { demoLoginAccounts, isDemoPasswordLoginEnabled } from "@/lib/demo-login";
import { AuthLinkRow, AuthSurfaceShell, SurfaceRuleCard, TextLink } from "../_components/auth-surface";
import { DemoLoginForm } from "./demo-login-form";
import { LoginAuthForm } from "./login-auth-form";

/** 沒有留在原頁的登入（Google）回到這裡時，網址的 error 要說的話。 */
function describeSignInError(error: string | string[] | undefined) {
  if (!error) return null;
  if (error === "AccountDisabled") return "這個帳號現在不能登入，請聯絡通訊處負責人。";
  if (error === "OAuthCallbackError") return "Google 登入沒完成，請再試一次或用密碼登入。";
  return "現在登入不了，請稍後再試。";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  // 依開站當下的設定顯示登入方式，不沿用打包時的。
  await connection();
  const loginMethods = getLoginMethods();
  const nextStep = await getNoWorkspaceNextStep();
  const signInError = describeSignInError((await searchParams).error);

  if (nextStep && "invitePath" in nextStep) redirect(nextStep.invitePath);

  if (nextStep) {
    return (
      <AuthSurfaceShell
        eyebrow={nextStep.email}
        title={nextStep.title}
        description={nextStep.description}
        surface="app"
        aside={null}
      >
        <form action={signOutAction}>
          <button className={buttonVariants({ variant: "mono", size: "lg" })}>{nextStep.signOutLabel}</button>
        </form>
      </AuthSurfaceShell>
    );
  }

  return (
    <AuthSurfaceShell
      eyebrow="顧問工作台"
      title="回到你的工作台"
      description="顧問、協作者與通訊處主管由此登入。登入後系統會依你的身分導向個人工作台或通訊處管理台。"
      surface="app"
      aside={
        <SurfaceRuleCard
          title="登入後分流"
          items={[
            "一般顧問與協作者會回到自己的工作台。",
            "通訊處負責人與主管可進入團隊管理台。",
            "客戶請使用客戶報告入口，不會進入內部工作區。",
            "平台營運人員使用獨立的管理入口。",
          ]}
        />
      }
    >
      <LoginAuthForm
        googleEnabled={loginMethods.google}
        emailCodeEnabled={loginMethods.emailCode}
        initialError={signInError}
      />

      <DemoLoginForm
        accounts={isDemoPasswordLoginEnabled ? demoLoginAccounts : []}
        demoLoginEnabled={isDemoPasswordLoginEnabled}
      />

      <AuthLinkRow>
        <span>還沒有帳號？</span>
        <TextLink href="/signup">建立帳號</TextLink>
        <span>客戶入口請至</span>
        <TextLink href="/client-login">客戶登入</TextLink>
      </AuthLinkRow>
    </AuthSurfaceShell>
  );
}
