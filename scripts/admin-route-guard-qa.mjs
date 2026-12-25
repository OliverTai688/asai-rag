#!/usr/bin/env node
// 確認 /admin 只有平台管理的人看得到。
// 只跑程式碼檢查：node scripts/admin-route-guard-qa.mjs
// 連同跑起來的網站一起檢查（未登入）：node scripts/admin-route-guard-qa.mjs http://localhost:3000
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createContext, Script } from "node:vm";
import ts from "typescript";

const baseUrl = process.env.ADMIN_QA_BASE_URL ?? process.argv[2];
const adminPagePath = "src/app/(admin)/admin/page.tsx";
const checks = [];

function push(ok, label, detail = "") {
  checks.push({ ok, label, detail });
}

function loadTsModule(modulePath, resolveModule) {
  const compiled = ts.transpileModule(readFileSync(resolve(modulePath), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: modulePath,
  });
  const commonJsModule = { exports: {} };

  new Script(compiled.outputText, { filename: modulePath }).runInContext(
    createContext({
      exports: commonJsModule.exports,
      module: commonJsModule,
      process: { env: {} },
      require: resolveModule,
    }),
  );

  return commonJsModule.exports;
}

// 用真的頁面和真的守門程式跑一次，只有「現在是誰」和「資料庫」是假的。
async function openAdminPage({ appSession = null, platformSession = null, sessionError = null }) {
  const reads = [];
  const navigation = {
    notFound: () => {
      throw new Error("QA_NOT_FOUND");
    },
    redirect: (href) => {
      throw new Error(`QA_REDIRECT ${href}`);
    },
  };
  const anyComponent = new Proxy({}, { get: (_, name) => (name === "__esModule" ? true : () => null) });
  const readRolesSource = readFileSync(resolve("src/lib/platform/platform-read-repository.ts"), "utf8");
  const readRoles = readRolesSource.match(/PLATFORM_READ_ROLES = new Set<PlatformRole>\((\[[^\]]*\])\)/)?.[1] ?? "[]";
  const stubs = {
    "server-only": {},
    "next/navigation": navigation,
    "@/lib/auth/session": {
      getAppSession: async () => appSession,
      getClientSession: async () => null,
      getPlatformSession: async () => {
        if (sessionError) throw sessionError;
        return platformSession;
      },
    },
    "@/lib/navigation/workspace-sidebar": {
      canManageWorkspaceOrgSettings: () => true,
      canReadWorkspaceOrgAggregate: () => true,
    },
    "@/lib/platform/platform-read-repository": {
      canReadPlatformSummary: (session) => JSON.parse(readRoles).includes(session.role),
    },
    "@/lib/admin/admin-repository": {
      getAdminMetrics: async () => {
        reads.push("metrics");
        return { totalRevenue: 0, activeSubscriptions: 0, activeTrials: 0, conversionRate: 0 };
      },
      getRecentOrders: async () => {
        reads.push("orders");
        return [];
      },
    },
  };
  const realModules = {
    "@/lib/auth/route-guards": "src/lib/auth/route-guards.ts",
    "@/lib/auth/current-workspace": "src/lib/auth/current-workspace.ts",
  };
  const loaded = {};
  const resolveModule = (id) => {
    const key = id === "./session" ? "@/lib/auth/session" : id;
    if (stubs[key]) return stubs[key];
    if (realModules[key]) return (loaded[key] ??= loadTsModule(realModules[key], resolveModule));
    return anyComponent;
  };

  const page = loadTsModule(adminPagePath, resolveModule);

  try {
    await page.default();
    return { outcome: "rendered", reads, dynamic: page.dynamic };
  } catch (error) {
    return { outcome: error.message, reads, dynamic: page.dynamic };
  }
}

const orgOwner = { sessionType: "app", membership: { role: "OWNER" } };

for (const [label, input] of [
  ["signed-out visitor", {}],
  ["organization owner without platform role", { appSession: orgOwner }],
  ["platform account with an unknown role", { appSession: orgOwner, platformSession: { role: "UNKNOWN" } }],
]) {
  const { outcome, reads } = await openAdminPage(input);
  push(outcome === "QA_NOT_FOUND", `/admin returns 404 for ${label}`, outcome);
  push(reads.length === 0, `/admin reads no order data for ${label}`, reads.join(", "));
}

for (const role of ["SUPER_ADMIN", "SUPPORT", "FINANCE"]) {
  const { outcome, reads } = await openAdminPage({ appSession: orgOwner, platformSession: { role } });
  push(outcome === "rendered" && reads.length === 2, `/admin renders for platform ${role}`, outcome);
}

const failedLookup = await openAdminPage({ sessionError: new Error("QA_DATABASE_DOWN") });
push(
  failedLookup.outcome === "QA_DATABASE_DOWN" && failedLookup.reads.length === 0,
  "/admin stays closed when the session lookup fails",
  failedLookup.outcome,
);
push(failedLookup.dynamic === "force-dynamic", "/admin is never prerendered at build time", String(failedLookup.dynamic));

const sources = readdirSync("src", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name))
  .filter((path) => !path.startsWith(join("src", "generated")));
const linksToAdmin = sources.filter((path) => /["'`]\/admin(?=["'`/?#])/.test(readFileSync(path, "utf8")));
const repositoryUsers = sources.filter((path) => readFileSync(path, "utf8").includes("admin/admin-repository"));

push(linksToAdmin.length === 0, "no page links to /admin", linksToAdmin.join(", "));
push(
  repositoryUsers.length === 1 && repositoryUsers[0] === adminPagePath,
  "order data is only read by the guarded page",
  repositoryUsers.join(", "),
);

if (baseUrl) {
  // 背景請求會先轉到帶 _rsc 的同一個網址，所以跟著轉址走到底，看最後的狀態碼和內容。
  // 它的「找不到」狀態碼本來就是 200，所以也要看內容。
  for (const [label, headers, expectedStatus] of [
    ["page", {}, 404],
    ["background navigation", { RSC: "1" }, 200],
    ["background prefetch", { RSC: "1", "Next-Router-Prefetch": "1" }, 200],
  ]) {
    const response = await fetch(`${baseUrl}/admin`, { headers });
    const text = await response.text();
    const { pathname } = new URL(response.url);
    push(
      response.status === expectedStatus && pathname === "/admin",
      `signed-out ${label} request gets ${expectedStatus}`,
      `status=${response.status} path=${pathname}`,
    );
    push(text.length > 0, `signed-out ${label} response is not empty`);
    push(!/近期訂閱訂單|總營收/.test(text), `signed-out ${label} response has no order content`);
  }

  const pricing = await fetch(`${baseUrl}/pricing`);
  const html = await pricing.text();
  push(pricing.status === 200 && !/href="\/admin/.test(html), "/pricing has no link to /admin", `status=${pricing.status}`);
}

for (const check of checks) {
  console.log(`${check.ok ? "PASS" : "FAIL"} ${check.label}${check.detail ? ` - ${check.detail}` : ""}`);
}

if (checks.some((check) => !check.ok)) {
  process.exitCode = 1;
}
