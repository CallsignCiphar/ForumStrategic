import {researchEnabled} from "./research-module";
import {notify,notifyStaff} from "./notifications";
import { and,asc,eq,inArray,isNull,lte,or,sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import {eligibleResearchReviewer} from "./research-reviewers";
import {completeResearchRound} from "./research-rounds";
import { audit } from "./audit";
import { conflict } from "./http";
import type { AuthUser } from "./session";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Assignment=typeof schema.reviewAssignments.$inferSelect;
type Submission=typeof schema.submissions.$inferSelect;
const day=86400000;

export async function reviewerStillEligible(tx:Tx,a:Assignment,s:Submission){
 return eligibleResearchReviewer(tx,a.reviewerId,s,a.version,a.slot);
}
export async function queueReviewReminder(tx:Tx,req:Request,a:Assignment,s:Submission,actor:AuthUser|null,now=new Date(),key?:string){
 if(a.version!==s.currentVersion||!["submitted","desk_review","in_review"].includes(s.status)||!["invited","accepted"].includes(a.status))throw conflict("This assignment is no longer open.");
 if(a.status==="invited"&&a.createdAt.getTime()+5*day<=now.getTime())throw conflict("This invitation has expired. Invite the reviewer again if appropriate.");
 if(a.lastReminderAt&&now.getTime()-a.lastReminderAt.getTime()<day)throw conflict("A reminder was sent within the past 24 hours.");
 const reviewer=await reviewerStillEligible(tx,a,s);if(!reviewer)throw conflict("This reviewer is no longer eligible. Choose a replacement.");
 const due=a.dueAt?.toLocaleString("en-GB",{timeZone:"Asia/Karachi",dateStyle:"long",timeStyle:"short"});
 await notify(tx,{userId:reviewer.id,kind:"review_reminder",template:{key:"review_reminder",variables:{refId:s.code,dueDate:due||"See your review workspace",dueRelative:key?.replaceAll("_"," ")||"See your review workspace"}},category:"reviews",title:`Review reminder: ${s.code}`,body:`${a.status==="invited"?"Please respond to your review invitation.":"Your review is awaiting submission."}${due?` The due date is ${due} PKT.`:""}`,href:`/portal/reviews/${a.id}`,permission:"research.review",reviewId:a.id,urgent:key==="overdue",dedupeKey:`reminder:${a.id}:${a.createdAt.toISOString()}:${key||now.toISOString()}`});
 if(key==="overdue")await notifyStaff(tx,"research.assign",{kind:"review_overdue",category:"reviews",title:`${s.code}: Review overdue`,body:"An assigned review has passed its due date. Check the tracker and arrange a replacement if necessary.",href:`/admin/research/${s.id}`,dedupeKey:`overdue:${a.id}:${a.createdAt.toISOString()}`,urgent:true});
 await tx.update(schema.reviewAssignments).set({lastReminderAt:now,reminderKeys:key?[...a.reminderKeys,key]:a.reminderKeys}).where(eq(schema.reviewAssignments.id,a.id));
 await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:actor?.id,kind:"review_reminder_sent",visibleToAuthor:false});
 await audit(req,actor,"review.reminder_sent",{type:"review",id:a.id},undefined,{version:a.version,automatic:!!key},tx);
}
/** A bounded, idempotent worker. Expired assignments cannot retain access to the manuscript. */
export async function processResearchDeadlines(now=new Date()){
 if(!await researchEnabled())return {disabled:true};
 const a=schema.reviewAssignments,stamp=now.getTime();
 const s=schema.submissions;
 // Filter completed reminder milestones before LIMIT. Otherwise old overdue
 // assignments can permanently starve later reviews in the 200-row batch.
 const milestone=sql<string>`case when ${a.dueAt} <= ${new Date(stamp-day).toISOString()}::timestamptz then 'overdue' when ${a.dueAt} <= ${now.toISOString()}::timestamptz then 'due' when ${a.dueAt} <= ${new Date(stamp+2*day).toISOString()}::timestamptz then 'two_days' else 'seven_days' end`;
 const due=await db.select({id:a.id,submissionId:a.submissionId}).from(a).innerJoin(s,eq(a.submissionId,s.id)).where(and(
  eq(a.version,s.currentVersion),inArray(s.status,["submitted","desk_review","in_review"]),
  or(and(eq(a.status,"invited"),lte(a.createdAt,new Date(stamp-5*day))),and(eq(a.status,"accepted"),lte(a.dueAt,new Date(stamp+7*day)),
   or(isNull(a.lastReminderAt),lte(a.lastReminderAt,new Date(stamp-day))),sql`not (${milestone} = any(${a.reminderKeys}))`))
 )).orderBy(asc(a.dueAt),asc(a.id)).limit(200);
 let expired=0,reminded=0;
 for(const ref of due)await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,ref.submissionId)).for("update");
  const [review]=await tx.select().from(a).where(eq(a.id,ref.id)).for("update");
  if(!s||!review||review.version!==s.currentVersion||!["submitted","desk_review","in_review"].includes(s.status)||!["invited","accepted"].includes(review.status))return;
  const req=new Request("http://internal/research-deadlines");
  if(review.status==="invited"&&review.createdAt.getTime()+5*day<=stamp){
   await tx.update(a).set({status:"cancelled",reassignmentReason:"invitation_expired"}).where(eq(a.id,review.id));
   await tx.insert(schema.submissionEvents).values({submissionId:s.id,kind:"review_invitation_expired",visibleToAuthor:false});
   await audit(req,null,"review.invitation_expired",{type:"review",id:review.id},undefined,{version:review.version},tx);
   await notifyStaff(tx,"research.assign",{kind:"review_invitation_expired",category:"reviews",title:`${s.code}: Review invitation expired`,body:"A reviewer did not respond within five days. Check the updated review tracker for any remaining assignments.",href:`/admin/research/${s.id}`,dedupeKey:`expired:${review.id}:${review.createdAt.toISOString()}`,email:false});
   await completeResearchRound(tx,req,null,s);expired++;return;
  }
  if(!review.dueAt||review.lastReminderAt&&stamp-review.lastReminderAt.getTime()<day)return;
  if(!await reviewerStillEligible(tx,review,s)){
   await tx.update(a).set({status:"cancelled",reassignmentReason:"reviewer_unavailable"}).where(eq(a.id,review.id));
   await tx.insert(schema.submissionEvents).values({submissionId:s.id,kind:"reviewer_unavailable",visibleToAuthor:false});
   await notifyStaff(tx,"research.assign",{kind:"reviewer_unavailable",category:"reviews",title:`${s.code}: Reviewer unavailable`,body:"The reviewer no longer has access to this assignment. Check the updated tracker for any remaining assignments.",href:`/admin/research/${s.id}`,dedupeKey:`unavailable:${review.id}:${review.createdAt.toISOString()}`,email:false});
   await audit(req,null,"review.reviewer_unavailable",{type:"review",id:review.id},undefined,{version:review.version},tx);
   await completeResearchRound(tx,req,null,s);return;
  }
  const remaining=review.dueAt.getTime()-stamp,key=remaining<=-day?"overdue":remaining<=0?"due":remaining<=2*day?"two_days":"seven_days";
  if(review.reminderKeys.includes(key))return;
  await queueReviewReminder(tx,req,review,s,null,now,key);reminded++;
 });
 return {expired,reminded};
}
