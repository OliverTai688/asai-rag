import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { getInviteRefusal, inviteRuleSelect, type InviteToCheck } from "@/lib/auth/invite-rules";
import { prisma } from "@/lib/prisma";

type ProvisionInput = {
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  passwordHash?: string | null;
  emailVerifiedAt?: Date | null;
  /** 只建立新帳號；信箱已經有帳號時由資料庫的唯一限制擋下，不更新任何資料。 */
  newAccountOnly?: boolean;
};

function slugifyEmail(email: string) {
  return email
    .split("@")[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32) || "advisor";
}

function baseOrgSlug(email: string) {
  return `workspace-${slugifyEmail(email)}`;
}

async function uniqueOrgSlug(email: string) {
  const base = baseOrgSlug(email);
  let slug = base;
  let suffix = 1;

  while (await isOrgSlugTaken(slug)) {
    suffix += 1;
    slug = `${base}-${suffix}`;
  }

  return slug;
}

async function isOrgSlugTaken(slug: string) {
  return Boolean(await prisma.organization.findUnique({ where: { slug }, select: { id: true } }));
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function isEmailRegistered(email: string) {
  const rows = await prisma.$queryRaw<unknown[]>`
    SELECT 1 FROM users WHERE lower(btrim(email)) = ${email.trim().toLowerCase()} LIMIT 1
  `;

  return rows.length > 0;
}

export async function isAccountDisabled(email: string) {
  const rows = await prisma.$queryRaw<unknown[]>`
    SELECT 1 FROM users
    WHERE lower(btrim(email)) = ${email.trim().toLowerCase()} AND status = 'DISABLED'::"UserStatus"
    LIMIT 1
  `;

  return rows.length > 0;
}

/**
 * 已經屬於某個通訊處、被暫停、或邀請還能接受的人不另開工作區，登入頁會帶他往下走。
 * 只剩不能接受的邀請時，照樣有自己的工作區。
 */
function hasSomewhereToGo(memberships: InviteToCheck[]) {
  return memberships.some((item) => item.status !== "INVITED" || !getInviteRefusal(item));
}

export async function provisionPersonalWorkspace(input: ProvisionInput) {
  const email = input.email.trim().toLowerCase();
  const existingUser = input.newAccountOnly
    ? null
    : await prisma.user.findUnique({
        where: { email },
        include: { memberships: { select: inviteRuleSelect } },
      });

  if (existingUser && hasSomewhereToGo(existingUser.memberships)) return existingUser;

  const slug = await uniqueOrgSlug(email);
  const displayName = input.name?.trim() || email.split("@")[0] || "Advisor";

  const createWorkspace = (slug: string) => prisma.$transaction(async (tx) => {
    const user = existingUser
      ? await tx.user.update({
          where: { id: existingUser.id },
          data: {
            name: displayName,
            avatarUrl: input.avatarUrl ?? existingUser.avatarUrl,
            passwordHash: input.passwordHash ?? existingUser.passwordHash,
            emailVerifiedAt: input.emailVerifiedAt ?? existingUser.emailVerifiedAt,
            status: "ACTIVE",
          },
        })
      : await tx.user.create({
          data: {
            email,
            name: displayName,
            avatarUrl: input.avatarUrl ?? null,
            passwordHash: input.passwordHash ?? null,
            emailVerifiedAt: input.emailVerifiedAt ?? null,
            status: "ACTIVE",
          },
        });

    // 同一個人同時登入兩次時，慢的那次會在上面等，所以這裡再看一次是不是已經開好了。
    if (existingUser) {
      const memberships = await tx.organizationMember.findMany({ where: { userId: user.id }, select: inviteRuleSelect });
      if (hasSomewhereToGo(memberships)) return user;
    }

    const organization = await tx.organization.create({
      data: {
        name: `${displayName} 的工作區`,
        slug,
        plan: "FREE",
        status: "ACTIVE",
      },
      select: { id: true },
    });
    const unit = await tx.organizationUnit.create({
      data: {
        organizationId: organization.id,
        type: "BRANCH",
        name: "主要通訊處",
        slug: "main",
        isActive: true,
      },
      select: { id: true },
    });

    await tx.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        primaryUnitId: unit.id,
        role: "OWNER",
        status: "ACTIVE",
        title: "Owner",
        isDefault: true,
        acceptedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        targetUserId: user.id,
        action: "SUPPORT_NOTE",
        sensitivity: "MEDIUM",
        resourceType: "PUBLIC_SIGNUP",
        resourceId: user.id,
        reason: "public level-3 signup workspace created",
        metadata: {
          authMethods: {
            password: Boolean(input.passwordHash),
            emailVerified: Boolean(input.emailVerifiedAt),
          },
        },
      },
    });

    return user;
  });

  try {
    return await createWorkspace(slug);
  } catch (error) {
    // 別人同時用掉這個工作區網址時，整筆已經退回，換一個帶亂數的網址再建一次。
    if (!isUniqueConstraintError(error) || !(await isOrgSlugTaken(slug))) throw error;
    return createWorkspace(`${baseOrgSlug(email)}-${randomBytes(4).toString("hex")}`);
  }
}
