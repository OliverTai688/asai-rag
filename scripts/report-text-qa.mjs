// 檢查 AI 寫的字怎麼上畫面：不當成網頁程式碼、內部的錦囊不送給客戶、助理只打開站內的頁面。
// 不連網、不連資料庫。跑法：pnpm report:text-qa
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const loaded = new Map();
function resolve(base) {
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((end) => base + end).find((file) => fs.existsSync(file) && fs.statSync(file).isFile());
}
function load(file) {
  if (loaded.has(file)) return loaded.get(file).exports;
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const mod = { exports: {} };
  loaded.set(file, mod);
  const from = (name) => {
    if (name.startsWith("@/")) return load(resolve(path.join(root, "src", name.slice(2))));
    if (name.startsWith(".")) return load(resolve(path.resolve(path.dirname(file), name)));
    return require(name);
  };
  new Function("module", "exports", "require", outputText)(mod, mod.exports, from);
  return mod.exports;
}
const src = (name) => load(path.join(root, "src", name));
const { Markdown } = src("components/ui/markdown.tsx");
const { BoldText } = src("components/ui/bold-text.tsx");
const { toClientVersion, withoutInternalNotes } = src("domains/report/callouts.ts");
const { pageToOpen } = src("domains/assistant/page-links.ts");
const { buildReportSection } = src("domains/report/blueprints.ts");

const draw = (content, isInternal = false) => renderToStaticMarkup(React.createElement(Markdown, { content, isInternal }));
const say = (text) => renderToStaticMarkup(React.createElement(BoldText, { text }));

let failed = 0;
function check(ok, name, detail = "") {
  if (!ok) failed += 1;
  console.log(`${ok ? "過" : "沒過"}  ${name}${ok || !detail ? "" : `\n      ${detail}`}`);
}

// 1. 平常的報告照樣畫
const normal = draw("### 標題\n\n一段 **粗體**\n\n| 項目 | 內容 |\n| --- | --- |\n| 甲 | 第一行<br>第二行 |\n\n1. 一\n2. 二\n\n[說明](https://example.com)");
check(/<h3>標題<\/h3>/.test(normal) && /<strong>粗體<\/strong>/.test(normal) && /<table>/.test(normal) && /<ol>/.test(normal), "標題、粗體、表格、清單照樣畫");
check(/第一行<br\/>第二行/.test(normal), "表格裡的 <br> 會換行", normal);
check(/href="https:\/\/example\.com"/.test(normal), "一般的連結照樣可以點");

// 2. 三種提示框畫成框，不會印出程式碼
for (const [tag, title] of [["market", "市場洞察"], ["legal", "法規警示"], ["strategy", "溝通錦囊 (內部)"]]) {
  const html = draw(`前言\n\n:::${tag}\n第一句 **重點**。\n第二句。\n:::\n\n後面`, true);
  check(html.includes(`class="insight-block insight-block-${tag}"`) && html.includes(title) && !html.includes("&lt;") && !html.includes("<code>") && html.includes("<p>後面</p>"), `${title}：畫成框`, html);
}

// 3. 網頁程式碼不會變成畫面上的東西
const bad = [
  '<img src=x onerror="alert(1)">', "<script>alert(1)</script>", '<iframe src="https://example.com"></iframe>', '<svg onload="alert(1)"></svg>',
  '<form action="https://example.com"><input name="p"></form>', '<a href="javascript:alert(1)">點我</a>', "<style>body{display:none}</style>",
  '<div style="position:fixed;inset:0">蓋住</div>', "[點我](javascript:alert(1))", "![圖](https://example.com/a.png?x=1)", "<img\nsrc=x\nonerror=alert(1)>",
];
const alive = /<(img|script|iframe|form|input|style|svg|object|embed|link|meta|base|video|audio|button)[\s>/]|\son\w+=|(href|src|action)="\s*javascript:|\sstyle=/i;
for (const text of bad) {
  const outputs = [draw(text), draw(`前言 ${text} 後面`), draw(`| 甲 |\n| --- |\n| ${text.replace(/\n/g, " ")} |`), draw(`:::market\n${text}\n:::`).replace(/<svg[^>]*class="lucide[\s\S]*?<\/svg>/g, "")];
  const visible = outputs.map((html) => html.replace(/&lt;[\s\S]*?(&gt;|$)/g, ""));
  check(!visible.some((html) => alive.test(html)), `報告裡的 ${JSON.stringify(text).slice(0, 44)} 只是字`, visible.find((html) => alive.test(html)));
  const spoken = say(`**開頭** ${text}`).replace(/&lt;[\s\S]*?(&gt;|$)/g, "");
  check(!/<(?!\/?b>)/.test(spoken), `助理說的 ${JSON.stringify(text).slice(0, 44)} 只是字`, spoken);
}
check(say("一般 **粗體** 文字\n下一行") === "一般 <b>粗體</b> 文字\n下一行", "助理的粗體和換行照舊");

// 4. 內部的錦囊不會送給客戶，AI 寫錯格式也一樣
const secret = "這位客戶耳根軟，先談孩子";
const forms = {
  "照格式寫": `前言\n\n:::strategy\n${secret}\n:::\n\n後面`,
  "沒有收尾": `前言\n\n:::strategy\n${secret}`,
  "沒有收尾，後面還有別的框": `前言\n:::strategy\n${secret}\n:::market\n利率\n:::\n後面`,
  "大寫、多空格": `前言\n::: Strategy \n${secret}\n:::\n後面`,
  "多一個冒號": `前言\n::::strategy\n${secret}\n::::\n後面`,
  "全形冒號": `前言\n：：：strategy\n${secret}\n：：：\n後面`,
  "寫成中文名稱": `前言\n:::溝通策略\n${secret}\n:::\n後面`,
  "接在同一行": `前言 :::strategy ${secret} ::: 後面`,
  "照抄提示的寫法": `前言\n3. **溝通策略 (:::strategy)**：${secret}`,
};
for (const [name, content] of Object.entries(forms)) {
  const [sent] = toClientVersion([{ id: "1", type: "summary", title: "摘要", content }]);
  check(!sent.content.includes(secret) && sent.content.includes("前言"), `伺服器給客戶的：${name}`, sent.content);
  check(!draw(content).includes(secret), `客戶畫面：${name}`);
  check(draw(content, true).includes(secret), `顧問自己的畫面看得到：${name}`, draw(content, true));
}
const kept = withoutInternalNotes(`前言\n\n:::market\n利率上升\n:::\n\n:::strategy\n${secret}\n:::\n\n後面`);
check(kept.includes(":::market\n利率上升\n:::") && kept.includes("前言") && kept.includes("後面"), "市場洞察和正文留著", kept);
const plain = "沒有提示框的內文\n\n- 一\n- 二\n";
check(withoutInternalNotes(plain) === plain, "沒有提示框的內文一個字都不動");
check(toClientVersion([{ id: "1", type: "performance", title: "演練回饋", content: "x" }]).length === 0, "整章內部的照舊不給");
check(typeof buildReportSection === "function", "報告範本載得進來");

// 5. 助理只打開站內的頁面
for (const page of ["/dashboard", "/crm", "/spin", "/theater", "/pre-visit", "/reports", "/team", "/issues", "/settings", "/crm/cmabc123", "/reports/cm_1-2", " /crm "]) {
  check(pageToOpen(page) === page.trim(), `打得開 ${JSON.stringify(page)}`);
}
for (const page of ["https://example.com", "//example.com", "/\\example.com", "/crm/../../x", "/crm//example.com", "javascript:alert(1)", "/crm\n//example.com", "/logout", "/api/auth/signout", "/crm?x=https://example.com", "", "crm", "/crm/%2e%2e", "\t//example.com"]) {
  check(pageToOpen(page) === null, `不打開 ${JSON.stringify(page)}`);
}

// 6. 以後不要再寫回去
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "generated") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
})(path.join(root, "src"));
const raw = files.filter((file) => /dangerouslySetInnerHTML|rehype-raw/.test(fs.readFileSync(file, "utf8"))).map((file) => path.relative(root, file));
check(raw.length === 0, "沒有任何畫面把文字當成網頁程式碼", raw.join("、"));

console.log(failed ? `\n${failed} 項沒過` : "\n全部都過");
process.exit(failed ? 1 : 0);
