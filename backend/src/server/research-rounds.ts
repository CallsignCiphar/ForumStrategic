import {hasRequiredReviewSlots} from "./research-review-model";
import {notify,notifyStaff} from "./notifications";
import {researchSettings} from "./research-settings";
import { and,desc,eq,inArray,lt } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { audit } from "./audit";
import {eligibleResearchReviewer} from "./research-reviewers";
import { PEER_REVIEWED } from "./submission-access";
import type { AuthUser } from "./session";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Submission=typeof schema.submissions.$inferSelect;
export const MIN_RESEARCH_REVIEWS=2;
export async function researchNotice(tx:Tx,s:Submission,subject:string,message:string){
 await notify(tx,{userId:s.authorId,kind:"research_round",template:subject==="revisions requested"?{key:"revisions_requested",variables:{refId:s.code,comment:message,dueDate:"See your workspace"}}:undefined,category:"submissions",title:`${s.code}: ${subject}`,body:message,href:`/portal/research/${s.id}`});
}
/** Caller holds the submission row lock. Count only this frozen version and wait for all open assignments. */
export async function completeResearchRound(tx:Tx,req:Request,actor:AuthUser|null,s:Submission){
 if(!PEER_REVIEWED.has(s.type)||s.status!=="in_review")return;
 const rows=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),eq(schema.reviewAssignments.version,s.currentVersion),inArray(schema.reviewAssignments.status,["invited","accepted","submitted"])));
 if(!hasRequiredReviewSlots(s,rows)||rows.some(r=>r.status!=="submitted"||!r.recommendation))return;
 const status=rows.some(r=>r.recommendation==="reject")?"editor_decision":rows.some(r=>r.recommendation!=="accept")?"revisions_requested":"awaiting_approval";
 const note=status==="editor_decision"?"The completed reviews require an editorial decision.":status==="revisions_requested"?"Please revise the manuscript in response to the anonymous reviews and include a response to reviewers.":"Peer review is complete. The manuscript is awaiting independent final editorial approval.";
 await tx.update(schema.submissions).set({status,reviewedVersion:status==="awaiting_approval"?s.currentVersion:s.reviewedVersion,editRevision:s.editRevision+1,updatedAt:new Date()}).where(eq(schema.submissions.id,s.id));
 await tx.insert(schema.submissionEvents).values({submissionId:s.id,kind:status==="revisions_requested"?"revisions_requested":"reviews_completed",note,visibleToAuthor:true});
 await audit(req,actor,"research.round_completed",{type:"submission",id:s.id},{status:s.status},{status,version:s.currentVersion,reviews:rows.length},tx);
 await researchNotice(tx,s,status.replaceAll("_"," "),note);
 if(status!=="revisions_requested")await notifyStaff(tx,status==="awaiting_approval"?"research.final_decide":"research.screen",{kind:"research_decision_needed",category:"editorial",title:`${s.code}: Editorial action needed`,body:note,href:`/admin/research/${s.id}`,dedupeKey:`decision:${s.id}:${s.currentVersion}:${status}`});
}
/** New invitations bind to the newly frozen version. Ineligible or conflicted reviewers are never silently reused. */
export async function invitePreviousReviewers(tx:Tx,req:Request,actor:AuthUser,s:Submission){
 const previous=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),lt(schema.reviewAssignments.version,s.currentVersion))).orderBy(desc(schema.reviewAssignments.version));
 const version=previous[0]?.version;if(!version)return 0;
 const candidates=previous.filter(a=>a.version===version&&(["submitted","accepted"].includes(a.status)&&!a.reassignmentReason||a.status==="cancelled"&&a.reassignmentReason==="round_closed_for_revision"));
 let invited=0;
 for(const candidate of candidates){
  const reviewer=await eligibleResearchReviewer(tx,candidate.reviewerId,s,s.currentVersion,candidate.slot);if(!reviewer)continue;
  const dueAt=new Date(Date.now()+(await researchSettings(tx)).settings.reviewDueDays*86400000);
  const [assignment]=await tx.insert(schema.reviewAssignments).values({submissionId:s.id,reviewerId:reviewer.id,slot:candidate.slot,version:s.currentVersion,invitedBy:s.editorId,dueAt}).onConflictDoNothing().returning();
  if(!assignment)continue;
  invited++;
  await notify(tx,{userId:reviewer.id,kind:"review_invite",template:{key:"revised_ready",variables:{refId:s.code,round:String(s.currentVersion)}},category:"reviews",title:`Revised manuscript: ${s.code}`,body:`A revised manuscript is ready. Respond to this review invitation within five days. The deadline is ${dueAt.toISOString().slice(0,10)}. Your previous review and the anonymous response are in the workspace.`,href:`/portal/reviews/${assignment.id}`,permission:"research.review",reviewId:assignment.id,dedupeKey:`invite:${assignment.id}:${assignment.createdAt.toISOString()}`});
 }
 await tx.insert(schema.submissionEvents).values({submissionId:s.id,kind:"review_round_created",note:invited>=MIN_RESEARCH_REVIEWS?"Previous eligible reviewers were invited for the new round.":"Additional eligible reviewers are required before this round can open.",visibleToAuthor:false});
 await audit(req,actor,"research.round_created",{type:"submission",id:s.id},undefined,{version:s.currentVersion,invited},tx);
 return invited;
}
