import { CALLOUT_TITLES, splitReport } from "./callouts";
import { INTERNAL_ONLY_SECTION_TYPES, type ReportSection } from "./types";

/**
 * 客戶看得到什麼，全部在這一份決定。伺服器送出去以前就拿掉，不是只在畫面上不畫。
 */

/** 標題寫明是給顧問看的 */
const INTERNAL_TITLE =
  /溝通(?:策略|錦囊|注意)|對談建議|對話準備|談話主線|起手問題|人格推論|給顧問|僅供內部|內部(?:參考|備註|摘要|使用)|[（(]內部[)）]/;

/** 只用粗體當標題時，分不出是下一章還是小標；認得出是給客戶的，才從那裡接著給 */
const CLIENT_TITLE =
  /^[^\p{Script=Han}]*(?:市場|法規|行動(?:方案|計畫|清單|步驟)|下一步|建議方案|整體建議|摘要|結論|總結|時程|附錄)/u;

/** 「AI 了解客戶」存成的報告：給顧問的是這五段準備筆記，給客戶的是另外寫的三段 */
export const PREP_NOTES = {
  profile: "客戶輪廓摘要",
  facts: "已確認事實與待確認",
  issues: "可能議題與成熟度",
  card: "對話準備卡",
  remarks: "內部備註",
} as const;
export const CLIENT_NOTES = {
  summary: "本次了解重點",
  issues: "值得一起檢視的方向",
  next: "建議的下一步",
} as const;

const prepTitles: string[] = Object.values(PREP_NOTES);
const isPrepNote = (section: ReportSection) => prepTitles.includes(section.title);

/** AI 有時忘了用框，只寫一個標題。從那個標題到下一章都不給 */
function withoutInternalChapters(content: string): string {
  if (!INTERNAL_TITLE.test(content)) return content;

  const BOLD = 7;
  let hiding: { level: number; indent: number } | null = null;
  let inCode = false;

  return content
    .split("\n")
    .filter((line) => {
      if (/^\s*(?:```|~~~)/.test(line)) inCode = !inCode;
      const hash = inCode ? null : /^\s{0,3}(#{1,6})\s/.exec(line);
      const bold = inCode || hash ? null : /^(\s*)(?:[-*+]\s+|\d+[.、)]\s*)?\*\*([^*]+)\*\*(\s*[（(][^)）]*[)）])?/.exec(line);

      if (INTERNAL_TITLE.test(hash ? line : (bold?.[0] ?? ""))) {
        const level = hash ? hash[1].length : BOLD;
        if (!hiding || level < hiding.level) hiding = { level, indent: bold ? bold[1].length : 0 };
      } else if (hiding && hash && hash[1].length <= hiding.level) {
        hiding = null;
      } else if (hiding?.level === BOLD && bold && bold[1].length <= hiding.indent && CLIENT_TITLE.test(bold[2])) {
        hiding = null;
      }

      const internalRow = /^\s*\|/.test(line) && INTERNAL_TITLE.test(line);
      return !hiding && !internalRow;
    })
    .join("\n");
}

/** 給客戶看的內文：只留正文、市場洞察、法規警示 */
export function withoutInternalNotes(content: string): string {
  const open = /[:：]{3}/.test(content)
    ? splitReport(content)
        .flatMap(({ kind, text }) => {
          if (kind === "text") return [text.trim()];
          return kind === "market" || kind === "legal" ? [`:::${kind}\n${text}\n:::`] : [];
        })
        .join("\n\n")
    : content;

  return withoutInternalChapters(open);
}

/**
 * 以前改過一段再存，客戶版會被五段準備筆記蓋掉。這裡從筆記重新整理出原本那三段。
 * 顧問改過的筆記可能寫了自己的話，不拿來用。
 */
function fromPrepNotes(sections: ReportSection[]): ReportSection[] {
  const note = (title: string) => sections.find((section) => section.title === title && !section.isEdited)?.content ?? "";
  const field = (text: string, label: string) =>
    text
      .split(/\n\s*\n/)
      .find((part) => part.startsWith(`${label}：`))
      ?.slice(label.length + 1)
      .trim();

  const profile = note(PREP_NOTES.profile);
  const relationship = field(profile, "關係背景");
  const coverage = field(profile, "現有保障");
  const summary = [relationship && `- ${relationship}`, coverage && `- 現有保障：${coverage}`].filter(Boolean).join("\n");
  // 議題後面接的是給顧問看的成熟度（「- 醫療（L2）：原因」），從第一條起都不給
  const prep = note(PREP_NOTES.issues);
  const level = prep.search(/（L\d/);
  const issues = (level < 0 ? prep : prep.slice(0, Math.max(0, prep.lastIndexOf("\n- ", level)))).trim();
  const next = field(note(PREP_NOTES.card), "期望下一步") ?? "";

  const sent: ReportSection[] = [
    { id: "client-summary", type: "summary", title: CLIENT_NOTES.summary, content: summary },
    { id: "client-issues", type: "problem", title: CLIENT_NOTES.issues, content: issues },
    { id: "client-next", type: "recommendation", title: CLIENT_NOTES.next, content: next },
  ];
  return [...sent, ...sections.filter((section) => !isPrepNote(section))];
}

/** 給客戶的版本：整章都是內部的不給，章節裡寫給顧問的也不給 */
export function toClientVersion(sections: ReportSection[]): ReportSection[] {
  return (sections.some(isPrepNote) ? fromPrepNotes(sections) : sections)
    .filter((section) => !INTERNAL_ONLY_SECTION_TYPES.includes(section.type) && !INTERNAL_TITLE.test(section.title))
    .map((section) => ({ ...section, content: withoutInternalNotes(section.content) }))
    .filter((section) => section.content.trim());
}

/** 客戶版是另外寫的，還是從內部版濾出來的。另外寫的，改內部版不可以動到它 */
export function isSeparateClientVersion(internal: ReportSection[], client: ReportSection[]): boolean {
  if (internal.some(isPrepNote)) return true;
  const titles = (sections: ReportSection[]) => toClientVersion(sections).map((section) => section.title).join("\n");
  return client.length > 0 && titles(client) !== titles(internal);
}

/** 下載給客戶的檔案：提示框改成一般的引言，不留記號 */
export function toClientFile(title: string, sections: ReportSection[]): string {
  const chapters = toClientVersion(sections).map((section) => {
    const body = splitReport(section.content).map(({ kind, text }) =>
      kind === "market" || kind === "legal"
        ? [`**${CALLOUT_TITLES[kind]}**`, "", ...text.split("\n")].map((line) => `> ${line}`.trimEnd()).join("\n")
        : text.trim(),
    );
    return `## ${section.title}\n\n${body.join("\n\n")}`;
  });
  return `${[`# ${title}`, ...chapters].join("\n\n")}\n`;
}
