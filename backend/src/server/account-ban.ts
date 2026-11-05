import {templateFields} from './email-templates';
import { appendAudit } from "@/server/audit";
import { endFeaturedForPost } from "./featured-removal";
import { and, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { targetUser } from "./guard";
import { bad, clientIp, conflict, notFound } from "./http";
import { authorEmailKey, blockEmail } from "./email-blocklist";
import { indexPostAuthors } from "./publication-authors";
import { lockRoleManagement } from "./role-management";
import { deliverQueuedEmail } from "./mail";
import { revalidateSite } from "./revalidate";
import { safeEqual, signValue } from "./crypto";
import type { AuthUser } from "./session";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type User = typeof schema.users.$inferSelect;
export const BAN_REASONS = {fake_identity:"Fake identity",plagiarism:"Plagiarism",abuse:"Abuse or harassment",spam:"Spam",security:"Security threat",policy:"Policy violation",other:"Other"} as const;
export const BanInput = z.object({version:z.number().int().positive(),impactToken:z.string().min(10).max(100),confirmEmail:z.string().trim().max(254),reason:z.enum(["fake_identity","plagiarism","abuse","spam","security","policy","other"]),note:z.string().trim().max(1000).default(""),notify:z.boolean().default(false)}).superRefine((d,c)=>{if(d.reason==="other"&&d.note.length<10)c.addIssue({code:"custom",path:["note"],message:"Explain the reason in at least 10 characters."});});

async function banPlan(tx: Tx, user: User, persist: boolean) {
  const posts = await tx.select().from(schema.posts).where(or(isNotNull(schema.posts.authorId),isNotNull(schema.posts.publication))).orderBy(schema.posts.id);
  const hash = authorEmailKey(user.email);
  const affected: {post:typeof schema.posts.$inferSelect; positions:number[]; remove:boolean}[] = [];
  for (const post of posts) {
    const authors = await indexPostAuthors(tx,post,undefined,persist);
    const matches = authors.filter(a=>a.userId===user.id || a.emailHash===hash);
    if (!matches.length) continue;
    const positions = matches.map(a=>a.position);
    affected.push({post,positions,remove:!authors.some(a=>!positions.includes(a.position)&&!a.removedAt)});
  }
  const owned = await tx.select().from(schema.submissions).where(eq(schema.submissions.authorId,user.id)).orderBy(schema.submissions.id);
  const retainedLive = new Set(affected.filter(a=>!a.remove&&a.post.status==="published").map(a=>a.post.id));
  const removedPosts = affected.filter(a=>a.remove&&a.post.status!=="removed_ban");
  const linkedSubs=removedPosts.length?await tx.select().from(schema.submissions).where(inArray(schema.submissions.publishedPostId,removedPosts.map(p=>p.post.id))):[];
  const removedSubs = [...new Map([...owned,...linkedSubs].map(s=>[s.id,s])).values()].filter(s=>s.status!=="removed_ban" && !(s.status==="published"&&s.publishedPostId&&retainedLive.has(s.publishedPostId)));
  const linked = new Set(removedPosts.map(a=>a.post.id));
  const unpublished = removedSubs.filter(s=>!s.publishedPostId||!linked.has(s.publishedPostId));
  const gallery=await tx.select().from(schema.galleryPhotos).where(eq(schema.galleryPhotos.ownerId,user.id)).orderBy(schema.galleryPhotos.id);
  const removedGallery=gallery.filter(photo=>photo.status!=='removed_ban');
  const counts = {gallery:removedGallery.length,published:removedPosts.filter(a=>a.post.status==="published").length,inReview:unpublished.filter(s=>["submitted","desk_review","in_review","revisions_requested","returned_formatting","minor_edits","editor_decision","awaiting_approval","approved"].includes(s.status)).length,drafts:unpublished.filter(s=>s.status==="draft").length,coauthoredLive:affected.filter(a=>!a.remove&&a.post.status==="published").length,totalRemoved:removedPosts.length+unpublished.length+removedGallery.length};
  const fingerprint={user:user.id,version:user.statusVersion,gallery:removedGallery.map(photo=>[photo.id,photo.version,photo.status,photo.active]),posts:affected.map(a=>[a.post.id,a.post.version,a.post.status,a.positions,a.remove]),submissions:removedSubs.map(s=>[s.id,s.editRevision,s.status]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))};
  return {affected,removedSubs,removedPosts,removedGallery,counts,impactToken:signValue("ban-impact",JSON.stringify(fingerprint))};
}
export async function banImpact(actor:AuthUser,id:string) {
  return db.transaction(async tx=>{
    const current=await lockRoleManagement(tx,actor,"users.ban");
    const {user}=await targetUser(current,id,false,tx);
    if(user.status==="banned")throw conflict("This account is already permanently restricted.");
    const plan=await banPlan(tx,user,false);
    return {...plan.counts,version:user.statusVersion,impactToken:plan.impactToken};
  });
}

/** Caller holds the role-management lock. Application rejection shares these atomic effects. */
export async function permanentlyRestrictAccount(tx:Tx,req:Request,actor:AuthUser,id:string,input:{version:number;reason:string;impactToken?:string;notify?:boolean}) {
  await targetUser(actor,id,false,tx);
  const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id)).for("update");
  if(!user)throw notFound();
  if(user.status==="banned")throw conflict("This account is already permanently restricted.");
  if(user.statusVersion!==input.version)throw conflict("This account changed. Reload before continuing.");
  const plan=await banPlan(tx,user,true);
  if(input.impactToken&&!safeEqual(input.impactToken,plan.impactToken))throw conflict("The account’s content changed. Close this dialog and review the updated impact before confirming.");
  const now=new Date();
  await blockEmail(tx,user.email,input.reason,actor.id);
  await tx.update(schema.users).set({status:"banned",statusReason:input.reason,statusVersion:user.statusVersion+1,statusChangedAt:now,statusChangedBy:actor.id,banRemovedCount:plan.counts.totalRemoved,suspendedUntil:null,failedLogins:0,loginFailureWindowAt:null,lockedUntil:null,updatedAt:now}).where(eq(schema.users.id,id));
  await tx.update(schema.profiles).set({isPublic:false,updatedAt:now}).where(eq(schema.profiles.userId,id));
  await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,id),isNull(schema.sessions.revokedAt)));
  await tx.update(schema.authTokens).set({usedAt:now}).where(and(eq(schema.authTokens.userId,id),isNull(schema.authTokens.usedAt)));
  await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId,id));
  await tx.update(schema.userInvitations).set({revokedAt:now}).where(eq(schema.userInvitations.userId,id));
  for(const item of plan.affected){
    await tx.update(schema.postAuthors).set({removedAt:now,removedBy:actor.id}).where(and(eq(schema.postAuthors.postId,item.post.id),inArray(schema.postAuthors.position,item.positions)));
    if(item.remove)await endFeaturedForPost(tx,item.post.id);
    if(item.remove)await tx.update(schema.posts).set({status:"removed_ban",scheduledAt:null,moderationNote:input.reason,version:item.post.version+1,statusChangedBy:actor.id,statusChangedAt:now,updatedAt:now}).where(eq(schema.posts.id,item.post.id));
  }
  for(const photo of plan.removedGallery){await tx.update(schema.galleryPhotos).set({status:'removed_ban',active:false,featuredHome:false,approvedVersion:null,version:photo.version+1,updatedAt:now}).where(eq(schema.galleryPhotos.id,photo.id));await tx.insert(schema.galleryReviews).values({photoId:photo.id,actorId:actor.id,action:'removed_ban',version:photo.version+1,note:'Removed following a permanent account restriction.'});}
  const removedIds=plan.removedSubs.map(s=>s.id);
  for(const s of plan.removedSubs){
    await tx.update(schema.submissions).set({status:"removed_ban",editRevision:s.editRevision+1,updatedAt:now}).where(eq(schema.submissions.id,s.id));
    await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:actor.id,kind:"removed_ban",note:input.reason,visibleToAuthor:false});
  }
  const open=await tx.select().from(schema.reviewAssignments).where(and(inArray(schema.reviewAssignments.status,["invited","accepted"]),or(eq(schema.reviewAssignments.reviewerId,id),removedIds.length?inArray(schema.reviewAssignments.submissionId,removedIds):undefined))).for("update");
  for(const review of open)await tx.update(schema.reviewAssignments).set({status:"cancelled",reassignmentReason:removedIds.includes(review.submissionId)?"submission_removed":"reviewer_banned"}).where(eq(schema.reviewAssignments.id,review.id));
  for(const submissionId of new Set(open.filter(r=>!removedIds.includes(r.submissionId)).map(r=>r.submissionId)))await tx.insert(schema.submissionEvents).values({submissionId,actorId:actor.id,kind:"reviewer_unavailable",note:"An assigned reviewer’s account was permanently restricted. The assignment was cancelled and needs a replacement.",visibleToAuthor:false});
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:"user.banned",targetType:"user",targetId:id,before:{status:user.status,version:user.statusVersion},after:{status:"banned",version:user.statusVersion+1,reason:input.reason,...plan.counts,removedPostIds:plan.removedPosts.map(p=>p.post.id),removedSubmissionIds:removedIds,removedGalleryIds:plan.removedGallery.map(photo=>photo.id),coauthoredPostIds:plan.affected.filter(p=>!p.remove).map(p=>p.post.id),cancelledReviews:open.map(r=>r.id),notified:!!input.notify},ip:clientIp(req)},tx);
  let mailId:string|undefined;
  if(input.notify){const [mail]=await tx.insert(schema.emailOutbox).values({...templateFields({key:"account_status",variables:{firstName:user.name.split(" ")[0],status:"permanently restricted",reasonLine:input.reason}}),to:user.email,kind:"account_banned",subject:"Your PSF account has been permanently restricted",body:`Hello ${user.name},\n\nYour Pakistan Strategic Forum account has been permanently restricted and your signed-in sessions have ended.\n\nReason: ${input.reason}\n\nContact PSF through our website if you believe this decision was made in error.`}).returning({id:schema.emailOutbox.id});mailId=mail.id;}
  return {ok:true,version:user.statusVersion+1,...plan.counts,mailId};
}
export async function banAccount(req:Request,actor:AuthUser,id:string,input:z.infer<typeof BanInput>){
  const result=await db.transaction(async tx=>{
    const current=await lockRoleManagement(tx,actor,"users.ban");
    const {user}=await targetUser(current,id,false,tx);
    if(input.confirmEmail.trim().toLowerCase()!==user.email.toLowerCase())throw bad("Type the account’s exact email address to confirm.","confirmEmail");
    return permanentlyRestrictAccount(tx,req,current,id,{version:input.version,impactToken:input.impactToken,reason:BAN_REASONS[input.reason]+(input.note?": "+input.note:""),notify:input.notify});
  });
  bustLive();await revalidateSite(["articles","home","topics","research","atlas","newsroom","coverage","gallery","authors"]);
  if(result.mailId)await deliverQueuedEmail(result.mailId);
  const {mailId:_,...safe}=result;return safe;
}
