import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { bad, body, forbidden, ok } from "@/server/http";
import { queueEmail } from "@/server/mail";
import { api } from "@/server/route";
import { requireUser, revokeAllSessions } from "@/server/session";
import { targetUser } from "@/server/guard";

/** Suspend (temporarily or indefinitely), ban, unlock or reactivate an account. */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const actor = await requireUser(req, "users.suspend");
  const { status, reason, days } = await body(req, z.object({
    status: z.enum(["active", "suspended", "banned"]),
    reason: z.string().trim().max(1000).optional(),
    days: z.number().int().min(1).max(365).optional(),
  }));
  if (status === "banned" && !actor.permissions.has("users.ban")) throw forbidden("Only admins can ban accounts.");
  if (status !== "active" && (!reason || reason.length < 5)) throw bad("Give a reason — it’s kept in the audit log.", "reason");
  const { user } = await targetUser(actor, z.string().uuid().parse(params.id));
  const until = status === "suspended" && days ? new Date(Date.now() + days * 86_400_000) : null;
  await db.update(schema.users).set({ status, statusReason: reason ?? null, suspendedUntil: until, failedLogins: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(schema.users.id, user.id));
  if (status !== "active") {
    await revokeAllSessions(user.id);
    await queueEmail(user.email, "account_status", "Your Pakistan Strategic Forum account",
      `Hello ${user.name},\n\nYour account has been ${status}${until ? ` until ${until.toDateString()}` : ""}.\n\nReason: ${reason}\n\nIf you believe this is a mistake, reply to this email.`);
  }
  await audit(req, actor, `user.${status === "active" ? "reactivated" : status}`, { type: "user", id: user.id }, { status: user.status }, { status, reason, until });
  return ok({ ok: true });
});
