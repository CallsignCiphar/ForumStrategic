import { and, desc, eq, ilike, lt, type SQL } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Audit trail, newest first. ?action=post.&actor=email&before=<id> for paging. */
export const GET = api(async (req) => {
  await requireUser(req, "audit.view");
  const sp = new URL(req.url).searchParams;
  const conds: SQL[] = [];
  if (sp.get("action")) conds.push(ilike(schema.auditLog.action, `${sp.get("action")}%`));
  if (sp.get("actor")) conds.push(ilike(schema.auditLog.actorEmail, `%${sp.get("actor")}%`));
  if (sp.get("targetId")) conds.push(eq(schema.auditLog.targetId, sp.get("targetId")!));
  const before = Number(sp.get("before"));
  if (before) conds.push(lt(schema.auditLog.id, before));
  const rows = await db.select().from(schema.auditLog).where(conds.length ? and(...conds) : undefined).orderBy(desc(schema.auditLog.id)).limit(100);
  return ok({ entries: rows });
});
