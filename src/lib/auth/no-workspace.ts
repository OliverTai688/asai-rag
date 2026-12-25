import "server-only";

import { auth } from "@/auth";
import { getAppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

/** 已經登入、但沒有通訊處可以進的人，要看到的說明。其他人回 null。 */
export async function getNoWorkspaceNotice() {
  try {
    // 先看有沒有登入，沒登入的人不用查資料庫。
    const userId = (await auth())?.user?.id;
    if (!userId || (await getAppSession())) return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        status: true,
        memberships: {
          where: { status: "SUSPENDED" },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          take: 1,
          select: {
            organization: {
              select: {
                name: true,
                members: {
                  where: { role: "OWNER", status: "ACTIVE" },
                  orderBy: { createdAt: "asc" },
                  take: 1,
                  select: { user: { select: { name: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (user?.status !== "ACTIVE") return null;

    const organization = user.memberships[0]?.organization;
    if (!organization) {
      return {
        email: user.email,
        title: "還沒有通訊處",
        description: "這個帳號現在沒有加入任何通訊處，所以進不了工作台。請打開邀請信裡的連結，或聯絡邀請你的人。",
      };
    }

    const owner = organization.members[0]?.user.name;
    return {
      email: user.email,
      title: "使用權限暫停中",
      description: `「${organization.name}」暫停了你的使用權限，所以現在進不了工作台。要恢復，請找通訊處負責人${owner ? ` ${owner}` : ""}。`,
    };
  } catch {
    return null;
  }
}
