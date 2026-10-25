import { z } from "zod";
import { body, clientIp, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { limit } from "@/server/rate-limit";
import { startEmailChange, verifyEmailChange, cancelEmailChange } from "@/server/email-change";

const challenge = z.string().min(20).max(100);
export const POST = api(async req => {
  const user = await requireUser(req);
  await limit("email-change:ip:" + clientIp(req), 15, 900);
  const input = await body(req, z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().max(128), code: z.string().trim().max(30).optional() }));
  return ok(await startEmailChange(req, user, input), { status: 202 });
});
export const PATCH = api(async req => {
  const user = await requireUser(req);
  const input = await body(req, z.object({ challenge, code: z.string().regex(/^\d{6}$/) }));
  return ok(await verifyEmailChange(req, user, input.challenge, input.code));
});
export const DELETE = api(async req => {
  const user = await requireUser(req);
  const input = await body(req, z.object({ challenge }));
  await cancelEmailChange(user, input.challenge);
  return ok({ ok: true });
});
