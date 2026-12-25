import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { z } from "zod";
import { validateEmailLoginCode } from "@/lib/auth/email-code";
import { LOGIN_WARN_WITHIN } from "@/lib/auth/login-attempt-rules";
import { recordLoginAttempt } from "@/lib/auth/login-attempts";
import { verifyPassword } from "@/lib/auth/password";
import { isAccountDisabled, provisionPersonalWorkspace } from "@/lib/auth/provisioning";
import { isDemoPasswordLoginEnabled, validateDemoLoginPassword } from "@/lib/demo-login";
import { prisma } from "@/lib/prisma";
import { extractClientIp } from "@/lib/public/lead-repository";

/**
 * 沒登入成功，並在 code 帶一個數字給登入頁（sign-in-on-page.ts）：
 * wait 還要等幾秒，這次沒有比對；full 這次錯完就滿了，要等幾秒；left 還能錯幾次。
 */
class LoginRefused extends CredentialsSignin {
  constructor(kind: "wait" | "full" | "left", value: number) {
    super();
    this.code = `${kind}_${value}`;
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
const emailCodeSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/),
});

const productionCredentialsProvider = Credentials({
  id: "password",
  name: "電子郵件與密碼",
  credentials: {
    email: { label: "電子郵件", type: "email" },
    password: { label: "密碼", type: "password" },
  },
  async authorize(credentials, request) {
    const parsed = credentialsSchema.safeParse(credentials);
    if (!parsed.success) return null;

    const attempt = await recordLoginAttempt(parsed.data.email, extractClientIp(request.headers));
    if (!attempt.allowed) throw new LoginRefused("wait", attempt.secondsToReset);

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    // 沒有帳號、停用、沒設過密碼時也照樣算一次，回應時間才會一樣。
    const canUsePassword = user?.status === "ACTIVE";
    const passwordMatches = await verifyPassword(
      parsed.data.password,
      canUsePassword ? user.passwordHash : null,
    );
    if (!canUsePassword || !passwordMatches) {
      if (attempt.triesLeft === 0) throw new LoginRefused("full", attempt.secondsToReset);
      if (attempt.triesLeft <= LOGIN_WARN_WITHIN) throw new LoginRefused("left", attempt.triesLeft);
      return null;
    }

    await attempt.clear();

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.avatarUrl,
    };
  },
});

const emailCodeProvider = Credentials({
  id: "email-code",
  name: "電子郵件驗證碼",
  credentials: {
    email: { label: "電子郵件", type: "email" },
    code: { label: "驗證碼", type: "text" },
  },
  async authorize(credentials) {
    const parsed = emailCodeSchema.safeParse(credentials);
    if (!parsed.success) return null;

    const user = await validateEmailLoginCode(parsed.data.email, parsed.data.code);
    if (!user) return null;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: new Date(),
        lastLoginAt: new Date(),
      },
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.avatarUrl,
    };
  },
});

const demoCredentialsProvider =
  isDemoPasswordLoginEnabled
    ? [
        Credentials({
          id: "demo-credentials",
          name: "示範帳號",
          credentials: {
            email: { label: "電子郵件", type: "email" },
            password: { label: "密碼", type: "password" },
          },
          async authorize(credentials) {
            const parsed = credentialsSchema.safeParse(credentials);
            if (!parsed.success) return null;
            if (!validateDemoLoginPassword(parsed.data.email, parsed.data.password)) return null;

            const user = await prisma.user.findUnique({
              where: { email: parsed.data.email.toLowerCase() },
            });

            if (!user || user.status !== "ACTIVE" || !user.isDemo) return null;

            return {
              id: user.id,
              email: user.email,
              name: user.name,
              image: user.avatarUrl,
            };
          },
        }),
      ]
    : [];

const googleProvider =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? [
        Google({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        }),
      ]
    : [];

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    productionCredentialsProvider,
    emailCodeProvider,
    ...googleProvider,
    ...demoCredentialsProvider,
  ],
  session: { strategy: "jwt" },
  // 在 Google 那邊取消或中途出錯，都回登入頁，由它用中文說明（login/page.tsx）。
  pages: { signIn: "/login", error: "/login" },
  secret:
    process.env.AUTH_SECRET ??
    (process.env.NODE_ENV !== "production" ? "asai-local-development-auth-secret" : undefined),
  trustHost: true,
  callbacks: {
    async signIn({ user, account }) {
      // 示範帳號的通訊處由示範資料準備好，不另開。
      if (account?.provider === "demo-credentials") return true;
      if (!user.email) return false;
      // 停用的帳號只能由管理的人恢復，登入時不動它。
      if (await isAccountDisabled(user.email)) return "/login?error=AccountDisabled";

      // 三種登入方式都一樣：沒有通訊處可以去的人，會有自己的工作區。
      const dbUser = await provisionPersonalWorkspace({
        email: user.email,
        name: user.name,
        avatarUrl: user.image,
        emailVerifiedAt: account?.provider === "google" ? new Date() : null,
      });
      user.id = dbUser.id;

      return true;
    },
    jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }

      return session;
    },
  },
});
