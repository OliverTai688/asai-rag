#!/usr/bin/env node
// 確認每一種人用三種方式登入後會到哪裡。表在 PEOPLE。
// 開站：NODE_OPTIONS="--import ./scripts/sign-in-qa-stub.mjs" MAIL_LOG=<檔案> DATABASE_URL=<本機資料庫> AUTH_SECRET=<隨機> \
//      RESEND_API_KEY=local EMAIL_FROM=noreply@example.test GOOGLE_CLIENT_ID=local GOOGLE_CLIENT_SECRET=local \
//      AUTH_URL=http://localhost:<埠> pnpm exec next start -p <埠>
// 執行：DATABASE_URL=<同一個> MAIL_LOG=<同一個> node scripts/sign-in-landing-qa.mjs http://localhost:<埠>
// 只對本機的網站和資料庫執行；資料全部虛構，密碼每次隨機產生。
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";

const baseUrl = process.argv[2] ?? "http://localhost:3000";
const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const mailLog = process.env.MAIL_LOG;
const localHosts = ["localhost", "127.0.0.1", "[::1]"];

if (!dbUrl || !mailLog || ![baseUrl, dbUrl].every((url) => localHosts.includes(new URL(url).hostname))) {
  console.error("只能對本機的網站和資料庫執行，請設定 DATABASE_URL 和 MAIL_LOG。");
  process.exit(1);
}

const OWN = "自己的工作台";
const ORIGINAL = "原本的通訊處";
const INVITE = "邀請頁";
const SUSPENDED = "暫停說明";
const REFUSED = "沒有登入";

// invitedDaysAgo 是幾天前邀請的，沒寫就是昨天；org 是通訊處狀態。lands 是三種登入方式都會到的地方。
const PEOPLE = [
  { who: "受邀、未過期", members: [{ status: "INVITED", invitedDaysAgo: 13 }], lands: INVITE },
  { who: "受邀、已過期", members: [{ status: "INVITED", invitedDaysAgo: 15 }], lands: OWN },
  { who: "受邀、沒有邀請日期", members: [{ status: "INVITED", invitedDaysAgo: null }], lands: OWN },
  { who: "受邀、通訊處已封存", members: [{ status: "INVITED", org: "ARCHIVED" }], lands: OWN },
  { who: "受邀、通訊處暫停使用", members: [{ status: "INVITED", org: "PAUSED" }], lands: OWN },
  { who: "兩份邀請、一份過期一份沒過期", members: [{ status: "INVITED", invitedDaysAgo: 20 }, { status: "INVITED" }], lands: INVITE },
  { who: "兩份邀請都過期", members: [{ status: "INVITED", invitedDaysAgo: 20 }, { status: "INVITED", invitedDaysAgo: 30 }], lands: OWN },
  { who: "有帳號、沒有任何通訊處", members: [], lands: OWN },
  { who: "正常使用中", members: [{ status: "ACTIVE" }], lands: ORIGINAL },
  { who: "正常使用中、另有過期的邀請", members: [{ status: "INVITED", invitedDaysAgo: 20 }, { status: "ACTIVE" }], lands: ORIGINAL },
  { who: "被暫停一處", members: [{ status: "SUSPENDED" }], lands: SUSPENDED },
  { who: "被暫停一處、另有過期的邀請", members: [{ status: "INVITED", invitedDaysAgo: 20 }, { status: "SUSPENDED" }], lands: SUSPENDED },
  { who: "被暫停一處、另一處正常", members: [{ status: "SUSPENDED" }, { status: "ACTIVE" }], lands: ORIGINAL },
  { who: "停用、沒有通訊處", disabled: true, members: [], lands: REFUSED },
  { who: "停用、受邀未過期", disabled: true, members: [{ status: "INVITED" }], lands: REFUSED },
  { who: "停用、受邀已過期", disabled: true, members: [{ status: "INVITED", invitedDaysAgo: 20 }], lands: REFUSED },
  { who: "停用、以前接受過邀請", disabled: true, members: [{ status: "ACTIVE" }], lands: REFUSED },
];

const METHODS = { 密碼: signInWithPassword, 驗證碼: signInWithCode, Google: signInWithGoogle };

const runId = `${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
const checks = [];
let created = 0;
const db = new Client({ connectionString: dbUrl });
await db.connect();

try {
  for (const person of PEOPLE) {
    const seen = {};
    for (const [method, signIn] of Object.entries(METHODS)) seen[method] = await landingOf(person, method, signIn);
    console.log(`| ${person.who} | ${Object.values(seen).join(" | ")} |`);
  }

  await firstVisit();
  await inviteExpiresWhileSignedIn();
  await signInTwiceAtOnce();
} finally {
  await db.end();
}

for (const check of checks) {
  console.log(`${check.ok ? "PASS" : "FAIL"} ${check.label}${check.detail ? ` - ${check.detail}` : ""}`);
}

const failed = checks.filter((check) => !check.ok).length;
console.log(`${checks.length - failed} 項通過，${failed} 項沒過`);
if (failed > 0) process.exitCode = 1;

async function landingOf(person, method, signIn) {
  const label = `${person.who}、用${method}`;
  const account = await createAccount(person);
  const before = await readMembers(account);
  const browser = newBrowser();
  await signIn(browser, account);

  const landing = await describeLanding(browser, account);
  push(landing.name === person.lands, `${label}：${person.lands}`, landing.name === person.lands ? "" : landing.detail);
  const shouldRead = [OWN, ORIGINAL].includes(person.lands);
  push(landing.canReadData === shouldRead, `${label}：${shouldRead ? "讀得到" : "讀不到"}工作台資料`);

  const after = await readMembers(account);
  const added = after.filter((row) => !before.some((old) => old.id === row.id));
  const shouldAdd = person.lands === OWN ? 1 : 0;
  push(added.length === shouldAdd, `${label}：多 ${shouldAdd} 個工作區`, added.length === shouldAdd ? "" : `多了 ${added.length} 個`);
  push(
    before.every((old) => JSON.stringify(after.find((row) => row.id === old.id)) === JSON.stringify(old)),
    `${label}：原本的通訊處和邀請都沒有變`,
  );

  // 再登入一次還是到同一個地方，不會又多一個工作區。
  await signIn(newBrowser(), account);
  push((await readMembers(account)).length === after.length, `${label}：再登入一次沒有多開`);

  if (landing.name === INVITE) {
    const accepted = await browser.fetch(`/api/invite/${landing.inviteId}/accept`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: account.email, name: "虛構的人" }),
    });
    push(accepted.status === 200, `${label}：帶到的邀請可以接受`, `status=${accepted.status}`);
    push((await describeLanding(browser, account)).name === ORIGINAL, `${label}：接受後進得了那個通訊處`);
  }

  return landing.name;
}

async function firstVisit() {
  const google = { email: `first.google.${runId}@example.test`, memberIds: [] };
  const browser = newBrowser();
  await signInWithGoogle(browser, google);
  const byGoogle = await describeLanding(browser, google);
  push(byGoogle.name === OWN, `第一次來、用 Google：${OWN}`, byGoogle.detail);

  const signup = { email: `first.signup.${runId}@example.test`, password: newPassword(), memberIds: [] };
  await newBrowser().fetch("/api/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "虛構的人", email: signup.email, password: signup.password }),
  });
  const bySignup = {};
  for (const [method, signIn] of [["密碼", signInWithPassword], ["驗證碼", signInWithCode]]) {
    const next = newBrowser();
    await signIn(next, signup);
    const landing = await describeLanding(next, signup);
    bySignup[method] = landing.name;
    push(landing.name === OWN, `第一次來、註冊後用${method}：${OWN}`, landing.detail);
  }
  push((await readMembers(signup)).length === 1, "第一次來、註冊後登入兩次：只有一個工作區");
  console.log(`| 第一次來 | ${bySignup.密碼}（先註冊） | ${bySignup.驗證碼}（先註冊） | ${byGoogle.name} |`);
}

async function inviteExpiresWhileSignedIn() {
  const label = "登入後邀請才過期";
  const account = await createAccount({ members: [{ status: "INVITED" }] });
  const browser = newBrowser();
  await signInWithGoogle(browser, account);
  await db.query("UPDATE organization_members SET invited_at = now() - interval '15 days' WHERE id = $1", [account.memberIds[0]]);

  const landing = await describeLanding(browser, account);
  push(landing.title === "還沒有通訊處", `${label}：登入頁說明怎麼做`, landing.detail);
  await signInWithGoogle(browser, account);
  push((await describeLanding(browser, account)).name === OWN, `${label}：重新登入就有${OWN}`);
}

async function signInTwiceAtOnce() {
  const extra = [];
  for (let round = 0; round < 10; round += 1) {
    const account = await createAccount({ members: [{ status: "INVITED", invitedDaysAgo: 20 }] });
    await Promise.all([1, 2].map(() => signInWithGoogle(newBrowser(), account)));
    extra.push((await readMembers(account)).length - 1);
  }
  push(extra.every((count) => count === 1), "同時登入兩次、試十次：每次只多一個工作區", extra.join("/"));
}

async function describeLanding(browser, account) {
  let path = "/dashboard";
  let response = await browser.fetch(path);
  for (let hop = 0; hop < 5 && response.headers.get("location"); hop += 1) {
    path = new URL(response.headers.get("location"), baseUrl).pathname;
    response = await browser.fetch(path);
  }

  const title = (await response.text()).match(/<h1[^>]*>([^<]*)/)?.[1] ?? "";
  const canReadData = (await browser.fetch("/api/member/dashboard")).status === 200;
  const inviteId = path.startsWith("/invite/") ? path.slice("/invite/".length) : null;
  const signedIn = Boolean((await (await browser.fetch("/api/auth/session")).json())?.user);
  const detail = `${path} ${response.status} ${title}`;
  const place = { detail, title, canReadData, inviteId };

  if (!signedIn) return { ...place, name: REFUSED };
  if (inviteId) return { ...place, name: account.memberIds.includes(inviteId) ? INVITE : "別人的邀請" };
  if (path === "/dashboard" && response.status === 200) {
    const active = (await readMembers(account)).filter((row) => row.status === "ACTIVE");
    return { ...place, name: active.some((row) => account.memberIds.includes(row.id)) ? ORIGINAL : OWN };
  }

  return { ...place, name: title === "使用權限暫停中" ? SUSPENDED : `停在登入頁（${title}）` };
}

async function signInWithPassword(browser, account) {
  await browser.postAuth("callback/password", { email: account.email, password: account.password });
}

async function signInWithCode(browser, account) {
  await browser.fetch("/api/auth/email-code/request", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: account.email }),
  });
  const mail = readFileSync(mailLog, "utf8").split("\n").filter((line) => line.includes(account.email)).at(-1);
  // 停用的人收不到信，隨便填一組。
  const code = mail ? JSON.parse(mail).text.match(/\d{6}/)[0] : "123456";
  await browser.postAuth("callback/email-code", { email: account.email, code });
}

async function signInWithGoogle(browser, account) {
  const google = new URL(await browser.postAuth("signin/google", {}));
  if (google.hostname !== "accounts.google.com") throw new Error("這個站沒有開 Google 登入，請照檔案開頭的方式開站。");

  const back = new URL(google.searchParams.get("redirect_uri"));
  back.searchParams.set("code", Buffer.from(account.email).toString("base64url"));
  if (google.searchParams.has("state")) back.searchParams.set("state", google.searchParams.get("state"));
  await browser.fetch(back.pathname + back.search);
}

function newBrowser() {
  const jar = new Map();
  const browser = {
    async fetch(path, init = {}) {
      const cookie = [...jar].map(([key, value]) => `${key}=${value}`).join("; ");
      const response = await fetch(`${baseUrl}${path}`, { ...init, headers: { ...init.headers, cookie }, redirect: "manual" });
      for (const line of response.headers.getSetCookie()) {
        const pair = line.split(";")[0];
        const key = pair.slice(0, pair.indexOf("="));
        if (/max-age=0|expires=thu, 01 jan 1970/i.test(line)) jar.delete(key);
        else jar.set(key, pair.slice(pair.indexOf("=") + 1));
      }
      return response;
    },
    async postAuth(path, fields) {
      const { csrfToken } = await (await browser.fetch("/api/auth/csrf")).json();
      const response = await browser.fetch(`/api/auth/${path}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "x-auth-return-redirect": "1" },
        body: new URLSearchParams({ ...fields, csrfToken, callbackUrl: `${baseUrl}/dashboard` }),
      });
      return (await response.json()).url;
    },
  };
  return browser;
}

async function createAccount({ disabled = false, members }) {
  created += 1;
  const key = `${created}_${runId}`;
  const account = {
    id: `qa_landing_user_${key}`,
    email: `landing.${key}@example.test`,
    password: newPassword(),
    memberIds: [],
  };
  await db.query(
    `INSERT INTO users (id, email, name, password_hash, status, created_at, updated_at)
     VALUES ($1, $2, '虛構的人', $3, $4::"UserStatus", now(), now())`,
    [account.id, account.email, hashPassword(account.password), disabled ? "DISABLED" : "ACTIVE"],
  );

  for (const [index, { status, org = "ACTIVE", invitedDaysAgo = 1 }] of members.entries()) {
    const organizationId = `qa_landing_org_${key}_${index}`;
    const memberId = `qa_landing_member_${key}_${index}`;
    await db.query(
      `INSERT INTO organizations (id, name, slug, status, created_at, updated_at)
       VALUES ($1, '虛構通訊處', $1, $2::"OrganizationStatus", now(), now())`,
      [organizationId, org],
    );
    await db.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, status, invited_at, created_at, updated_at)
       VALUES ($1, $2, $3, 'AGENT'::"MemberRole", $4::"MembershipStatus", $5, now() + $6 * interval '1 second', now())`,
      [memberId, organizationId, account.id, status, invitedDaysAgo === null ? null : daysAgo(invitedDaysAgo), index],
    );
    account.memberIds.push(memberId);
  }

  return account;
}

async function readMembers(account) {
  const { rows } = await db.query(
    `SELECT m.* FROM organization_members m JOIN users u ON u.id = m.user_id WHERE u.email = $1 ORDER BY m.id`,
    [account.email],
  );
  return rows;
}

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function newPassword() {
  return randomBytes(12).toString("hex");
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

function push(ok, label, detail = "") {
  checks.push({ ok, label, detail });
}
