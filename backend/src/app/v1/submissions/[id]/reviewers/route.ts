import {reviewerSlotLabel} from "@/server/research-review-model";
import {notify} from "@/server/notifications";
import {researchSettings} from "@/server/research-settings";
import { and,eq,sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { audit } from "@/server/audit";
import {eligibleResearchReviewer} from "@/server/research-reviewers";
import {completeResearchRound} from "@/server/research-rounds";
import { bad,body,conflict,forbidden,notFound,ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { isCoauthor } from "@/server/submission-access";
import { PEER_REVIEWED } from "@/server/workflow";
const Input=z.object({reviewerId:z.uuid(),slot:z.enum(["academic","psf"]).optional(),dueInDays:z.number().int().min(7).max(60).optional(),cancel:z.boolean().optional()});
export const POST=api<{id:string}>(async(req,{params})=>{
 const first=await requireUser(req),permission=first.permissions.has("research.assign")?"research.assign":"pipeline.assign",actor=await requireUser(req,permission),d=await body(req,Input),id=z.uuid().parse(params.id);
 if(first.permissions.has("research.review"))throw forbidden("Reviewers cannot manage assignments.");
 const result=await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,permission);
  if(!u.emailVerified||u.permissions.has("research.review"))throw forbidden("A verified independent editor must manage assignments.");
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("update");
  if(!s)throw notFound();if(s.authorId===u.id||isCoauthor(s.details,u.email,u.id))throw forbidden("Another editor must assign reviewers for your paper.");
  if(!PEER_REVIEWED.has(s.type))throw bad("Peer review assignments are for research submissions.");
  if(!["submitted","desk_review","in_review","editor_decision"].includes(s.status))throw conflict("This submission is not open for reviewer assignments.");
  const [existing]=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,id),eq(schema.reviewAssignments.reviewerId,d.reviewerId),eq(schema.reviewAssignments.version,s.currentVersion)));
  if(d.cancel){
   if(!existing||!["invited","accepted"].includes(existing.status))throw conflict("Only an open invitation or review can be cancelled.");
   await tx.update(schema.reviewAssignments).set({status:"cancelled",reassignmentReason:null}).where(eq(schema.reviewAssignments.id,existing.id));
   await audit(req,u,"submission.reviewer_cancelled",{type:"submission",id},undefined,{reviewerId:d.reviewerId},tx);await completeResearchRound(tx,req,u,s);return {ok:true};
  }
  if(existing&&!["cancelled","declined"].includes(existing.status))throw conflict("This reviewer already has an assignment for this version.");
  if(s.reviewModel==="academic_psf"){
   if(!d.slot)throw bad("Choose the academic or PSF reviewer slot.","slot");
   const [occupied]=await tx.select({id:schema.reviewAssignments.id}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,id),eq(schema.reviewAssignments.version,s.currentVersion),eq(schema.reviewAssignments.slot,d.slot),sql`${schema.reviewAssignments.status} not in ('cancelled','declined')`));
   if(occupied)throw conflict("That reviewer slot is already occupied. Cancel the existing assignment before replacing it.","slot");
  }
  const reviewer=await eligibleResearchReviewer(tx,d.reviewerId,s,s.currentVersion,d.slot);
  if(!reviewer)throw bad("Choose an eligible, verified reviewer who is not an author or co-author.");
  const dueAt=new Date(Date.now()+(d.dueInDays??(await researchSettings(tx)).settings.reviewDueDays)*86400000);
  const fields={slot:s.reviewModel==="academic_psf"?d.slot:null,status:"invited" as const,reassignmentReason:null,dueAt,invitedBy:u.id,createdAt:new Date(),commentsToAuthor:null,commentsToEditor:null,recommendation:null,scores:null,annotatedFileId:null,submittedAt:null,declarationAcceptedAt:null,draftRevision:1,commentsDoc:null,passageComments:[],declineReason:null,suggestedReviewer:null,acceptedAt:null,lastReminderAt:null,reminderKeys:[]};
  const [assignment]=existing?await tx.update(schema.reviewAssignments).set(fields).where(eq(schema.reviewAssignments.id,existing.id)).returning():await tx.insert(schema.reviewAssignments).values({submissionId:id,reviewerId:reviewer.id,version:s.currentVersion,...fields}).returning();
  if(s.status==="editor_decision")await tx.update(schema.submissions).set({status:"in_review",editRevision:s.editRevision+1,updatedAt:new Date()}).where(eq(schema.submissions.id,id));
  await tx.insert(schema.submissionEvents).values({submissionId:id,actorId:u.id,kind:"reviewer_invited",visibleToAuthor:false});
  await notify(tx,{userId:reviewer.id,kind:"review_invite",template:{key:"review_invitation",variables:{refId:s.code,anonTitle:"Manuscript "+s.code,abstract:s.reviewModel==="academic_psf"?"The manuscript and author’s professional identity are available in your review workspace.":"The anonymous abstract is available in your review workspace.",dueDate:dueAt.toLocaleDateString("en-GB",{timeZone:"Asia/Karachi"})}},category:"reviews",title:`Review invitation: ${s.code}`,body:`PSF invites you to review ${s.code}. Please respond within five days. The review is due ${dueAt.toISOString().slice(0,10)}.`,href:`/portal/reviews/${assignment.id}`,permission:"research.review",reviewId:assignment.id,dedupeKey:`invite:${assignment.id}:${assignment.createdAt.toISOString()}`});
  await audit(req,u,"submission.reviewer_invited",{type:"submission",id},undefined,{reviewerId:reviewer.id},tx);
  return {assignment};
 });return ok(result,{status:d.cancel?200:201});
});
