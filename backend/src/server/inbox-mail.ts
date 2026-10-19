import {and,eq,or,sql} from "drizzle-orm";
import {db,schema} from "@/db/client";
import {accessFor} from "./access";
import {accountIsAvailable} from "./account-state";
import type {Role} from "./permissions";
/** Queued correspondence may outlive permission changes or a spam decision. */
export async function resolveInboxEmail(mail:typeof schema.emailOutbox.$inferSelect){
 const [entry]=await db.select().from(schema.inboxEntries).where(eq(schema.inboxEntries.mailId,mail.id));
 const [thread]=await db.select().from(schema.inboxThreads).where(entry?eq(schema.inboxThreads.id,entry.threadId):eq(schema.inboxThreads.acknowledgementId,mail.id));
 if(!thread||thread.status==="spam")return null;
 if(entry){
  if(!entry.actorId)return null;
  const [actor]=await db.select().from(schema.users).where(eq(schema.users.id,entry.actorId));if(!actor||!accountIsAvailable(actor)||!actor.mfaEnabled)return null;
  const roles=await db.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,actor.id));
  const access=await accessFor(actor.id,["reader",...roles.map(r=>r.role)] as Role[]);
  if(!access.permissions.has("inbox.view")||!access.permissions.has("inbox.manage"))return null;
 }else if(mail.kind!=="inbox_acknowledgement")return null;
 return {to:thread.email,subject:mail.subject,body:mail.body};
}
/** Delivery states survive 90-day outbox cleanup without retaining provider error details. */
export async function recordInboxDelivery(mailId:string,state:"sent"|"failed"|"suppressed"){
 await db.transaction(async tx=>{
  const [entry]=await tx.select().from(schema.inboxEntries).where(eq(schema.inboxEntries.mailId,mailId));
  if(entry){
   await tx.update(schema.inboxEntries).set({deliveryState:state}).where(and(eq(schema.inboxEntries.id,entry.id),eq(schema.inboxEntries.deliveryState,"queued")));
   if(state==="sent"&&entry.threadVersion)await tx.update(schema.inboxThreads).set({status:"replied",version:sql`${schema.inboxThreads.version}+1`,updatedAt:new Date()}).where(and(eq(schema.inboxThreads.id,entry.threadId),eq(schema.inboxThreads.version,entry.threadVersion),or(eq(schema.inboxThreads.status,"new"),eq(schema.inboxThreads.status,"open"))));
  }else await tx.update(schema.inboxThreads).set({acknowledgementState:state}).where(and(eq(schema.inboxThreads.acknowledgementId,mailId),eq(schema.inboxThreads.acknowledgementState,"queued")));
 });
}

/** Recover a crash after provider confirmation but before thread-state bookkeeping. */
export async function reconcileInboxDelivery(limit=100){
 const rows=await db.select({id:schema.emailOutbox.id,sentAt:schema.emailOutbox.sentAt,providerId:schema.emailOutbox.providerId,attempts:schema.emailOutbox.attempts}).from(schema.emailOutbox).where(sql`(${schema.emailOutbox.sentAt} is not null or ${schema.emailOutbox.attempts}>=8) and (exists(select 1 from inbox_entries e where e.mail_id=${schema.emailOutbox.id} and e.delivery_state='queued') or exists(select 1 from inbox_threads t where t.acknowledgement_id=${schema.emailOutbox.id} and t.acknowledgement_state='queued'))`).limit(limit);
 for(const row of rows)await recordInboxDelivery(row.id,row.providerId==='suppressed'?'suppressed':row.sentAt?'sent':'failed');
 return rows.length;
}
