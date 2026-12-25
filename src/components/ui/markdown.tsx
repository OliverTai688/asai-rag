import ReactMarkdown, { type Components, type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Lightbulb, Scale, TrendingUp, type LucideIcon } from "lucide-react";

import { BoldText } from "@/components/ui/bold-text";
import { splitReport, type CalloutTag } from "@/domains/report/callouts";
import { cn } from "@/lib/utils";

interface MarkdownProps {
  content: string;
  className?: string;
  /** 顧問自己的畫面才設。沒設的時候不畫「溝通錦囊（內部）」 */
  isInternal?: boolean;
}

const CALLOUTS: Record<CalloutTag, { title: string; icon: LucideIcon }> = {
  market: { title: "市場洞察", icon: TrendingUp },
  legal: { title: "法規警示", icon: Scale },
  strategy: { title: "溝通錦囊 (內部)", icon: Lightbulb },
};

/**
 * 內文是 AI 寫的，裡面可能有別人填的客戶資料，所以不收網頁程式碼：
 * 只認得換行（AI 常在表格裡寫 <br>），其他標籤拿掉、留下字。
 */
interface HastNode {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

function rehypeTextOnly() {
  return (tree: HastNode) => {
    const walk = (node: HastNode) => {
      node.children = node.children?.map((child) => {
        if (child.type !== "raw") {
          walk(child);
          return child;
        }
        const value = child.value ?? "";
        return /^\s*<br\s*\/?>\s*$/i.test(value)
          ? { type: "element", tagName: "br", properties: {}, children: [] }
          : { type: "text", value: value.replace(/<[^>]*>/g, "") };
      });
    };
    walk(tree);
  };
}

const rehypePlugins = [rehypeTextOnly] as Options["rehypePlugins"];

/** 圖片網址會在打開報告的那一刻自動連出去，所以只留圖片的說明文字 */
const components: Components = {
  img: ({ alt }) => (alt ? <span>{alt}</span> : null),
};

export function Markdown({ content, className, isInternal = false }: MarkdownProps) {
  return (
    <div className={cn("prose prose-zinc dark:prose-invert max-w-none prose-p:leading-relaxed prose-headings:font-black", className)}>
      {splitReport(content).map(({ kind, text }, index) => {
        if (kind === "text" || (kind === "unknown" && isInternal)) {
          return (
            <ReactMarkdown key={index} remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins} components={components}>
              {text}
            </ReactMarkdown>
          );
        }
        if (kind === "unknown" || (kind === "strategy" && !isInternal)) return null;

        const { title, icon: Icon } = CALLOUTS[kind];
        return (
          <div key={index} className={`insight-block insight-block-${kind}`}>
            <div className="insight-block-header">
              <Icon className="size-3.5" strokeWidth={3} aria-hidden />
              {title}
            </div>
            <div className="insight-block-content whitespace-pre-line">
              <BoldText text={text} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
