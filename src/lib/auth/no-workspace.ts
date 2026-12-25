import "server-only";

import { auth } from "@/auth";
import { getAppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type NoWorkspaceNextStep = { invitePath: string } | { email: string; title: string; description: string };

/**
 * 已經登入、但沒有通訊處可以進的人接下來要去哪：有還沒接受的邀請就給邀請，其他給說明。
 * 沒登入、或進得了工作台的人回 null。
 */
export async function getNoWorkspaceNextStep(): Promise<NoWorkspaceNextStep | null> {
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
          where: { status: { in: ["SUSPENDED", "INVITED"] } },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          select: {
            id: true,
            status: true,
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
    if (!user) return null;

    if (user.status === "DISABLED") {
      return {
        email: user.email,
        title: "帳號停用中",
        description: "這個帳號現在不能登入，所以進不了工作台。要恢復，請聯絡通訊處負責人。",
      };
    }

    const suspended = user.memberships.find((item) => item.status === "SUSPENDED");
    if (!suspended) {
      const invite = user.memberships.find((item) => item.status === "INVITED");
      if (invite) return { invitePath: `/invite/${invite.id}` };

      return {
        email: user.email,
        title: "還沒有通訊處",
        description: "這個帳號現在沒有加入任何通訊處，所以進不了工作台。請打開邀請信裡的連結，或聯絡邀請你的人。",
      };
    }

    const { organization } = suspended;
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

/** 打開邀請的人已經用受邀的帳號登入時，回傳他的信箱和名字。其他人回 null。 */
export async function getSignedInInvitee(token: string) {
  try {
    const userId = (await auth())?.user?.id;
    if (!userId) return null;

    const invite = await prisma.organizationMember.findUnique({
      where: { id: token },
      select: { userId: true, user: { select: { email: true, name: true } } },
    });

    return invite?.userId === userId ? invite.user : null;
  } catch {
    return null;
  }
}
