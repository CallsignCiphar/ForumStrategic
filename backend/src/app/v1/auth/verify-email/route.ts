import { z } from "zod";
import { consumeEmailVerification, sendVerification } from "@/server/accounts";
import { audit } from "@/server/audit";
import { bad, body,clientIp, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** POST { token } confirms an address. POST {} while signed in re-sends the link. */
export const POST = api(async (req) => {
  const { token } = await body(req, z.object({ token: z.string().max(100).optional() }));
  if (!token) {
    const u = await requireUser(req);
    await limit(`verify:resend:${u.id}`, 3, 3600);
    if (!u.emailVerified) await sendVerification(u.id, u.email, u.name);
    return ok({ ok: true });
  }
  await limit('verify:token-ip:'+clientIp(req),20,900);
  const user=await consumeEmailVerification(token);
  if(!user)throw bad('This link is invalid or has expired. Request a new one from your account.');
  await audit(req,user,'auth.email_verified',{type:'user',id:user.id});
  return ok({ok:true});
});
