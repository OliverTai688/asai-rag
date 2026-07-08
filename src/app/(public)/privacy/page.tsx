import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export const metadata = {
  title: "隱私權政策 | 誠問 AI",
  description: "誠問 AI 的隱私權政策、資料使用方式與 AI 輔助說明。",
};

const sections = [
  {
    title: "我們收集的資料",
    body: [
      "帳號與工作區資料：姓名、角色、所屬組織與通訊處、登入紀錄。",
      "顧問工作資料：您輸入的客戶基本資料、保單、家庭關係、訪談筆記、報告與團隊管理資訊。",
      "服務使用紀錄：您使用的功能、AI 互動次數與相關的系統紀錄，用於維運與服務品質改善。",
    ],
  },
  {
    title: "資料如何使用",
    body: [
      "用於提供 CRM、訪前規劃、AI 了解客戶、劇場演練、報告與客戶服務頁面等功能。",
      "用於帳號權限管理、用量計算、系統除錯與資訊安全防護。",
      "電子郵件通知與線上金流付款功能將依服務推出時程逐步開放。",
    ],
  },
  {
    title: "資料保護與存取",
    body: [
      "您的業務資料僅限您所屬的組織存取；主管預設只能看到彙總數據，無法查看成員名下的客戶明細。",
      "若客服人員因協助您處理問題而需要查看特定資料，僅會在您同意的範圍內、記錄查看原因與時間後進行，並設有時效限制。",
      "我們不會將您的登入憑證、密碼或其他機敏資訊保存於報告、頁面或對外文件中。",
    ],
  },
  {
    title: "AI 使用與責任邊界",
    body: [
      "誠問 AI 產出的建議、摘要、訪談問題與報告草稿僅供輔助參考，不構成保險、投資、法律或稅務建議。",
      "顧問與所屬組織仍須自行確認事實、法規、商品適合度與客戶意願，並依規定完成必要的告知與同意程序。",
      "AI 產出內容可能有誤或不完整；涉及高度敏感的客戶資料與正式文件，應經人工審閱後才能使用。",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-8 sm:px-8 lg:px-10">
        <header className="flex items-center justify-between border-b border-hairline pb-5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1A3A6B] text-sm font-bold text-white">
              誠
            </span>
            <span className="text-sm font-semibold text-ink">誠問 AI</span>
          </Link>
          <Link href="/terms" className={buttonVariants({ variant: "monoOutline", size: "sm" })}>
            服務條款
          </Link>
        </header>

        <section className="max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-normal text-muted-foreground">
            隱私權政策
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">隱私權政策</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            本頁說明誠問 AI 如何收集、使用與保護您的資料。服務仍在持續完善中，內容將隨功能推出適時更新。
          </p>
        </section>

        <section className="grid gap-4">
          {sections.map((section) => (
            <article key={section.title} className="rounded-lg border border-hairline bg-card p-5">
              <h2 className="text-lg font-semibold text-ink">{section.title}</h2>
              <ul className="mt-4 space-y-2 text-sm leading-6 text-muted-foreground">
                {section.body.map((item) => (
                  <li key={item} className="border-l border-hairline pl-3">
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <footer className="border-t border-hairline pt-5 text-xs leading-5 text-muted-foreground">
          更新日期：2026-06-19。若需要刪除、匯出或修正資料，請洽您的組織管理員，或聯繫我們的客服團隊協助處理。
        </footer>
      </div>
    </main>
  );
}
