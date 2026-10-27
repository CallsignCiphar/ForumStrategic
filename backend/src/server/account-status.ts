import {templateFields} from './email-templates';
import { appendAudit } from "@/server/audit";
import { and,eq,inArray,isNull } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { lockRoleManagement } from "./role-management";
import { targetUser } from "./guard";
import { clientIp,conflict,forbidden,notFound } from "./http";
import { deliverQueuedEmail } from "./mail";
import type {AccountTransaction} from "./account-security";
import type { AuthUser } from "./session";

import { accountIsAvailable } from "./account-state";
export const DEACTIVATION_REASONS={inactive:"Inactive",requested:"Requested by user",investigation:"Under investigation",other:"Other"} as const;
type AvailabilityInput={action:"deactivate"|"reactivate";version:number;reason:string;days?:number};
/** Shared atomic transition for single-account and reviewed bulk actions. */
export async function changeAccountAvailability(tx:AccountTransaction,req:Request,actor:AuthUser,id:string,input:AvailabilityInput){
  const current=await lockRoleManagement(tx,actor,"users.deactivate");
  await targetUser(current,id,false,tx);
  const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id)).for("update");
  if(!user)throw notFound();
  if(user.status==="banned")throw forbidden("A permanently restricted account cannot be reactivated here.");
  if(user.statusVersion!==input.version)throw conflict("This account changed in another session. Reload before continuing.");
  const deactivating=input.action==="deactivate";
  if(deactivating&&!accountIsAvailable(user)||!deactivating&&accountIsAvailable(user))throw conflict(deactivating?"This account is already deactivated.":"This account is already active.");
  const now=new Date(),until=deactivating&&input.days?new Date(now.getTime()+input.days*86400000):null;
  const [after]=await tx.update(schema.users).set({status:deactivating?"suspended":"active",statusReason:input.reason||null,suspendedUntil:until,statusVersion:user.statusVersion+1,statusChangedAt:now,statusChangedBy:current.id,failedLogins:0,loginFailureWindowAt:null,lockedUntil:null,updatedAt:now}).where(eq(schema.users.id,id)).returning();
  // Reactivation never restores an old session or a pending security challenge.
  await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,id),isNull(schema.sessions.revokedAt)));
  await tx.update(schema.authTokens).set({usedAt:now}).where(and(eq(schema.authTokens.userId,id),isNull(schema.authTokens.usedAt)));
  await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId,id));
  const open=await tx.select({id:schema.reviewAssignments.id,submissionId:schema.reviewAssignments.submissionId}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.reviewerId,id),inArray(schema.reviewAssignments.status,["invited","accepted"]))).for("update");
  if(deactivating){
    await tx.update(schema.reviewAssignments).set({reassignmentReason:"reviewer_deactivated"}).where(and(eq(schema.reviewAssignments.reviewerId,id),inArray(schema.reviewAssignments.status,["invited","accepted"])));
    for(const submissionId of new Set(open.map(r=>r.submissionId)))await tx.insert(schema.submissionEvents).values({submissionId,actorId:current.id,kind:"reviewer_unavailable",note:"An assigned reviewer’s account was deactivated. Check the assignment and arrange a replacement if needed.",visibleToAuthor:false});
  }else await tx.update(schema.reviewAssignments).set({reassignmentReason:null}).where(and(eq(schema.reviewAssignments.reviewerId,id),eq(schema.reviewAssignments.reassignmentReason,"reviewer_deactivated"),inArray(schema.reviewAssignments.status,["invited","accepted"])));
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:deactivating?"user.deactivated":"user.reactivated",targetType:"user",targetId:id,before:{status:user.status,version:user.statusVersion},after:{status:after.status,version:after.statusVersion,reason:input.reason,until,openReviews:open.length},ip:clientIp(req)},tx);
  const [mail]=await tx.insert(schema.emailOutbox).values({...templateFields({key:"account_status",variables:{firstName:user.name.split(" ")[0],status:deactivating?"deactivated":"reactivated",reasonLine:input.reason||""}}),to:user.email,kind:"account_status",subject:deactivating?"Your PSF account has been deactivated":"Your PSF account has been reactivated",body:`Hello ${user.name},\n\n${deactivating?"Your Pakistan Strategic Forum account has been deactivated"+(until?" until "+until.toISOString().slice(0,10):"")+". Your signed-in sessions have ended. Your published work remains available.":"Your Pakistan Strategic Forum account has been reactivated. Sign in again to access your workspace."}${input.reason?"\n\nReason: "+input.reason:""}\n\nIf you have questions, contact PSF through our website.`}).returning({id:schema.emailOutbox.id});
  return {status:after.status,version:after.statusVersion,openReviews:open.length,mailId:mail.id};
}
export async function setAccountAvailability(req:Request,actor:AuthUser,id:string,input:AvailabilityInput){
 const result=await db.transaction(tx=>changeAccountAvailability(tx,req,actor,id,input));
 await deliverQueuedEmail(result.mailId);
 return {ok:true,status:result.status,version:result.version,reviewsFlagged:input.action==="deactivate"?result.openReviews:0};
}
