import type { Prisma } from "@/generated/prisma/client";

const INVITE_EXPIRES_IN_DAYS = 14;

/** 判斷一份邀請要讀的欄位。 */
export const inviteRuleSelect = {
  id: true,
  status: true,
  invitedAt: true,
  organizationId: true,
  organization: { select: { status: true } },
  primaryUnit: { select: { organizationId: true } },
  user: { select: { status: true } },
} satisfies Prisma.OrganizationMemberSelect;

export type InviteToCheck = Prisma.OrganizationMemberGetPayload<{ select: typeof inviteRuleSelect }>;

/**
 * 這份邀請現在為什麼不能接受；可以接受時回 null。
 * 接受邀請、登入後要去哪裡、要不要另開工作區，都用這一份。
 */
export function getInviteRefusal(invite: InviteToCheck) {
  if (invite.organization.status !== "ACTIVE") return "INVITE_ORGANIZATION_INACTIVE";
  if (invite.primaryUnit && invite.primaryUnit.organizationId !== invite.organizationId) {
    return "INVITE_UNIT_ORG_MISMATCH";
  }

  // 先看帳號能不能用：不能用的人就算以前接受過，也不請他去登入。
  if (invite.user.status === "DISABLED" || invite.status === "SUSPENDED") return "INVITE_NOT_ACCEPTABLE";
  if (invite.status === "ACTIVE") return "INVITE_ALREADY_ACCEPTED";
  if (isExpired(invite.invitedAt)) return "INVITE_EXPIRED";

  return null;
}

function isExpired(invitedAt: Date | null) {
  if (!invitedAt) return true;

  return Date.now() > invitedAt.getTime() + INVITE_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000;
}
