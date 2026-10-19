import {assertPublicationAccess} from "@/server/publication-access";
import { endFeaturedForPost } from "@/server/featured-removal";
import { mutablePost } from "@/server/post-access";
import { lockRoleManagement } from "@/server/role-management";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { audit } from "@/server/audit";
import { body, conflict, ok } from "@/server/http";
import { revalidateSite } from "@/server/revalidate";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Take a published or scheduled article back to draft (moderation hide/delete stays in the Portal). */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "posts.publish");
  const after=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,u,"posts.publish");
  const p=await mutablePost(tx,z.uuid().parse(params.id),current);
  await assertPublicationAccess(tx,current,p,"publish");
  if(!p.publishedAt){const [linked]=await tx.select({id:schema.submissions.id}).from(schema.submissions).where(eq(schema.submissions.publishedPostId,p.id));if(linked)throw conflict("Manage this manuscript's first publication from its editorial record.");}
  if (p.source === "archive") throw conflict("Archive articles are hidden through moderation, not unpublished.");
  if (!["published", "scheduled"].includes(p.status)) throw conflict("Only published or scheduled articles can be unpublished.");
  const input=await body(req,z.object({version:z.number().int().positive()}).strict());
  if(input.version!==p.version)throw conflict("This publication changed. Reload before unpublishing.");
  const [after] = await tx.update(schema.posts).set({ status: "draft", version:p.version+1, scheduledAt: null, statusChangedAt: new Date(), statusChangedBy: u.id, updatedAt: new Date() }).where(eq(schema.posts.id, p.id)).returning();
  await endFeaturedForPost(tx,p.id);
  await audit(req, u, "post.unpublished", { type: "post", id: p.slug }, { status: p.status }, { status: "draft" },tx);
  return after;
  });
  bustLive();
  await revalidateSite(["articles", "home", "topics", `article:${after.slug}`]);
  return ok({ post: after });
});
