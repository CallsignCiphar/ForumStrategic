import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { sanitizeInline } from "@/lib/sanitize";
import { getTopic } from "@/lib/taxonomy";
import { audit } from "@/server/audit";
import { bad, body, conflict, forbidden, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { revalidateSite } from "@/server/revalidate";
import { requireUser } from "@/server/session";

type P = { id: string };
const load = async (id: string) => {
  const [p] = await db.select().from(schema.posts).where(eq(schema.posts.id, z.string().uuid().parse(id))).limit(1);
  if (!p) throw notFound("Post not found.");
  return p;
};

export const GET = api<P>(async (req, { params }) => {
  await requireUser(req, "posts.edit");
  return ok({ post: await load(params.id) });
});

const Patch = z.object({
  title: z.string().trim().min(5).max(220).optional(),
  summary: z.string().trim().max(600).optional(),
  format: z.enum(["News", "Analysis", "Explainer", "Report", "Opinion", "Profile"]).optional(),
  topic: z.string().trim().max(40).optional(),
  subtopic: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
});

/** Editors correct metadata (archive and Portal posts). Every change is audited with before/after. */
export const PATCH = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "posts.edit");
  const p = await load(params.id);
  const patch = await body(req, Patch);
  if (patch.topic && !getTopic(patch.topic)) throw bad("Unknown topic.", "topic");
  if (patch.title) patch.title = sanitizeInline(patch.title).replace(/<[^>]+>/g, "");
  // CMS-managed posts show their publish snapshot; keep it in step with these immediate metadata fixes.
  const live = p.live ? { ...p.live, ...patch } : undefined;
  const [after] = await db.update(schema.posts).set({ ...patch, ...(live ? { live } : {}), version: p.version + 1, updatedAt: new Date() }).where(eq(schema.posts.id, p.id)).returning();
  await audit(req, u, "post.edited", { type: "post", id: p.slug }, pickKeys(p, Object.keys(patch)), patch);
  bustLive();
  await revalidateSite();
  return ok({ post: after });
});

/** Permanent delete — super admin only, Portal posts only (archive posts stay as a 'deleted' record so the scraper can’t resurrect them). */
export const DELETE = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "posts.purge");
  const p = await load(params.id);
  if (p.source !== "studio") throw forbidden("Archive posts can be deleted (hidden permanently) but not purged.");
  if (p.status !== "deleted") throw conflict("Move the post to Deleted first.");
  await db.delete(schema.posts).where(eq(schema.posts.id, p.id));
  await audit(req, u, "post.purged", { type: "post", id: p.slug }, { title: p.title });
  return ok({ ok: true });
});

function pickKeys(o: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, o[k]]));
}
