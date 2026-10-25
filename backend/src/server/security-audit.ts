import { eq, lte, sql } from 'drizzle-orm';
import { db, schema } from '@/db/client';
import { auditValues, type AuditInput } from './audit';
import { signValue } from './crypto';
import { HttpError } from './http';
import { getUser } from './session';
const WINDOW=15*60_000;
/** Group repeated failures; never retain query strings, bodies, credentials or attempted email addresses. */
export async function recordSecurityFailure(req:Request,error:unknown){
 if(!(error instanceof HttpError))return;
 const path=new URL(req.url).pathname;
 const action=error.status===429?'security.rate_limited':error.field==='challengeToken'&&error.code!=='challenge_required'?'security.verification_failed':error.status===403&&/^\/v1\/(admin|cms)(\/|$)/.test(path)?'security.permission_denied':error.code==='mfa_invalid'?'auth.otp_failed':null;
 if(!action)return;
 const user=await getUser(req),at=new Date(),end=new Date((Math.floor(at.getTime()/WINDOW)+1)*WINDOW);
 const safePath=path.split('/').map(p=>/^[0-9a-f-]{36}$/i.test(p)||/^\d+$/.test(p)?':id':p.length>64?':value':p).join('/').slice(0,500);
 const event=await auditValues(req,{action,actorId:user?.id??null,actorEmail:user?.email??null,result:'failed',createdAt:at,after:{status:error.status,code:error.code,aggregation:'15-minute window'} });
 event.url=safePath;
 const key=signValue('audit-security',JSON.stringify([action,event.ip,user?.id||'',safePath,req.method,end.toISOString()]));
 await db.insert(schema.securityAuditBuckets).values({key,windowEndsAt:end,event:event as Record<string,unknown>,count:1,lastAt:at}).onConflictDoUpdate({target:schema.securityAuditBuckets.key,set:{count:sql`least(${schema.securityAuditBuckets.count}+1,2147483647)`,lastAt:at}});
}
/** Multiple workers cannot append the same bucket; no audit row is ever changed or purged. */
export async function flushSecurityAudit(now=new Date()){
 return db.transaction(async tx=>{
  const rows=await tx.select().from(schema.securityAuditBuckets).where(lte(schema.securityAuditBuckets.windowEndsAt,now)).orderBy(schema.securityAuditBuckets.windowEndsAt).limit(500).for('update',{skipLocked:true});
  for(const row of rows){
   const event=row.event as AuditInput;
   if(event.actorId){const [u]=await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.id,event.actorId));if(!u)event.actorId=null;}
   await tx.insert(schema.auditLog).values({...event,createdAt:new Date(event.createdAt as unknown as string),after:{...event.after as Record<string,unknown>,count:row.count,lastAt:row.lastAt.toISOString(),windowEndsAt:row.windowEndsAt.toISOString()}});
   await tx.delete(schema.securityAuditBuckets).where(eq(schema.securityAuditBuckets.key,row.key));
  }
  return rows.length;
 });
}
