import {
  AuthLinkRow,
  AuthSurfaceShell,
  SurfaceRuleCard,
  TextLink,
} from "../../(auth)/_components/auth-surface";
import { ClientLoginForm } from "./_components/client-login-form";

export default async function ClientLoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const initialToken = params?.token ?? "";

  return (
    <AuthSurfaceShell
      eyebrow="客戶入口"
      title="客戶報告入口"
      description="客戶登入後只能查看被授權的報告、預約、回覆或補資料，不會進入顧問內部工作區。"
      surface="client"
      aside={
        <SurfaceRuleCard
          title="客戶可見性"
          icon="client"
          items={[
            "只能看授權報告與自己的互動資料。",
            "不可查看其他客戶、團隊績效或內部工作紀錄。",
            "分享授權連結仍可使用；客戶登入作為長期入口。",
            "分享頁可顯示通訊處與單位品牌。",
          ]}
        />
      }
    >
      <ClientLoginForm initialToken={initialToken} />

      <AuthLinkRow>
        <span>收到分享連結？</span>
        <TextLink href="/client-login?token=demo-share-wang">使用分享授權登入</TextLink>
        <span>顧問請走</span>
        <TextLink href="/login">工作台登入</TextLink>
      </AuthLinkRow>
    </AuthSurfaceShell>
  );
}
