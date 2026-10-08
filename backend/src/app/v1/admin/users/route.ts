import { and, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Account directory for staff: search, filter by role and status. */
export const GET = api(async (req) => {
  await requireUser(req, "users.view");
  const sp = new URL(req.url).searchParams;
  const conds: SQL[] = [];
  const q = sp.get("q")?.trim();
  if (q) conds.push(or(ilike(schema.users.email, `%${q}%`), ilike(schema.users.name, `%${q}%`))!);
  const status = sp.get("status");
  if (status) conds.push(eq(schema.users.status, status as "active"));
  const role = sp.get("role");
  if (role && role !== "reader") {
    const ids = (await db.select({ id: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, role as "editor"))).map((r) => r.id);
    if (!ids.length) return ok({ users: [] });
    conds.push(inArray(schema.users.id, ids));
  }
  const rows = await db.select({ id: schema.users.id, email: schema.users.email, name: schema.users.name, status: schema.users.status, emailVerifiedAt: schema.users.emailVerifiedAt, mfaEnabled: schema.users.mfaEnabled, lastLoginAt: schema.users.lastLoginAt, createdAt: schema.users.createdAt, lockedUntil: schema.users.lockedUntil })
    .from(schema.users).where(conds.length ? and(...conds) : undefined).orderBy(desc(schema.users.createdAt)).limit(300);
  const roles = rows.length ? await db.select().from(schema.userRoles).where(inArray(schema.userRoles.userId, rows.map((r) => r.id))) : [];
  return ok({ users: rows.map((r) => ({ ...r, roles: ["reader", ...roles.filter((x) => x.userId === r.id).map((x) => x.role)] })) });
});
