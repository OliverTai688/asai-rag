import {
  AuthFormCard,
  AuthSurfaceShell,
  SurfaceRuleCard,
} from "../../../(auth)/_components/auth-surface";

export default function SuperAdminLoginPage() {
  return (
    <AuthSurfaceShell
      eyebrow="平台營運入口"
      title="平台管理員登入"
      description="平台管理員使用獨立入口，不與一般顧問或客戶登入混用。此入口只服務誠問 AI 內部營運、客服、財務與系統管理者。"
      surface="platform"
      aside={
        <SurfaceRuleCard
          title="平台安全規則"
          icon="platform"
          items={[
            "平台管理權限與顧問、客戶入口完全分離。",
            "查看敏感資料必須留下原因與稽核紀錄。",
            "代管存取必須具備原因、範圍與到期時間。",
            "客服不得無痕或永久接管帳號。",
          ]}
        />
      }
    >
      <AuthFormCard
        title="平台管理員"
        description="正式版本會要求平台身分、多因素驗證與更嚴格的稽核。"
        fields={[
          { id: "email", label: "平台電子郵件", type: "email", placeholder: "operator@sincere-ai.internal" },
          { id: "password", label: "密碼", type: "password", placeholder: "輸入平台密碼" },
          { id: "mfa", label: "多因素驗證碼", placeholder: "6 位數驗證碼" },
        ]}
        primaryLabel="登入平台後台"
        helper="此入口不建立一般顧問工作台登入狀態；平台人員請從此入口進入。"
      />
    </AuthSurfaceShell>
  );
}
