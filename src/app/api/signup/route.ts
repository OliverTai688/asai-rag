import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { isEmailRegistered, provisionPersonalWorkspace } from "@/lib/auth/provisioning";

const signupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
});

export async function POST(req: Request) {
  const parsedBody = signupSchema.safeParse(await req.json().catch(() => null));

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "INVALID_SIGNUP_INPUT",
        issues: parsedBody.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsedBody.data;
  const email = input.email.toLowerCase();

  if (await isEmailRegistered(email)) return emailAlreadyRegistered();

  let user;
  try {
    user = await provisionPersonalWorkspace({
      email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
      newAccountOnly: true,
    });
  } catch (error) {
    // 兩個人同時用同一個新信箱時，慢的那一個會在這裡發現信箱已經有帳號。
    if (await isEmailRegistered(email)) return emailAlreadyRegistered();
    throw error;
  }

  return Response.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      nextStep: {
        route: "/login",
        provider: "password",
      },
    },
    { status: 201 },
  );
}

function emailAlreadyRegistered() {
  return Response.json({ error: "SIGNUP_EMAIL_ALREADY_REGISTERED" }, { status: 409 });
}
