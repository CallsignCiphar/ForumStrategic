import {reviewerAuthor} from "@/server/research-review-model";
import {eligibleResearchReviewer} from "@/server/research-reviewers";
import {presentImageDocument} from "@/server/media";
import {notifyStaff} from "@/server/notifications";
import { and,eq,desc,lt,sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { audit } from "@/server/audit";
import { bad,body,conflict,forbidden,notFound,ok } from "@/server/http";
import { reviewAvailability } from "@/server/review-availability";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { isCoauthor } from "@/server/submission-access";
import { reviewFiles } from "@/server/private-files";
import { PassageInput,resolvePassageComments,reviewFeedback } from "@/server/review-content";
import { completeResearchRound } from "@/server/research-rounds";
const Id=z.uuid();
const Scores=z.object({originality:z.number().int().min(1).max(5),methodology:z.number().int().min(1).max(5),evidence:z.number().int().min(1).max(5),clarity:z.number().int().min(1).max(5),relevance:z.number().int().min(1).max(5)});
const Content=z.object({recommendation:z.enum(["accept","minor_revisions","major_revisions","reject"]).nullable().optional(),annotatedFileId:z.uuid().nullable().optional(),commentsToAuthor:z.string().trim().max(20000).default(""),commentsDoc:z.unknown().optional(),passageComments:z.array(PassageInput).max(100).optional(),commentsToEditor:z.string().trim().max(5000).default(""),scores:Scores.partial().optional(),draftRevision:z.number().int().positive().optional()});
const Input=z.discriminatedUnion("action",[
 z.object({action:z.literal("undo_decline")}).strict(),
 z.object({action:z.literal("accept"),declaration:z.literal(true,{message:"Confirm that you have no conflict of interest before accepting."})}),
 z.object({action:z.literal("decline"),reason:z.enum(["conflict","expertise","unavailable","other"]).default("other"),suggestedReviewer:z.string().trim().max(300).optional(),note:z.string().trim().min(5,"Give the editor a reason for declining.").max(1000)}),
 Content.extend({action:z.literal("save"),draftRevision:z.number().int().positive()}),
 Content.extend({action:z.literal("submit"),draftRevision:z.number().int().positive(),scores:Scores,declaration:z.literal(true,{message:"Confirm the reviewer declaration before submitting."})}),
]);
export const GET=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,"review.perform"),id=Id.parse(params.id);
 return ok(await db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"review.perform");
 if(!u.emailVerified)throw forbidden("Verify your email before reviewing a manuscript.");
 const [a]=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.id,id),eq(schema.reviewAssignments.reviewerId,u.id)));
 if(!a||["cancelled","declined"].includes(a.status))throw notFound("Review not found.");
 const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,a.submissionId));
 if(s?.reviewModel==="academic_psf"&&!await eligibleResearchReviewer(tx,u.id,s,a.version,a.slot))throw notFound("Review not found.");
 if(!s||s.authorId===u.id||isCoauthor(s.details,u.email,u.id)||!reviewAvailability(a,s).canOpen)throw notFound("Review not found.");
 const [v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,a.version)));
 if(!v||isCoauthor(v.metadata?.details as Record<string,unknown>,u.email,u.id))throw notFound("Review not found.");
 const {reviewerId:_,invitedBy:__,...review}=a;
 const [{round}]=await tx.select({round:sql<number>`count(distinct ${schema.reviewAssignments.version})::int`}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),sql`${schema.reviewAssignments.version}<=${a.version}`));
 const snapshot=v?.metadata||{};
 const text=(key:string,fallback:string)=>typeof snapshot[key]==="string"?snapshot[key] as string:fallback;
 const [previousAssignment]=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),eq(schema.reviewAssignments.reviewerId,u.id),eq(schema.reviewAssignments.status,"submitted"),lt(schema.reviewAssignments.version,a.version))).orderBy(desc(schema.reviewAssignments.version)).limit(1);
 let previousRound=null;
 if(previousAssignment){
  const [previousVersion]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,previousAssignment.version)));
  if(previousVersion&&!isCoauthor(previousVersion.metadata?.details as Record<string,unknown>,u.email,u.id))previousRound={version:previousVersion.version,body:previousVersion.body,doc:await presentImageDocument(previousVersion.doc,previousVersion.frozenAt||previousVersion.createdAt),files:await reviewFiles(previousVersion.metadata),review:{recommendation:previousAssignment.recommendation,commentsToAuthor:previousAssignment.commentsToAuthor,commentsDoc:previousAssignment.commentsDoc,passageComments:previousAssignment.passageComments,scores:previousAssignment.scores,submittedAt:previousAssignment.submittedAt}};
 }
 const details=snapshot.details as Record<string,unknown>|undefined;
 return {previousRound,responseToReviewers:typeof details?.responseToReviewers==="string"?details.responseToReviewers:null,review:{...review,round,availability:reviewAvailability(a,s)},submission:{reviewModel:s.reviewModel,author:await reviewerAuthor(tx,s),id:s.id,code:s.code,title:text("title",s.title),type:text("type",s.type),abstract:text("abstract",s.abstract),areaTopic:text("areaTopic",s.areaTopic),keywords:Array.isArray(snapshot.keywords)?snapshot.keywords:s.keywords,version:a.version,body:v?.body??"",doc:await presentImageDocument(v.doc,v.frozenAt||v.createdAt),files:await reviewFiles(v?.metadata)}};
 }));
});
export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,"review.perform"),id=Id.parse(params.id),d=await body(req,Input);
 const result=await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,"review.perform");
  if(!u.emailVerified)throw forbidden("Verify your email before reviewing a manuscript.");
  const [ref]=await tx.select({submissionId:schema.reviewAssignments.submissionId}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.id,id),eq(schema.reviewAssignments.reviewerId,u.id)));
  if(!ref)throw notFound("Review not found.");
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,ref.submissionId)).for("update");
  const [a]=await tx.select().from(schema.reviewAssignments).where(eq(schema.reviewAssignments.id,id)).for("update");
  if(!s||!a)throw notFound("Review not found.");
  if(s.reviewModel==="academic_psf"&&!await eligibleResearchReviewer(tx,u.id,s,a.version,a.slot))throw notFound("Review not found.");
  const [version]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,a.version)));
  if(!version||isCoauthor(version.metadata?.details as Record<string,unknown>,u.email,u.id))throw notFound("Review not found.");
  if(s.authorId===u.id||isCoauthor(s.details,u.email,u.id)||!["submitted","desk_review","in_review"].includes(s.status)||s.currentVersion!==a.version)throw conflict("This assignment is no longer open for review.");
  if(d.action==="undo_decline"){
   if(a.status!=="declined")throw conflict("Only a declined invitation can be undone.");
   if(a.createdAt.getTime()+5*86400000<Date.now())throw conflict("This invitation has expired. Ask the editor for a new invitation.");
   if(!await eligibleResearchReviewer(tx,u.id,s,a.version,a.slot))throw forbidden("Your eligibility for this assignment changed.");
   if(a.slot){const [replacement]=await tx.select({id:schema.reviewAssignments.id}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),eq(schema.reviewAssignments.version,a.version),eq(schema.reviewAssignments.slot,a.slot),sql`${schema.reviewAssignments.id}<>${a.id} and ${schema.reviewAssignments.status} not in ('cancelled','declined')`));if(replacement)throw conflict("The editor already reassigned this slot.");}
   await tx.update(schema.reviewAssignments).set({status:"invited",declineReason:null,suggestedReviewer:null,commentsToEditor:null,acceptedAt:null}).where(eq(schema.reviewAssignments.id,id));
  }else if(d.action==="accept"){
   if(a.status!=="invited")throw conflict("This invitation has already been answered.");
   if(a.createdAt.getTime()+5*86400000<Date.now())throw conflict("This invitation has expired. Contact the editorial team for a new invitation.");
   await tx.update(schema.reviewAssignments).set({status:"accepted",acceptedAt:new Date(),declarationAcceptedAt:new Date()}).where(eq(schema.reviewAssignments.id,id));
  }else if(d.action==="decline"){
   if(!["invited","accepted"].includes(a.status))throw conflict("This review can no longer be declined.");
   await tx.update(schema.reviewAssignments).set({status:"declined",declineReason:d.reason,suggestedReviewer:d.suggestedReviewer||null,commentsToEditor:d.note}).where(eq(schema.reviewAssignments.id,id));
  }else{
   if(a.status!=="accepted")throw conflict("Accept the invitation before writing a review.");
   if(d.draftRevision!==undefined&&d.draftRevision!==a.draftRevision)throw conflict("Your review changed in another tab. Reload before saving.");
   const feedback=reviewFeedback(d.commentsDoc,d.commentsToAuthor);
   const passageComments=d.passageComments===undefined?a.passageComments:resolvePassageComments(d.passageComments,version.doc,version.body);
   if(d.action==="submit"){
    if(s.status!=="in_review")throw conflict("The editors have not opened this round for review yet.");
    if(!d.recommendation)throw bad("Choose a recommendation.","recommendation");
    if(d.recommendation!=="accept"&&feedback.text.length<100)throw bad("Give the author at least 100 characters of actionable feedback.","commentsToAuthor");
    Scores.parse(d.scores);
   }
   if(d.annotatedFileId){
    const [file]=await tx.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,d.annotatedFileId)).for("share");
    if(!file||file.uploadedBy!==u.id||file.purpose!=="review_annotation"||file.deletedAt)throw bad("Choose an annotated PDF you uploaded.","annotatedFileId");
    if(file.status==="rejected")throw bad("Replace the rejected annotated PDF.","annotatedFileId");
    if(d.action==="submit"&&file.status!=="ready")throw conflict("Wait for the annotated PDF to finish processing.");
   }
   await tx.update(schema.reviewAssignments).set({annotatedFileId:d.annotatedFileId, recommendation:d.recommendation??null,commentsToAuthor:feedback.text,commentsDoc:feedback.doc,passageComments,commentsToEditor:d.commentsToEditor,scores:d.scores as Record<string,number>,draftRevision:a.draftRevision+1,...(d.action==="submit"?{status:"submitted" as const,submittedAt:new Date(),declarationAcceptedAt:new Date()}: {})}).where(eq(schema.reviewAssignments.id,id));
  }
  if(d.action!=="save")await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:u.id,kind:"review_"+d.action,visibleToAuthor:d.action==="submit"});
  if(d.action==="submit"||d.action==="decline")await completeResearchRound(tx,req,u,s);
  if(d.action==="submit"||d.action==="decline")await notifyStaff(tx,"research.assign",{kind:"review_"+d.action,category:"reviews",title:`${s.code}: ${d.action==="submit"?"Review submitted":"Review invitation declined"}`,body:d.action==="submit"?"A reviewer has submitted their assessment. Open the research record to see the review tracker.":"A reviewer declined the assignment. Review the private explanation and the updated review tracker.",href:`/admin/research/${s.id}`,dedupeKey:`review:${a.id}:${a.createdAt.toISOString()}:${d.action}`,email:false});
  await audit(req,u,"review."+d.action,{type:"review",id},undefined,undefined,tx);
  return {ok:true,draftRevision:a.draftRevision+(d.action==="save"||d.action==="submit"?1:0)};
 });return ok(result);
});
