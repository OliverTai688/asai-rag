/**
 * 報告內文裡的提示框，寫法是一行 :::market、內容、再一行 :::。
 *
 * AI 寫錯格式時也照樣收：沒有收尾、多一個冒號、全形冒號、把記號寫進標題裡。
 * 不認得的名稱一律先當成內部的（unknown），客戶版不給。
 */
export type CalloutTag = "market" | "legal" | "strategy";
export type ReportPart = { kind: "text" | CalloutTag | "unknown"; text: string };

export const CALLOUT_TITLES: Record<CalloutTag, string> = {
  market: "市場洞察",
  legal: "法規警示",
  strategy: "溝通錦囊 (內部)",
};

interface Mark {
  at: number;
  end: number;
  opens: CalloutTag | "unknown" | null;
  word: string;
}

const TAGS: string[] = Object.keys(CALLOUT_TITLES);
const MARK_IN_TITLE = /[^\S\n]*[（(]?[^\S\n]*[:：]{3,}[^\S\n]*(market|legal|strategy)[^\S\n]*[)）]?/gi;
/** 一整行都是標題：# 開頭，或整行只有粗體（後面最多跟著記號和冒號） */
const TITLE_LINE =
  /^[^\S\n]{0,3}(?:#{1,6}[^\S\n].*|(?:\d+[.、)][^\S\n]*)?\*\*[^*\n]+\*\*[^\S\n]*(?:[（(]?[^\S\n]*[:：]{3,}[^\S\n]*[a-z]+[^\S\n]*[)）]?)?[^\S\n]*[:：]?[^\S\n]*)$/gim;

/** 「3. **溝通策略 (:::strategy)**」這種寫在標題裡的記號，改成一般的標題 */
function tidyTitles(content: string): string {
  return content.replace(TITLE_LINE, (line) =>
    line.replace(MARK_IN_TITLE, (_, name: string) => (name.toLowerCase() === "strategy" ? "（內部）" : "")),
  );
}

function readMarks(content: string): Mark[] {
  // 名稱裡不收冒號，「::: :::strategy」才不會把後面的開頭吃掉
  return [...content.matchAll(/([:：]{3,})[^\S\n]*([^\s:：]*)/g)].map((mark) => {
    const [whole, colons, word] = mark;
    const at = mark.index;
    const name = /^[a-z]+/i.exec(word)?.[0].toLowerCase() ?? "";

    if (TAGS.includes(name)) {
      return { at, end: at + whole.length - word.length + name.length, opens: name as CalloutTag, word };
    }

    // 名稱不認得，但自己佔一行的，也是開頭；:::end、:::/strategy 是收尾
    const alone = /^[:：]{3,}[^\s:：]+[^\S\n]*(?:\n|$)/.test(content.slice(at)) && !/^(?:end|\/)/i.test(word);
    return { at, end: at + colons.length, opens: alone ? "unknown" : null, word };
  });
}

export function splitReport(raw: string): ReportPart[] {
  const content = /[:：]{3}/.test(raw) ? tidyTitles(raw) : raw;
  const marks = readMarks(content);
  // 開頭和收尾一樣多，才當成框裡有框；不一樣多就是忘了收尾，下一個開頭直接接手
  const opened = marks.filter((mark) => mark.opens).length;
  const nested = opened <= marks.length - opened;

  const parts: ReportPart[] = [];
  let boxes: ReportPart["kind"][] = [];
  let from = 0;

  const push = (to: number) => {
    const text = content.slice(from, to);
    // 內部的框裡不管再包什麼，都還是內部的
    const kind = boxes.find((box) => box === "strategy" || box === "unknown") ?? boxes.at(-1) ?? "text";
    if (text.trim()) parts.push({ kind, text: kind === "text" ? text : text.trim() });
  };

  for (const mark of marks) {
    push(mark.at);
    const opens = mark.opens ?? (boxes.length === 0 && mark.word ? "unknown" : null);
    if (opens) boxes = nested ? [...boxes, opens] : [opens];
    else boxes = boxes.slice(0, -1);
    from = mark.end;
  }

  push(content.length);
  return parts;
}
