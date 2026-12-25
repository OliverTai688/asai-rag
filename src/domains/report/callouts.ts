import { INTERNAL_ONLY_SECTION_TYPES, type ReportSection } from "./types";

/**
 * 報告內文裡的提示框，寫法是一行 :::market、內容、再一行 :::。
 *
 * 「溝通錦囊」（strategy）只給顧問看。給客戶的版本在伺服器就拿掉，不是只在畫面上不畫出來。
 * AI 寫錯格式時也照樣收：沒有收尾、多一個冒號、全形冒號、不認得的名稱，一律先當成內部的。
 */
export type CalloutTag = "market" | "legal" | "strategy";
export type ReportPart = { kind: "text" | CalloutTag | "unknown"; text: string };

const TAGS: readonly string[] = ["market", "legal", "strategy"];
const MARK = /([:：]{3,})[^\S\n]*(\S*)/g;

export function splitReport(content: string): ReportPart[] {
  const parts: ReportPart[] = [];
  let kind: ReportPart["kind"] = "text";
  let from = 0;

  const push = (to: number) => {
    const text = content.slice(from, to);
    if (text.trim()) parts.push({ kind, text: kind === "text" ? text : text.trim() });
  };

  for (const mark of content.matchAll(MARK)) {
    const [whole, colons, word] = mark;
    const name = /^[a-z]+/i.exec(word)?.[0] ?? "";
    push(mark.index);

    if (TAGS.includes(name.toLowerCase())) {
      kind = name.toLowerCase() as CalloutTag;
      from = mark.index + whole.length - word.length + name.length;
    } else {
      kind = kind === "text" && word ? "unknown" : "text";
      from = mark.index + colons.length;
    }
  }

  push(content.length);
  return parts;
}

/** 給客戶看的內文：只留正文、市場洞察、法規警示 */
export function withoutInternalNotes(content: string): string {
  if (!/[:：]{3}/.test(content)) return content;
  return splitReport(content)
    .flatMap(({ kind, text }) => {
      if (kind === "text") return [text.trim()];
      return kind === "market" || kind === "legal" ? [`:::${kind}\n${text}\n:::`] : [];
    })
    .join("\n\n");
}

/** 給客戶的版本：整章都是內部的不給，章節裡的「溝通錦囊」也不給 */
export function toClientVersion(sections: ReportSection[]): ReportSection[] {
  return sections
    .filter((section) => !INTERNAL_ONLY_SECTION_TYPES.includes(section.type))
    .map((section) => ({ ...section, content: withoutInternalNotes(section.content) }));
}
