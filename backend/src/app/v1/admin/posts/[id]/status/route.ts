import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { api } from "@/server/route";
import { bad, body, conflict, notFound, ok } from "@/server/http";
import { requireUser } from "@/server/session";
import { manageContentDeletion } from "@/server/content-deletion";
import { managePublication } from "@/server/publication-management";
import { assertPublicationAccess } from "@/server/publication-access";

/** Compatibility adapter; all transitions use the same guarded, versioned publication services. */
export const POST = api<{ id: string }>(async (req, { params }) => {
 const actor=await requireUser(req),id=z.uuid().parse(params.id);
 const {status,note,version}=await body(req,z.object({status:z.enum(["draft","in_review","published","under_review","archived","deleted"]),note:z.string().trim().max(2000).optional(),version:z.number().int().positive().optional()}).strict());
 const [post]=await db.select().from(schema.posts).where(eq(schema.posts.id,id));
 if(!post||post.purgedAt)throw notFound("Publication not found.");
 await assertPublicationAccess(db,actor,post);
 if(post.retraction)throw conflict("A retracted paper must retain its public notice.");
 if(post.status==="removed_ban")throw conflict("Permanently removed items are read-only.");
 if(status==='deleted'||post.status==='deleted'){
  if(!version)throw bad('Reload this record before deleting or restoring.','version');
  if(!note||note.length<10)throw bad('Give a reason of at least 10 characters.','note');
  if(post.status==='deleted'&&status!=='deleted'&&status!==post.deletedFromStatus)throw conflict('Restore the previous state from the content recovery screen.');
  return ok({post:await manageContentDeletion(req,actor,'publication',id,{action:status==='deleted'?'delete':'restore',version,reason:note})});
 }
 if(!post.publishedAt){const [linked]=await db.select({id:schema.submissions.id}).from(schema.submissions).where(eq(schema.submissions.publishedPostId,id));if(linked)throw conflict("Manage this manuscript's first publication from its editorial record.");}
 if(status==='draft'||status==='in_review')throw conflict('Use the editorial workspace to change workflow state.');
 if(!version)throw bad('Reload the current publication before applying this action.','version');
 return ok({post:await managePublication(req,actor,id,{action:status==='published'?'publish':'unpublish',version,note:note||''})});
});
