import {and,asc,desc,eq,gte,isNull,sql} from 'drizzle-orm';
import {alias} from 'drizzle-orm/pg-core';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {conflict,notFound} from './http';
import {lockedSettingsUser} from './platform-settings';
import {canResolveExpiredMail,mailFailureRevision,RESOLVED_MAIL_PREDICATE} from './mail-failure-state';
import type {AuthUser} from './session';

export const ResolveExpiredMail=z.object({revision:z.string().regex(/^[a-f0-9]{64}$/),reason:z.string().trim().min(20).max(1000),confirm:z.literal('RESOLVE_EXPIRED')}).strict();
export const MailFailureQuery=z.object({view:z.enum(['pending','resolved']).default('pending'),page:z.coerce.number().int().min(1).max(100000).default(1)});
const resolvedMailSql=()=>sql<boolean>`(${sql.raw(RESOLVED_MAIL_PREDICATE)})`;
export async function mailFailureReview({view,page}:z.infer<typeof MailFailureQuery>){
 const m=alias(schema.emailOutbox,'m'),limit=25;
 const where=and(isNull(m.sentAt),gte(m.attempts,8),view==='resolved'?resolvedMailSql():sql`not ${resolvedMailSql()}`);
 const [rows,counts]=await Promise.all([
  db.select({record:m}).from(m).where(where).orderBy(view==='resolved'?desc(m.createdAt):asc(m.createdAt),asc(m.id)).limit(limit).offset((page-1)*limit),
  db.select({total:sql<number>`count(*)::int`}).from(m).where(where),
 ]);
 // No recipients, subjects, bodies, links, provider identifiers or raw errors leave this review.
 return {items:rows.map(({record:r})=>({id:r.id,kind:r.kind,state:r.deliveryState,attempts:r.attempts,createdAt:r.createdAt.toISOString(),resolved:view==='resolved',eligible:canResolveExpiredMail(r),revision:mailFailureRevision(r)})),page,total:counts[0].total,pageCount:Math.max(1,Math.ceil(counts[0].total/limit)),view,checkedAt:new Date().toISOString()};
}
export async function resolveExpiredMail(req:Request,actor:AuthUser,id:string,input:z.infer<typeof ResolveExpiredMail>){
 return db.transaction(async tx=>{
  const user=await lockedSettingsUser(tx,actor);
  const [row]=await tx.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.id,id)).for('update');
  if(!row)throw notFound('This outbox record is no longer available. Refresh the review.');
  if(mailFailureRevision(row)!==input.revision)throw conflict('This delivery record changed. Close this dialog and refresh before reviewing it.');
  if(!canResolveExpiredMail(row))throw conflict('Only an expired, unsent failure with no provider acceptance can be resolved here.');
  const prior=await tx.execute(sql`select 1 from email_outbox m where m.id=${id} and ${resolvedMailSql()} limit 1`);
  if(prior.rows.length)return {ok:true,resolved:true,alreadyResolved:true};
  await audit(req,user,'mail.failure_resolved',{type:'email_outbox',id},undefined,{attempts:row.attempts,state:row.deliveryState,kind:row.kind,disposition:'expired_not_sent',reason:input.reason},tx);
  return {ok:true,resolved:true,alreadyResolved:false};
 });
}
