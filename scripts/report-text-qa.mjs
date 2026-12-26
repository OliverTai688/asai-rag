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
const { toClientFile, toClientVersion, withoutInternalNotes } = src("domains/report/client-version.ts");
const { toReportDto } = src("lib/report/report-dto.ts");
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

// 5. 客戶看得到什麼：忘了用框的標題、訪談存成的報告、下載的檔
const titled = {
  "井字標題": `## 市場\n利率持平\n## 溝通策略（僅供內部參考）\n- ${secret}\n### 地雷\n- 不要提保費\n## 行動方案\n- 補齊保單`,
  "只有粗體": `**市場洞察**\n利率持平\n\n**溝通策略（僅供內部參考）**\n- ${secret}\n\n**性格**\n- 不要提保費\n\n**行動方案**\n- 補齊保單`,
  "清單裡的粗體": `- **市場洞察**：利率持平\n- **溝通策略（僅供內部參考）**：${secret}\n  - 不要提保費\n- **行動方案**：補齊保單`,
  "表格的一列": `| 面向 | 重點 |\n| --- | --- |\n| 市場 | 利率持平 |\n| 溝通策略（內部） | ${secret}，不要提保費 |\n| 行動 | 補齊保單 |`,
};
for (const [name, content] of Object.entries(titled)) {
  const sent = withoutInternalNotes(content);
  check(!sent.includes(secret) && !sent.includes("不要提保費"), `沒有用框，只寫標題，也不給：${name}`, sent);
  check(sent.includes("利率持平") && sent.includes("補齊保單"), `前後的內容還在：${name}`, sent);
}
for (const text of ["## 內部報酬率比較\n- 甲 2.1%", "請和家人溝通後再決定", "**保障缺口**：壽險不足"]) {
  check(withoutInternalNotes(text) === text, `一般的內容不動：${text.split("\n")[0]}`, withoutInternalNotes(text));
}

const note = (type, title, content, more) => ({ id: "", type, title, content, ...more });
const prep = [
  note("SUMMARY", "客戶輪廓摘要", "關係背景：朋友介紹\n\n工作收入：年收入約一百八十萬\n\n現有保障：公司團保\n\n決策情境：太太說了算"),
  note("SITUATION", "已確認事實與待確認", "**待確認**\n- 存款多少"),
  note("PROBLEM", "可能議題與成熟度", "- 醫療保障\n\n- 醫療（L2）：還沒感覺到痛"),
  note("RECOMMENDATION", "對話準備卡", `開場：${secret}\n\n期望下一步：約下週再聊`),
  note("PERFORMANCE", "內部備註", "人格推論：怕衝突"),
];
const written = [
  note("SUMMARY", "本次了解重點", "- 朋友介紹\n- 現有保障：公司團保"),
  note("PROBLEM", "值得一起檢視的方向", "- 醫療保障"),
  note("RECOMMENDATION", "建議的下一步", "約下週再聊"),
];
const record = (internalSections, clientSections) =>
  toReportDto({ id: "r", clientId: "c", client: { name: "虛構甲" }, internalSections, clientSections, shares: [], version: 1, createdAt: new Date(0), updatedAt: new Date(0) });
const text = (sections) => sections.map(({ title, content }) => `${title}\n${content}`).join("\n\n");
const before = record(prep, written);
const after = record(prep, prep);
check(text(before.clientSections) === text(written), "訪談存的報告：客戶版就是另外寫的那三段", text(before.clientSections));
check(text(after.clientSections) === text(written), "以前改過、被準備筆記蓋掉的：讀出來還是那三段", text(after.clientSections));
check(before.separateClientVersion && after.separateClientVersion, "這種報告的客戶版是另外寫的");
check(before.sections.map(({ id }) => id).join() === "note-1,note-2,note-3,note-4,note-5" && new Set([...before.sections, ...before.clientSections].map(({ id }) => id)).size === 8, "沒有存編號的章節，兩份各有自己的編號，不會改錯段");
const wrapped = prep.map((section) =>
  section.title === "可能議題與成熟度"
    ? { ...section, content: `- 醫療保障\n  和住院日額\n- 退休金\n\n- 醫療（L2）：還沒感覺到痛\n- ${secret}\n- 退休（L1）：覺得還早` }
    : section,
);
const issues = record(wrapped, wrapped).clientSections.find(({ title }) => title === "值得一起檢視的方向")?.content;
check(issues === "- 醫療保障\n  和住院日額\n- 退休金", "成熟度的原因有換行也不給客戶，議題分兩行不會少字", issues);
const edited = prep.map((section) => (section.title === "對話準備卡" ? { ...section, content: `期望下一步：${secret}`, isEdited: true } : section));
check(!text(record(edited, edited).clientSections).includes(secret), "顧問改過的筆記不拿來給客戶");
check(toClientVersion([note("summary", "內部摘要", secret), note("summary", "長照缺口重點", "缺口約三成")]).map(({ title }) => title).join() === "長照缺口重點", "標題就寫明是內部的，整段不給");
const derived = [{ ...note("summary", "AI 生成報告", `前言\n:::strategy\n${secret}\n:::`), id: "1" }];
check(!record(derived, derived).separateClientVersion, "從內部版濾出來的客戶版，不當成另外寫的");

const file = toClientFile("虛構甲 綜合報告", [{ ...derived[0], content: `前言\n\n:::market\n利率上升\n第二句\n:::\n\n:::strategy\n${secret}\n:::\n\n後面` }]);
check(!file.includes(secret) && !file.includes(":::") && file.includes("> **市場洞察**\n>\n> 利率上升\n> 第二句") && file.includes("後面"), "下載給客戶的檔：沒有錦囊，也沒有記號", file);

// 6. 助理只打開站內的頁面
for (const page of ["/dashboard", "/crm", "/spin", "/theater", "/pre-visit", "/reports", "/team", "/issues", "/settings", "/crm/cmabc123", "/reports/cm_1-2", " /crm "]) {
  check(pageToOpen(page) === page.trim(), `打得開 ${JSON.stringify(page)}`);
}
for (const page of ["https://example.com", "//example.com", "/\\example.com", "/crm/../../x", "/crm//example.com", "javascript:alert(1)", "/crm\n//example.com", "/logout", "/api/auth/signout", "/crm?x=https://example.com", "", "crm", "/crm/%2e%2e", "\t//example.com"]) {
  check(pageToOpen(page) === null, `不打開 ${JSON.stringify(page)}`);
}

// 7. 以後不要再寫回去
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
