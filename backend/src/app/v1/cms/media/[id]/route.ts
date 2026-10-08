import fs from "node:fs/promises";
import path from "node:path";
import { eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { audit } from "@/server/audit";
import { body, conflict, notFound, ok } from "@/server/http";
import { MEDIA_DIR, mediaUrl } from "@/server/media";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

type P = { id: string };
const Patch = z.object({ alt: z.string().trim().max(300).optional(), caption: z.string().trim().max(500).optional(), credit: z.string().trim().max(200).optional() });

export const PATCH = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "media.manage");
  const [row] = await db.update(schema.media).set(await body(req, Patch)).where(eq(schema.media.id, z.string().uuid().parse(params.id))).returning();
  if (!row) throw notFound("Image not found.");
  await audit(req, u, "media.edited", { type: "media", id: row.id });
  bustLive();
  return ok({ media: { ...row, url: mediaUrl(row) } });
});

/** Delete an image that no article uses. */
export const DELETE = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "media.manage");
  const id = z.string().uuid().parse(params.id);
  const [row] = await db.select().from(schema.media).where(eq(schema.media.id, id));
  if (!row) throw notFound("Image not found.");
  const [used] = await db.select({ slug: schema.posts.slug }).from(schema.posts).where(or(
    eq(schema.posts.featuredMediaId, id),
    sql`${schema.posts.doc}::text like ${"%" + id + "%"}`,
    sql`${schema.posts.live}::text like ${"%" + id + "%"}`,
  )).limit(1);
  if (used) throw conflict(`This image is used by “${used.slug}”. Remove it there first.`);
  await db.delete(schema.media).where(eq(schema.media.id, id));
  await fs.unlink(path.join(MEDIA_DIR, row.storageKey)).catch(() => undefined);
  await audit(req, u, "media.deleted", { type: "media", id }, { name: row.originalName }, null);
  return ok({ ok: true });
});
