import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { audit } from "@/server/audit";
import { bad, body, forbidden, notFound, ok } from "@/server/http";
import type { Permission } from "@/server/permissions";
import { api } from "@/server/route";
import { revalidateSite } from "@/server/revalidate";
import { requireUser } from "@/server/session";

/**
 * Moderation controls:
 *  under_review — hide from the public while it is checked (moderators)
 *  published    — restore / publish (moderators)
 *  archived     — retire but keep (moderators)
 *  deleted      — remove from the site (moderators; reversible by admins)
 *  draft / in_review — editorial states (editors)
 */
const NEED: Record<string, Permission> = { under_review: "posts.moderate", published: "posts.moderate", archived: "posts.moderate", deleted: "posts.delete", draft: "posts.edit", in_review: "posts.edit" };

export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req);
  const { status, note } = await body(req, z.object({
    status: z.enum(["draft", "in_review", "published", "under_review", "archived", "deleted"]),
    note: z.string().trim().max(2000).optional(),
  }));
  if (!u.permissions.has(NEED[status])) throw forbidden();
  const [p] = await db.select().from(schema.posts).where(eq(schema.posts.id, z.string().uuid().parse(params.id))).limit(1);
  if (!p) throw notFound("Post not found.");
  if (p.status === "deleted" && !u.roles.some((r) => r === "admin" || r === "super_admin")) throw forbidden("Only admins can restore deleted posts.");
  if ((status === "under_review" || status === "deleted") && (!note || note.length < 5)) throw bad("Add a short reason — it is kept in the audit log.", "note");
  const [after] = await db.update(schema.posts).set({
    status, moderationNote: note ?? p.moderationNote, statusChangedBy: u.id, statusChangedAt: new Date(), updatedAt: new Date(),
    publishedAt: status === "published" && !p.publishedAt ? new Date() : p.publishedAt,
  }).where(eq(schema.posts.id, p.id)).returning();
  await audit(req, u, `post.status.${status}`, { type: "post", id: p.slug }, { status: p.status }, { status, note });
  bustLive();
  await revalidateSite();
  return ok({ post: after });
});
