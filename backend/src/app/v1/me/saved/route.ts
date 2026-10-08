import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const Item = z.object({ kind: z.enum(["paper", "article"]), ref: z.string().trim().min(1).max(160).regex(/^[a-z0-9-]+$/) });

export const GET = api(async (req) => {
  const u = await requireUser(req, "library.save");
  const items = await db.select({ kind: schema.savedItems.kind, ref: schema.savedItems.ref, createdAt: schema.savedItems.createdAt })
    .from(schema.savedItems).where(eq(schema.savedItems.userId, u.id)).orderBy(desc(schema.savedItems.createdAt)).limit(500);
  return ok({ items });
});
export const POST = api(async (req) => {
  const u = await requireUser(req, "library.save");
  const it = await body(req, Item);
  await db.insert(schema.savedItems).values({ userId: u.id, ...it }).onConflictDoNothing();
  return ok({ ok: true });
});
export const DELETE = api(async (req) => {
  const u = await requireUser(req, "library.save");
  const it = await body(req, Item);
  await db.delete(schema.savedItems).where(and(eq(schema.savedItems.userId, u.id), eq(schema.savedItems.kind, it.kind), eq(schema.savedItems.ref, it.ref)));
  return ok({ ok: true });
});
