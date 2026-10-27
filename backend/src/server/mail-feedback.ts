import {Webhook} from 'svix';
import {z} from 'zod';
import {and,desc,eq,lt,or,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {sha256,signValue} from './crypto';
import {bad,conflict,HttpError} from './http';

const MAX_BYTES=65536,DAY=86400000;
const Envelope=z.object({type:z.string().min(1).max(80),created_at:z.iso.datetime({offset:true}),data:z.unknown()});
const EmailEvent=z.object({email_id:z.string().min(1).max(200),to:z.array(z.email().max(254)).min(1).max(50),bounce:z.object({type:z.string().max(80)}).optional(),tags:z.record(z.string(),z.string()).optional()});
const SuppressionEvent=z.object({email:z.email().max(254),origin:z.string().max(50).optional()});
const STATES:Record<string,string>={'email.sent':'accepted','email.delivered':'delivered','email.delivery_delayed':'delayed','email.failed':'failed','email.bounced':'bounced','email.complained':'complained','email.suppressed':'suppressed'};
const RANK:Record<string,number>={queued:0,accepted:1,delayed:2,delivered:3,failed:4,bounced:5,suppressed:6,complained:7};
export const mailboxHash=(email:string)=>signValue('mail-suppression-v1',email.trim().toLowerCase());
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function emailSuppression(email:string,tx:Pick<typeof db,'select'>=db){const [row]=await tx.select().from(schema.emailSuppressions).where(and(eq(schema.emailSuppressions.emailHash,mailboxHash(email)),eq(schema.emailSuppressions.active,true)));return row??null;}

/** Verify exact bytes with the provider's library before parsing or writing anything. */
export async function receiveResendWebhook(req:Request){
 const secret=process.env.RESEND_WEBHOOK_SECRET;
 if(!secret)throw new HttpError(503,'email_feedback_unavailable','Email feedback is not configured.');
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))throw new HttpError(415,'unsupported_media','Expected a JSON event.');
 if(Number(req.headers.get('content-length')||0)>MAX_BYTES)throw new HttpError(413,'too_large','Event is too large.');
 const id=req.headers.get('svix-id')||'',timestamp=req.headers.get('svix-timestamp')||'',signature=req.headers.get('svix-signature')||'';
 if(!/^[A-Za-z0-9_-]{1,200}$/.test(id)||!/^\d{10}$/.test(timestamp)||signature.length>2048)throw new HttpError(400,'invalid_signature','Invalid event signature.');
 const reader=req.body?.getReader();if(!reader)throw bad('Missing event body.');
 let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw new HttpError(413,'too_large','Event is too large.');}chunks.push(value);}}finally{reader.releaseLock();}
 const raw=Buffer.concat(chunks);
 try{new Webhook(secret).verify(raw,{'svix-id':id,'svix-timestamp':timestamp,'svix-signature':signature});}catch{throw new HttpError(400,'invalid_signature','Invalid event signature.');}
 let value:unknown;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{throw bad('Invalid event JSON.');}
 const event=Envelope.parse(value),occurredAt=new Date(event.created_at),now=Date.now();
 if(occurredAt.getTime()>now+5*60000)throw bad('The event date is in the future.');
 // Tracking/inbound events are deliberately neither stored nor acted on.
 if(!Object.hasOwn(STATES,event.type)&&!['suppression.added','suppression.removed'].includes(event.type))return {received:true,ignored:true};
 if(occurredAt.getTime()<now-90*DAY)return {received:true,ignored:true};
 const mailEvent=event.type.startsWith('email.')?EmailEvent.parse(event.data):null;
 const suppressionEvent=mailEvent?null:SuppressionEvent.parse(event.data);
 const payloadHash=sha256(raw.toString('utf8'));
 return db.transaction(async tx=>{
  // One transaction for idempotent receipt, outbox status and current-address flags.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-mail-feedback'))`);
  const [prior]=await tx.select().from(schema.emailLog).where(eq(schema.emailLog.eventId,id));
  if(prior){if(prior.payloadHash!==payloadHash)throw conflict('The event identifier was already used.');return {received:true,duplicate:true};}
  const tag=mailEvent?.tags?.psf_outbox_id;
  const tagged=tag&&z.uuid().safeParse(tag).success?tag:null;
  const [mail]=mailEvent?await tx.select().from(schema.emailOutbox).where(or(eq(schema.emailOutbox.providerId,mailEvent.email_id),tagged?and(eq(schema.emailOutbox.id,tagged),eq(schema.emailOutbox.provider,'resend')):undefined)).limit(1).for('update'):[];
  const matched=mail&&mailEvent!.to.some(to=>to.toLowerCase()===mail.to.toLowerCase())?mail:null;
  const addresses:string[]=[];
  if(matched)addresses.push(matched.to.toLowerCase());
  else if(suppressionEvent){
   const address=suppressionEvent.email.toLowerCase(),hash=mailboxHash(address);
   const [known]=await tx.execute(sql`select 1 from users where email=${address} union all select 1 from email_outbox where lower("to")=${address} union all select 1 from email_suppressions where email_hash=${hash} limit 1`).then(r=>r.rows);
   if(known)addresses.push(address);
  }
  await tx.insert(schema.emailLog).values({eventId:id,payloadHash,type:event.type,providerId:mailEvent?.email_id??null,mailId:matched?.id??null,recipientHashes:addresses.map(mailboxHash),occurredAt});
  if(matched&&mailEvent){
   // A late accepted/delivered event must never erase a bounce or complaint.
   const next=event.type==='email.bounced'&&mailEvent.bounce?.type&&mailEvent.bounce.type!=='Permanent'?'delayed':STATES[event.type],current=matched.deliveryState;
   if((RANK[next]??0)>(RANK[current]??0)){
    await tx.update(schema.emailOutbox).set({deliveryState:next,...next==='delivered'?{deliveredAt:occurredAt}:{},...['failed','bounced','complained','suppressed'].includes(next)?{lastError:'Provider reported '+next+'.'}:{}}).where(eq(schema.emailOutbox.id,matched.id));
    if(matched.kind.startsWith('inbox_'))await updateInboxFeedback(tx,matched.id,next);
   }
  }
  let active:boolean|null=null,reason='provider';
  if(event.type==='email.complained'){active=true;reason='complaint';}
  if(event.type==='email.bounced'&&(!mailEvent?.bounce?.type||mailEvent.bounce.type==='Permanent')){active=true;reason='hard_bounce';}
  if(event.type==='email.suppressed'){active=true;reason='provider';}
  if(event.type==='suppression.added'){active=true;reason=suppressionEvent?.origin==='bounce'?'hard_bounce':suppressionEvent?.origin==='complaint'?'complaint':'provider';}
  if(event.type==='suppression.removed'){active=false;reason='provider_removed';}
  if(active!==null)for(const address of addresses)await applySuppression(tx,address,active,reason,occurredAt);
  return {received:true};
 });
}
async function applySuppression(tx:Tx,address:string,active:boolean,reason:string,eventAt:Date){
 const hash=mailboxHash(address),[prior]=await tx.select().from(schema.emailSuppressions).where(eq(schema.emailSuppressions.emailHash,hash)).for('update');
 // A removal of the same timestamp never wins over a block; out-of-order events cannot resurrect old state.
 if(prior&&(prior.eventAt>eventAt||(prior.eventAt.getTime()===eventAt.getTime()&&prior.active&&!active)))return;
 await tx.insert(schema.emailSuppressions).values({emailHash:hash,active,reason,eventAt}).onConflictDoUpdate({target:schema.emailSuppressions.emailHash,set:{active,reason,eventAt,updatedAt:new Date()}});
 await tx.update(schema.users).set({emailSuppressedAt:active?eventAt:null,emailDeliveryIssue:active?reason:null}).where(eq(schema.users.email,address));
}
async function updateInboxFeedback(tx:Tx,mailId:string,state:string){
 const accepted=['accepted','delayed','delivered'].includes(state),shown=state==='accepted'?'sent':state;
 if(accepted&&state!=='delivered')return;
 await tx.update(schema.inboxEntries).set({deliveryState:shown}).where(eq(schema.inboxEntries.mailId,mailId));
 await tx.update(schema.inboxThreads).set({acknowledgementState:shown}).where(eq(schema.inboxThreads.acknowledgementId,mailId));
}
export async function purgeEmailFeedback(){return (await db.delete(schema.emailLog).where(lt(schema.emailLog.receivedAt,new Date(Date.now()-90*DAY))).returning({id:schema.emailLog.eventId})).length;}
export async function deliverySummary(tx:Pick<typeof db,'select'|'execute'>=db){
 const counts=(await tx.execute<{state:string;count:number}>(sql`select delivery_state state,count(*)::int count from email_outbox where created_at>now()-interval '7 days' group by delivery_state`)).rows;
 const recent=await tx.select({id:schema.emailOutbox.id,to:schema.emailOutbox.to,kind:schema.emailOutbox.kind,state:schema.emailOutbox.deliveryState,createdAt:schema.emailOutbox.createdAt,sentAt:schema.emailOutbox.sentAt,deliveredAt:schema.emailOutbox.deliveredAt,attempts:schema.emailOutbox.attempts}).from(schema.emailOutbox).orderBy(desc(schema.emailOutbox.createdAt)).limit(30);
 return {windowDays:7,counts,recent,webhookConfigured:!!process.env.RESEND_WEBHOOK_SECRET};
}
