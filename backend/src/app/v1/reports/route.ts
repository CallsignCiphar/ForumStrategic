import { z } from "zod";
import { db, schema } from "@/db/client";
import { body, clientIp, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { getUser } from "@/server/session";

const Input = z.object({
  targetType: z.enum(["post", "profile", "paper"]),
  targetId: z.string().trim().min(1).max(160),
  reason: z.enum(["inaccurate", "misleading", "harassment", "spam", "copyright", "security", "other"]),
  details: z.string().trim().max(2000).optional(),
});

/** Anyone can report content; signed-in reports are linked to the account. */
export const POST = api(async (req) => {
  await limit(`report:ip:${clientIp(req)}`, 10, 3600);
  const u = await getUser(req);
  const input = await body(req, Input);
  await db.insert(schema.reports).values({ ...input, reporterId: u?.id ?? null });
  return ok({ ok: true, message: "Thank you — the moderators will look at this." }, { status: 201 });
});
