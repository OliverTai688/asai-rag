import { connection } from "next/server";

import { getLoginMethods } from "@/lib/auth/login-methods";
import { AuthLinkRow, AuthSurfaceShell, SurfaceRuleCard, TextLink } from "../_components/auth-surface";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  // 依開站當下的設定顯示登入方式，不沿用打包時的。
  await connection();
  const { emailCode } = getLoginMethods();

  return (
    <AuthSurfaceShell
      eyebrow="建立工作區"
      title="建立你的誠問 AI 帳號"
      description="建立個人工作區後即可開始整理客戶資料與 AI 對話。若你受邀加入既有通訊處，請使用邀請信中的連結完成加入。"
      surface="app"
      aside={
        <SurfaceRuleCard
          title="帳號使用方式"
          items={[
            "帳號密碼註冊會建立你的個人工作區。",
            "使用 Google 登入時，會連結同一個電子郵件帳號。",
            ...(emailCode ? ["電子郵件驗證碼可作為無密碼登入方式。"] : []),
            "團隊成員請從邀請信加入既有通訊處。",
          ]}
        />
      }
    >
      <SignupForm />

      <AuthLinkRow>
        <span>已有帳號？</span>
        <TextLink href="/login">登入</TextLink>
        <span>方案比較請看</span>
        <TextLink href="/pricing">價格方案</TextLink>
      </AuthLinkRow>
    </AuthSurfaceShell>
  );
}
