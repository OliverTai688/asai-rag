/**
 * 只認得 **粗體**，其他一個字都不解讀：網頁程式碼也只會照原字印出來。
 * 換行交給外層的 whitespace-pre-wrap 或 whitespace-pre-line。
 */
export function BoldText({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part))}</>;
}
