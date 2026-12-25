import { buttonVariants } from "@/components/ui/button";
import { getLoginMethods } from "@/lib/auth/login-methods";
import { getSignedInInvitee } from "@/lib/auth/no-workspace";
import { signOutAction } from "@/lib/auth/session-actions";
import { AuthLinkRow, AuthSurfaceShell, SurfaceRuleCard, TextLink } from "../../_components/auth-surface";
import { InviteAcceptForm } from "./invite-accept-form";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invitee = await getSignedInInvitee(token);

  return (
    <AuthSurfaceShell
      eyebrow="團隊邀請"
      title="接受團隊邀請"
      description={`${invitee ? "接受" : "輸入受邀的電子郵件"}後，系統會把你加入邀請中的通訊處，並依你的身分導向適合的工作台。`}
      surface="app"
      aside={
        <SurfaceRuleCard
          title="邀請分流"
          items={[
            "邀請連結只能加入指定的通訊處。",
            "一般顧問與協作者接受後會進入個人工作台。",
            "主管接受後可查看授權範圍內的團隊摘要與輔導指標。",
            "此邀請不授權平台營運後台。",
          ]}
        />
      }
    >
      <InviteAcceptForm token={token} loginMethods={getLoginMethods()} invitee={invitee} />

      {invitee ? (
        <form action={signOutAction} className="mt-5">
          <button className={buttonVariants({ variant: "monoOutline" })}>登出，換一個帳號</button>
        </form>
      ) : (
        <AuthLinkRow>
          <span>已經加入過？</span>
          <TextLink href="/login">登入工作台</TextLink>
        </AuthLinkRow>
      )}
    </AuthSurfaceShell>
  );
}
