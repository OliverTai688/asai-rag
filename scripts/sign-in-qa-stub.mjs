// 只給 sign-in-landing-qa.mjs 用：開站時先載入，寄信寫到 MAIL_LOG，Google 由本機回答（code 就是信箱的 base64url）。
// 其他對外連線一律擋掉；資料庫不在本機就不開站。
import { appendFileSync } from "node:fs";

if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL ?? "postgresql://none").hostname)) {
  throw new Error("sign-in-qa-stub 只能搭配本機的資料庫。");
}

const realFetch = globalThis.fetch;
const base64url = (value) => Buffer.from(value).toString("base64url");

globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);

  if (["localhost", "127.0.0.1"].includes(new URL(url).hostname)) return realFetch(input, init);

  if (url === "https://api.resend.com/emails") {
    appendFileSync(process.env.MAIL_LOG, `${init.body}\n`);
    return Response.json({ id: "local" });
  }

  if (url.startsWith("https://accounts.google.com/.well-known/")) {
    return Response.json({
      issuer: "https://accounts.google.com",
      authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
      token_endpoint: "https://oauth2.googleapis.com/token",
      userinfo_endpoint: "https://openidconnect.googleapis.com/v1/userinfo",
      jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
    });
  }

  if (url === "https://oauth2.googleapis.com/token") {
    const email = Buffer.from(new URLSearchParams(String(init.body)).get("code"), "base64url").toString();
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: "https://accounts.google.com",
      aud: process.env.GOOGLE_CLIENT_ID,
      sub: email,
      email,
      email_verified: true,
      name: "虛構的人",
      iat: now,
      exp: now + 3600,
    };
    const idToken = [JSON.stringify({ alg: "RS256", typ: "JWT" }), JSON.stringify(claims), "local"].map(base64url).join(".");
    return Response.json({ access_token: "local", token_type: "Bearer", expires_in: 3600, id_token: idToken });
  }

  throw new Error(`blocked outbound request: ${new URL(url).hostname}`);
};
