import { and,eq } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { forbidden,notFound,ok } from "@/server/http";
import { isCoauthor,PEER_REVIEWED } from "@/server/submission-access";
import { queueReviewReminder } from "@/server/review-reminders";
export const POST=api<{id:string;review:string}>(async(req,{params})=>{
 const actor=await requireUser(req,"research.assign"),id=z.uuid().parse(params.id),review=z.uuid().parse(params.review);
 await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,"research.assign");
  if(u.permissions.has("research.review"))throw forbidden();
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("update");
  if(!s||!PEER_REVIEWED.has(s.type))throw notFound();
  if(s.authorId===u.id||isCoauthor(s.details,u.email,u.id))throw forbidden("Another editor must manage your manuscript.");
  const [a]=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.id,review),eq(schema.reviewAssignments.submissionId,id))).for("update");
  if(!a)throw notFound();
  await queueReviewReminder(tx,req,a,s,u);
 });return ok({ok:true});
});
