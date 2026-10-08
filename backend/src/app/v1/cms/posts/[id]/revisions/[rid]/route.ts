import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { addRevision, loadPost } from "@/server/cms";
import { body, conflict, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

type P = { id: string; rid: string };

/** Restore a revision into the working copy (it goes live only when published). */
export const POST = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "posts.edit");
  const p = await loadPost(z.string().uuid().parse(params.id));
  const { version } = await body(req, z.object({ version: z.number().int().positive() }));
  if (version !== p.version) throw conflict("This article changed since you opened it. Reload first.");
  const [rev] = await db.select().from(schema.postRevisions).where(and(eq(schema.postRevisions.id, z.string().uuid().parse(params.rid)), eq(schema.postRevisions.postId, p.id)));
  if (!rev) throw notFound("Revision not found.");
  await addRevision(p, "manual", u.id); // keep the state we're replacing
  const [after] = await db.update(schema.posts).set({
    title: rev.title, summary: rev.summary, ...(p.source !== "archive" && rev.doc ? { doc: rev.doc } : {}),
    version: p.version + 1, updatedAt: new Date(), updatedBy: u.id,
  }).where(eq(schema.posts.id, p.id)).returning();
  await addRevision(after, "restore", u.id);
  await audit(req, u, "post.revision_restored", { type: "post", id: p.slug }, null, { revision: rev.id });
  return ok({ post: after });
});
