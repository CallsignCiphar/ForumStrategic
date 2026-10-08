import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { sendVerification, uniqueProfileSlug } from "@/server/accounts";
import { TERMS_VERSION } from "@/lib/legal";
import { audit } from "@/server/audit";
import { bad, body, clientIp, conflict, ok } from "@/server/http";
import { hashPassword, passwordProblem } from "@/server/password";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { createSession } from "@/server/session";

const Input = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  password: z.string().max(128),
  acceptTerms: z.literal(true, { message: "Please confirm you are 16 or over and accept the Terms of Use and Privacy Policy." }),
});

export const POST = api(async (req) => {
  await limit(`signup:ip:${clientIp(req)}`, 5, 3600);
  const { name, email, password } = await body(req, Input);
  const problem = passwordProblem(password, email, name);
  if (problem) throw bad(problem, "password");
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (exists) throw conflict("An account with this email already exists. Try signing in.", "email");
  const passwordHash = await hashPassword(password);
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(schema.users).values({ email, name, passwordHash, passwordChangedAt: new Date(), termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION }).returning();
    await tx.insert(schema.profiles).values({ userId: u.id, slug: await uniqueProfileSlug(name) });
    return u;
  });
  await sendVerification(user.id, email, name);
  await audit(req, { id: user.id, email }, "auth.signup", { type: "user", id: user.id }, null, { termsVersion: TERMS_VERSION });
  const s = await createSession(req, user.id, ["reader"], true);
  return ok({ user: { id: user.id, email, name, roles: ["reader"] } }, { status: 201, headers: { "Set-Cookie": s.cookie } });
});
