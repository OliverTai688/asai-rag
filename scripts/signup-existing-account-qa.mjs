#!/usr/bin/env node
// 確認註冊頁只會建立新帳號，已經有的帳號一個欄位都不會變；停用的帳號接受邀請也不會變。
// 用法：DATABASE_URL=<本機資料庫> node scripts/signup-existing-account-qa.mjs http://127.0.0.1:3000
// 只對本機的網站和資料庫執行；資料全部虛構，密碼每次隨機產生。
import { randomBytes, scryptSync } from "node:crypto";
import { Client } from "pg";

const baseUrl = process.env.SIGNUP_QA_BASE_URL ?? process.argv[2] ?? "http://127.0.0.1:3000";
const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const localHosts = ["localhost", "127.0.0.1", "[::1]"];

if (!dbUrl || ![baseUrl, dbUrl].every((url) => localHosts.includes(new URL(url).hostname))) {
  console.error("只能對本機的網站和資料庫執行，請設定 DATABASE_URL。");
  process.exit(1);
}

const runId = `${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
const checks = [];
const db = new Client({ connectionString: dbUrl });
await db.connect();

try {
  await existingAccountsStayTheSame();
  await sameEmailInAnyFormIsOneAccount();
  await onlyOneOfTwoPeopleWins();
  await emailTakenWhileSigningUp();
  await newEmailSignsUp();
  await pendingInviteStillWorks();
  await disabledAccountStaysDisabled();
} finally {
  await db.end();
}

for (const check of checks) {
  console.log(`${check.ok ? "PASS" : "FAIL"} ${check.label}${check.detail ? ` - ${check.detail}` : ""}`);
}

const failed = checks.filter((check) => !check.ok).length;
console.log(`${checks.length - failed} 項通過，${failed} 項沒過`);
if (failed > 0) process.exitCode = 1;

async function existingAccountsStayTheSame() {
  const cases = [
    ["設過密碼", { password: true, membership: "ACTIVE" }],
    ["沒設過密碼、有工作區", { membership: "ACTIVE" }],
    ["只用 Google 登入", { google: true, membership: "ACTIVE" }],
    ["只用 Google 登入、沒有工作區", { google: true }],
    ["沒有任何工作區", {}],
    ["設過密碼、沒有工作區", { password: true }],
    ["工作區成員被暫停", { membership: "SUSPENDED" }],
    ["受邀、還沒接受", { membership: "INVITED" }],
    ["有平台身分、沒有工作區", { platform: true }],
    ["有平台身分、有工作區", { platform: true, membership: "ACTIVE" }],
    ["已停用、沒有工作區", { status: "DISABLED" }],
    ["已停用、有工作區", { status: "DISABLED", membership: "ACTIVE" }],
    ["已停用、有平台身分", { status: "DISABLED", platform: true }],
    ["帳號狀態是受邀中", { status: "INVITED", membership: "INVITED" }],
  ];

  for (const [index, [label, options]] of cases.entries()) {
    const account = await createAccount(`case${index}`, options);
    await expectUntouched(label, account, account.email);
  }
}

async function sameEmailInAnyFormIsOneAccount() {
  const account = await createAccount("form");
  await expectUntouched("信箱改大寫", account, account.email.toUpperCase());
  await expectUntouched("信箱前後有空白", account, `  ${account.email}\t`);

  const mixed = await createAccount("mixed", { email: `Mixed.Case.${runId}@Example.Test` });
  await expectUntouched("資料庫裡的信箱有大寫", mixed, mixed.email.toLowerCase());
}

async function expectUntouched(label, account, typedEmail) {
  const before = await snapshot(account);
  const password = newPassword();
  const response = await signup({ name: "填表的人", email: typedEmail, password });

  push(response.status === 409, `${label}：註冊不成功`, `status=${response.status}`);
  push(
    !response.text.includes(account.name) && !response.text.includes(account.id),
    `${label}：回應沒有姓名和帳號編號`,
  );
  push(!response.setsCookie, `${label}：回應不會登入`);

  const after = await snapshot(account);
  const changed = Object.keys(before).filter((key) => before[key] !== after[key]);
  push(changed.length === 0, `${label}：帳號資料沒有變`, changed.join("、"));

  const login = await passwordLogin(account.email, password);
  push(!login.signedIn, `${label}：填表的密碼登不進去`);
}

async function onlyOneOfTwoPeopleWins() {
  const problems = [];

  for (let round = 0; round < 10; round += 1) {
    const email = `race.${round}.${runId}@example.test`;
    const people = ["甲", "乙"].map((name) => ({ name: `同時註冊${name}${round}`, email, password: newPassword() }));
    const responses = await Promise.all(people.map(signup));
    const winner = responses.findIndex((response) => response.status === 201);
    const loser = 1 - winner;
    const statuses = responses.map((response) => response.status).sort().join("/");

    if (statuses !== "201/409") {
      problems.push(`第 ${round + 1} 次 ${statuses}`);
      continue;
    }

    const rows = await countRowsFor(email);
    if (rows !== "users=1 members=1 orgs=1 units=1 audits=1") problems.push(`第 ${round + 1} 次 ${rows}`);
    if (responses[loser].text.includes(people[winner].name)) problems.push(`第 ${round + 1} 次回應有別人的姓名`);
    if (!(await passwordLogin(email, people[winner].password)).signedIn) problems.push(`第 ${round + 1} 次成功的人登不進去`);
    if ((await passwordLogin(email, people[loser].password)).signedIn) problems.push(`第 ${round + 1} 次沒成功的人登得進去`);
  }

  push(problems.length === 0, "兩個人同時註冊十次：每次只有一個成功、資料完整", problems.join("；"));
}

async function emailTakenWhileSigningUp() {
  const email = `taken.${runId}@example.test`;
  const other = new Client({ connectionString: dbUrl });
  await other.connect();

  try {
    await other.query("BEGIN");
    const account = await createAccount("taken", { email, client: other });
    const orgsBefore = await count("organizations");
    const pending = signup({ name: "填表的人", email, password: newPassword() });
    await waitForBlockedInsert();
    await other.query("COMMIT");
    const before = await snapshot(account);
    const response = await pending;

    push(response.status === 409, "註冊途中信箱剛好被用走：註冊不成功", `status=${response.status}`);
    push(!response.text.includes(account.id), "註冊途中信箱剛好被用走：回應沒有帳號編號");
    push((await snapshot(account)).帳號 === before.帳號, "註冊途中信箱剛好被用走：帳號資料沒有變");
    push((await count("organizations")) === orgsBefore, "註冊途中信箱剛好被用走：沒有留下空的工作區");
  } finally {
    await other.end();
  }
}

async function newEmailSignsUp() {
  const email = `new.${runId}@example.test`;
  const password = newPassword();
  const response = await signup({ name: "新來的顧問", email: ` ${email.toUpperCase()} `, password });
  push(response.status === 201, "新信箱：註冊成功", `status=${response.status}`);
  push((await countRowsFor(email)) === "users=1 members=1 orgs=1 units=1 audits=1", "新信箱：資料完整", await countRowsFor(email));

  const login = await passwordLogin(email, password);
  push(login.signedIn, "新信箱：用剛設的密碼登得進去");

  const dashboard = await fetch(`${baseUrl}/dashboard`, { headers: { cookie: login.cookie }, redirect: "manual" });
  push(dashboard.status === 200, "新信箱：打得開工作台", `status=${dashboard.status}`);
  const workspace = await fetch(`${baseUrl}/api/member/dashboard`, { headers: { cookie: login.cookie } });
  push(workspace.status === 200, "新信箱：工作台讀得到自己的資料", `status=${workspace.status}`);
}

async function pendingInviteStillWorks() {
  const account = await createAccount("invitee", { membership: "INVITED" });
  await signup({ name: "填表的人", email: account.email, password: newPassword() });
  const response = await acceptInvite(account, account.name);
  push(response.status === 200, "受邀的人：之後照樣能接受邀請", `status=${response.status}`);
}

async function disabledAccountStaysDisabled() {
  const cases = [
    ["已停用、受邀還沒接受", {}],
    ["已停用、設過密碼、受邀還沒接受", { password: true }],
    ["已停用、用過 Google、受邀還沒接受", { google: true }],
    ["已停用、以前接受過邀請", { password: true, membership: "ACTIVE" }],
    ["已停用、通訊處也暫停他", { password: true, membership: "SUSPENDED" }],
  ];

  for (const [index, [label, options]] of cases.entries()) {
    const account = await createAccount(`disabled${index}`, { membership: "INVITED", ...options, status: "DISABLED" });
    const before = await snapshot(account);
    const response = await acceptInvite(account, "改過的名字");
    push(
      response.status === 409 && response.error === "INVITE_NOT_ACCEPTABLE",
      `${label}：接受不了邀請`,
      `status=${response.status} ${response.error ?? ""}`,
    );

    const after = await snapshot(account);
    const changed = Object.keys(before).filter((key) => before[key] !== after[key]);
    push(changed.length === 0, `${label}：帳號和邀請都沒有變`, changed.join("、"));
  }
}

async function acceptInvite(account, name) {
  const response = await fetch(`${baseUrl}/api/invite/${account.membershipId}/accept`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: account.email, name }),
  });
  return { status: response.status, error: (await response.json().catch(() => null))?.error };
}

async function createAccount(key, options = {}) {
  const client = options.client ?? db;
  const account = {
    id: `qa_signup_user_${key}_${runId}`,
    email: options.email ?? `${key}.${runId}@example.test`,
    name: `原本的人${key}`,
  };

  await client.query(
    `INSERT INTO users (id, email, name, password_hash, avatar_url, email_verified_at, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::"UserStatus", now(), now())`,
    [
      account.id,
      account.email,
      account.name,
      options.password ? hashPassword(newPassword()) : null,
      options.google ? "https://example.test/avatar.png" : null,
      options.google ? new Date() : null,
      options.status ?? "ACTIVE",
    ],
  );

  if (options.membership) {
    const organizationId = `qa_signup_org_${key}_${runId}`;
    account.membershipId = `qa_signup_member_${key}_${runId}`;
    await client.query(
      `INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES ($1, '虛構通訊處', $1, now(), now())`,
      [organizationId],
    );
    await client.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, status, invited_at, created_at, updated_at)
       VALUES ($1, $2, $3, 'AGENT'::"MemberRole", $4::"MembershipStatus", now(), now(), now())`,
      [account.membershipId, organizationId, account.id, options.membership],
    );
  }

  if (options.platform) {
    await client.query(
      `INSERT INTO platform_users (id, user_id, role, created_at, updated_at)
       VALUES ($1, $2, 'SUPPORT'::"PlatformRole", now(), now())`,
      [`qa_signup_platform_${key}_${runId}`, account.id],
    );
  }

  return account;
}

async function snapshot(account) {
  const read = async (table, column) =>
    JSON.stringify((await db.query(`SELECT * FROM ${table} WHERE ${column} = $1 ORDER BY id`, [account.id])).rows);

  return {
    帳號: await read("users", "id"),
    成員身分: await read("organization_members", "user_id"),
    平台身分: await read("platform_users", "user_id"),
    紀錄: await read("audit_logs", "target_user_id"),
    同信箱帳號數: (await db.query("SELECT count(*) FROM users WHERE lower(email) = lower($1)", [account.email])).rows[0].count,
  };
}

async function countRowsFor(email) {
  const { rows } = await db.query(
    `SELECT count(DISTINCT u.id) AS users, count(DISTINCT m.id) AS members, count(DISTINCT o.id) AS orgs,
            count(DISTINCT n.id) AS units, count(DISTINCT a.id) AS audits
     FROM users u
     LEFT JOIN organization_members m ON m.user_id = u.id
     LEFT JOIN organizations o ON o.id = m.organization_id
     LEFT JOIN organization_units n ON n.organization_id = o.id
     LEFT JOIN audit_logs a ON a.target_user_id = u.id
     WHERE u.email = $1`,
    [email],
  );
  return Object.entries(rows[0]).map(([key, value]) => `${key}=${value}`).join(" ");
}

async function count(table) {
  return Number((await db.query(`SELECT count(*) FROM ${table}`)).rows[0].count);
}

async function waitForBlockedInsert() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const { rows } = await db.query(
      `SELECT 1 FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE 'INSERT INTO%users%'`,
    );
    if (rows.length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  push(false, "註冊途中信箱剛好被用走：有真的撞在一起", "等不到註冊動作");
}

async function signup(body) {
  const response = await fetch(`${baseUrl}/api/signup`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, text: await response.text(), setsCookie: response.headers.getSetCookie().length > 0 };
}

async function passwordLogin(email, password) {
  const jar = new Map();
  const request = async (path, init = {}) => {
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers: { ...init.headers, cookie: cookieOf(jar) }, redirect: "manual" });
    for (const line of response.headers.getSetCookie()) {
      const pair = line.split(";")[0];
      jar.set(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1));
    }
    return response;
  };

  const { csrfToken } = await (await request("/api/auth/csrf")).json();
  await request("/api/auth/callback/password", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-auth-return-redirect": "1" },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${baseUrl}/dashboard` }),
  });
  const session = await (await request("/api/auth/session")).json();
  return { signedIn: Boolean(session?.user), cookie: cookieOf(jar) };
}

function cookieOf(jar) {
  return [...jar].map(([key, value]) => `${key}=${value}`).join("; ");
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
