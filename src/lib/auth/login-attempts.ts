import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

const MAX_FAILURES = 10;
const WINDOW = "15 minutes";

type LoginAttempt = { waitSeconds: number; clear: () => Promise<void> };

/**
 * 記一次密碼登入，回傳還要等幾秒（0 代表可以繼續）。
 *
 * 以「信箱加網路位置」計次，別的網路亂試不會影響本人；從第一次算起，時間到就歸零，
 * 等待中再試不會延長。有沒有這個帳號都一樣計次。只存雜湊，記在 auth_email_codes，
 * 每台伺服器看到同一個數字。計次本身出問題時照常登入。
 */
export async function recordLoginAttempt(email: string, ip: string | null): Promise<LoginAttempt> {
  const key = `login_${hashKey(`${email.trim().toLowerCase()}|${ip ?? "unknown"}`)}`;

  try {
    const [row] = await prisma.$queryRaw<{ attempts: number; wait: number }[]>`
      INSERT INTO auth_email_codes AS a (id, email, code_hash, purpose, attempts, expires_at)
      VALUES (${key}, ${key}, '', 'LOGIN_LIMIT', 1, (now() AT TIME ZONE 'UTC') + ${WINDOW}::interval)
      ON CONFLICT (id) DO UPDATE SET
        attempts = CASE WHEN a.expires_at <= now() AT TIME ZONE 'UTC' THEN 1 ELSE a.attempts + 1 END,
        expires_at = CASE WHEN a.expires_at <= now() AT TIME ZONE 'UTC' THEN excluded.expires_at ELSE a.expires_at END
      RETURNING attempts, ceil(extract(epoch FROM expires_at - (now() AT TIME ZONE 'UTC')))::int AS wait
    `;

    // 開始新的一輪時，順手清掉已經到期的紀錄。
    if (row.attempts === 1) {
      await prisma.$executeRaw`
        DELETE FROM auth_email_codes
        WHERE purpose = 'LOGIN_LIMIT' AND expires_at <= now() AT TIME ZONE 'UTC'
      `;
    }

    return {
      waitSeconds: row.attempts > MAX_FAILURES ? Math.max(1, row.wait) : 0,
      clear: async () => {
        await prisma.authEmailCode.deleteMany({ where: { id: key } }).catch(warn);
      },
    };
  } catch (error) {
    warn(error);
    return { waitSeconds: 0, clear: async () => {} };
  }
}

function warn(error: unknown) {
  console.warn("[auth] 登入次數沒有記到。", error instanceof Error ? error.name : "");
}

function hashKey(value: string) {
  return createHash("sha256").update(`${process.env.AUTH_SECRET ?? "local"}:${value}`).digest("hex");
}
