import "server-only";

import { auth } from "@/auth";
import { getInviteRefusal, inviteRuleSelect } from "@/lib/auth/invite-rules";
import { getAppSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type NoWorkspaceNextStep =
  | { invitePath: string }
  | { email: string; title: string; description: string; signOutLabel: string };

const SWITCH_ACCOUNT = "登出，換一個帳號";

/**
 * 已經登入、但沒有通訊處可以進的人接下來要去哪：有還能接受的邀請就給邀請，其他給說明。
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
            ...inviteRuleSelect,
            organization: {
              select: {
                status: true,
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
        signOutLabel: SWITCH_ACCOUNT,
      };
    }

    const suspended = user.memberships.find((item) => item.status === "SUSPENDED");
    if (!suspended) {
      const invite = user.memberships.find((item) => !getInviteRefusal(item));
      if (invite) return { invitePath: `/invite/${invite.id}` };

      return {
        email: user.email,
        title: "還沒有通訊處",
        description: "重新登入一次，就會有自己的工作台。要加入別人的通訊處，請聯絡邀請你的人。",
        signOutLabel: "登出，重新登入",
      };
    }

    const { organization } = suspended;
    const owner = organization.members[0]?.user.name;
    return {
      email: user.email,
      title: "使用權限暫停中",
      description: `「${organization.name}」暫停了你的使用權限，所以現在進不了工作台。要恢復，請找通訊處負責人${owner ? ` ${owner}` : ""}。`,
      signOutLabel: SWITCH_ACCOUNT,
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
