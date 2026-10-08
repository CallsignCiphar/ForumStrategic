import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { audit } from "@/server/audit";
import { loadPost } from "@/server/cms";
import { conflict, ok } from "@/server/http";
import { revalidateSite } from "@/server/revalidate";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Take a published or scheduled article back to draft (moderation hide/delete stays in the Portal). */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "posts.publish");
  const p = await loadPost(z.string().uuid().parse(params.id));
  if (p.source === "archive") throw conflict("Archive articles are hidden through moderation, not unpublished.");
  if (!["published", "scheduled"].includes(p.status)) throw conflict("Only published or scheduled articles can be unpublished.");
  const [after] = await db.update(schema.posts).set({ status: "draft", scheduledAt: null, statusChangedAt: new Date(), statusChangedBy: u.id, updatedAt: new Date() }).where(eq(schema.posts.id, p.id)).returning();
  await audit(req, u, "post.unpublished", { type: "post", id: p.slug }, { status: p.status }, { status: "draft" });
  bustLive();
  await revalidateSite(["articles", "home", "topics", `article:${p.slug}`]);
  return ok({ post: after });
});
