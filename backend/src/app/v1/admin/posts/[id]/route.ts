import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { api } from "@/server/route";
import { body, notFound, ok } from "@/server/http";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { mutablePost } from "@/server/post-access";
import { assertPublicationAccess } from "@/server/publication-access";
import { isSuperAdmin } from "@/server/publication-authors";
import { PublicationPatch, savePublicationDraftInTransaction } from "@/server/publication-editing";

type P = { id: string };
export const GET = api<P>(async (req, { params }) => {
 const actor=await requireUser(req),id=z.uuid().parse(params.id);
 return ok(await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,"account.self");
  const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id));
  if(!post||post.purgedAt||post.status==="removed_ban"&&!isSuperAdmin(current))throw notFound("Publication not found.");
  await assertPublicationAccess(tx,current,post);
  return {post};
 }));
});

/** Compatibility adapter: metadata saves are versioned private drafts, never immediate public edits. */
export const PATCH = api<P>(async (req, { params }) => {
 const actor=await requireUser(req),id=z.uuid().parse(params.id);
 const post=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,"account.self"),post=await mutablePost(tx,id,current);
  await assertPublicationAccess(tx,current,post,"edit");
  const input=await body(req,PublicationPatch.extend({reason:z.string().trim().min(10).max(1000)}));
  return savePublicationDraftInTransaction(tx,req,current,id,input);
 });
 return ok({post});
});
