import { db, schema } from "@/db/client";
import { clientIp } from "./http";

type Actor = { id: string; email: string } | null;

/** Append-only record of every staff and security-relevant action. */
export async function audit(req: Request, actor: Actor, action: string, target?: { type: string; id: string }, before?: unknown, after?: unknown) {
  await db.insert(schema.auditLog).values({
    actorId: actor?.id ?? null, actorEmail: actor?.email ?? null, action,
    targetType: target?.type, targetId: target?.id,
    before: before === undefined ? null : (before as object), after: after === undefined ? null : (after as object),
    ip: clientIp(req), userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
}
