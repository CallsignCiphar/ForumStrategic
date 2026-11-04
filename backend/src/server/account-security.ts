import { accountIsAvailable } from "./account-state";
import {and,eq,inArray,isNull} from "drizzle-orm";
import { db, schema } from "@/db/client";
import {revokeTrustedDevices} from "./trusted-devices";
import { unauthorized } from "./http";
import type { AuthUser } from "./session";

export type AccountTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Recheck session and account after acquiring the account lock, before a security mutation. */
export async function lockAccount(tx: AccountTransaction, actor: AuthUser) {
  const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, actor.id)).for("update");
  const [session] = await tx.select().from(schema.sessions).where(eq(schema.sessions.id, actor.sessionId)).for("update");
  const now = new Date();
  if (!user || !accountIsAvailable(user) || !session || session.userId !== user.id || session.revokedAt || session.expiresAt <= now || session.idleExpiresAt <= now || user.mfaEnabled && !session.mfaPassed) {
    throw unauthorized("Your session has changed. Sign in again.");
  }
  return user;
}

/** Every access-ending transition revokes trust as well as ordinary sessions and links. */
export async function revokeAccountAccess(tx:AccountTransaction,userId:string){
 const now=new Date();
 await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,userId),isNull(schema.sessions.revokedAt)));
 await tx.update(schema.authTokens).set({usedAt:now}).where(and(eq(schema.authTokens.userId,userId),isNull(schema.authTokens.usedAt)));
 await tx.update(schema.userInvitations).set({revokedAt:now}).where(and(eq(schema.userInvitations.userId,userId),isNull(schema.userInvitations.usedAt),isNull(schema.userInvitations.revokedAt)));
 await tx.update(schema.users).set({mfaSecret:null}).where(and(eq(schema.users.id,userId),eq(schema.users.mfaEnabled,false)));
 await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId,userId));
 await tx.delete(schema.reauthentications).where(eq(schema.reauthentications.userId,userId));
 await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.userId,userId));
 await revokeTrustedDevices(tx,userId);
}
export async function reviewerAvailability(tx:AccountTransaction,userId:string,actorId:string,available:boolean){
 const where=and(eq(schema.reviewAssignments.reviewerId,userId),inArray(schema.reviewAssignments.status,['invited','accepted'])),open=await tx.select({id:schema.reviewAssignments.id,submissionId:schema.reviewAssignments.submissionId}).from(schema.reviewAssignments).where(where).for('update');
 if(available)await tx.update(schema.reviewAssignments).set({reassignmentReason:null}).where(and(where,eq(schema.reviewAssignments.reassignmentReason,'reviewer_deactivated')));
 else{
  await tx.update(schema.reviewAssignments).set({reassignmentReason:'reviewer_deactivated'}).where(where);
  for(const submissionId of new Set(open.map(row=>row.submissionId)))await tx.insert(schema.submissionEvents).values({submissionId,actorId,kind:'reviewer_unavailable',note:'An assigned reviewer is unavailable. Review this assignment and arrange a replacement if necessary.',visibleToAuthor:false});
 }
 return open;
}
