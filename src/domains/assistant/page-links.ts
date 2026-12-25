/**
 * AI 助理說要帶你去哪一頁時，只打開站內這幾頁。
 * 那段字是 AI 寫的，可能照抄別人填的資料，不能直接當成網址。
 */
const PAGES = [
  "dashboard", "crm", "spin", "theater", "pre-visit", "reports", "team", "issues", "settings", "notes", "interview",
];
const PAGE = new RegExp(`^/(?:${PAGES.join("|")})(?:/[A-Za-z0-9_-]{1,64}){0,2}$`);

export function pageToOpen(raw: string): string | null {
  const path = raw.trim();
  return PAGE.test(path) ? path : null;
}
