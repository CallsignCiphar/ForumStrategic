import {and,asc,desc,eq,lt,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {accessFor} from './access';
import {accountIsAvailable} from './account-state';
import {appendAudit,audit} from './audit';
import {encrypt,decrypt,randomToken,sha256,safeEqual} from './crypto';
import {forbidden,notFound,HttpError} from './http';
import {lockRoleManagement} from './role-management';
import {personalData} from './personal-data';
import {templateFields} from './email-templates';
import type {AuthUser} from './session';
import type {Role} from './permissions';

export const ExportRequest=z.object({requestId:z.uuid()}).strict();
export const ExportDownload=z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/)}).strict();
const s=schema,DAY=86400000;
const view=(r:typeof s.accountExports.$inferSelect)=>({id:r.id,state:r.state==='ready'&&r.expiresAt&&r.expiresAt<=new Date()?'expired':r.state,createdAt:r.createdAt,readyAt:r.readyAt,expiresAt:r.expiresAt,error:r.error});
/** Captures the security context relevant to a private snapshot, without storing credentials. */
async function identity(tx:Pick<typeof db,'select'>,id:string){
 const [u]=await tx.select().from(s.users).where(eq(s.users.id,id));
 if(!u||!accountIsAvailable(u)||!u.emailVerifiedAt||u.passwordHash==='!invited'||u.mfaRecoveryReceiptHash)return null;
 const legacy=await tx.select({role:s.userRoles.role}).from(s.userRoles).where(eq(s.userRoles.userId,id));
 const access=await accessFor(id,['reader',...legacy.map(r=>r.role)] as Role[],tx);
 if(access.mfaRequired&&!u.mfaEnabled)return null;
 const revision=sha256(JSON.stringify([u.email,u.statusVersion,u.passwordChangedAt,u.mfaEnabled,u.mfaResetRequired,u.mfaRequiredByAdmin,[...access.permissions].sort(),access.platformRoles.map(r=>r.id).sort()]));
 return {id,email:u.email,permissions:access.permissions,revision};
}
export async function requestExport(req:Request,actor:AuthUser,input:z.infer<typeof ExportRequest>){return db.transaction(async tx=>{
 const current=await lockRoleManagement(tx,actor,'account.self'),who=await identity(tx,current.id);
 if(!who)throw forbidden('Verify your account and complete its security setup before requesting an export.');
 const [same]=await tx.select().from(s.accountExports).where(eq(s.accountExports.id,input.requestId));
 if(same){if(same.userId!==current.id)throw notFound();return view(same);}
 const [open]=await tx.select().from(s.accountExports).where(and(eq(s.accountExports.userId,current.id),sql`(${s.accountExports.state}='queued' or (${s.accountExports.state}='ready' and ${s.accountExports.expiresAt}>now()))`,eq(s.accountExports.identityRevision,who.revision))).orderBy(desc(s.accountExports.createdAt)).limit(1);
 if(open)return view(open);
 const [row]=await tx.insert(s.accountExports).values({id:input.requestId,userId:who.id,identityRevision:who.revision}).returning();
 await audit(req,current,'user.data_export_requested',{type:'user',id:who.id},undefined,{exportId:row.id},tx);
 return view(row);
});}
export async function exportList(actor:AuthUser){return db.transaction(async tx=>{
 const current=await lockRoleManagement(tx,actor,'account.self'),who=await identity(tx,current.id);
 await tx.update(s.accountExports).set({state:'cancelled',payload:null,tokenHash:null,error:'Account access changed. Request a new export.'}).where(and(eq(s.accountExports.userId,current.id),sql`${s.accountExports.state} in ('queued','ready')`,sql`${s.accountExports.identityRevision} <> ${who?.revision||''}`));
 return {items:(await tx.select().from(s.accountExports).where(eq(s.accountExports.userId,current.id)).orderBy(desc(s.accountExports.createdAt)).limit(10)).map(view)};
});}
/** Each item is prepared atomically; a worker crash cannot publish a partial file or duplicate mail. */
export async function processAccountExports(max=5){let ready=0,cancelled=0,failed=0;
 for(let i=0;i<max;i++){
  let activeId:string|null=null;
  try{const outcome=await db.transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
   const [row]=await tx.select().from(s.accountExports).where(eq(s.accountExports.state,'queued')).orderBy(asc(s.accountExports.createdAt)).limit(1).for('update',{skipLocked:true});
   if(!row)return 'empty';activeId=row.id;
   const who=await identity(tx,row.userId);
   if(!who||who.revision!==row.identityRevision||row.createdAt.getTime()<Date.now()-DAY){await tx.update(s.accountExports).set({state:'cancelled',error:'Account access changed or the request expired. Sign in and request a new export.'}).where(eq(s.accountExports.id,row.id));return 'cancelled';}
   const data=JSON.stringify(await personalData(tx,who),null,2);
   if(Buffer.byteLength(data)>64*1024*1024)throw new Error('Export too large');
   const token=randomToken(),now=new Date(),expiry=new Date(now.getTime()+DAY),href=(process.env.SITE_URL||'https://www.forumstrategic.com').replace(/\/$/,'')+'/account-export/'+row.id+'#token='+token;
   const [mail]=await tx.insert(s.emailOutbox).values({recipientId:who.id,to:who.email,kind:'account_data_export',subject:'Your PSF data export is ready',body:`Your requested PSF account export is ready. Sign in to the same account to download it. This private link expires after 24 hours, at ${expiry.toISOString()}.\n\n${href}\n\nKeep the downloaded JSON file private. If you did not request this export, review your signed-in devices and contact PSF.`,...templateFields({key:'data_export'})}).returning({id:s.emailOutbox.id});
   await tx.update(s.accountExports).set({state:'ready',payload:encrypt(data),tokenHash:sha256(token),mailId:mail.id,readyAt:now,expiresAt:expiry,attempts:row.attempts+1,error:null}).where(eq(s.accountExports.id,row.id));
   await appendAudit(null,{actorType:'system',action:'user.data_export_ready',targetType:'user',targetId:who.id,after:{exportId:row.id,expiresAt:expiry}},tx);
   return 'ready';
  });if(outcome==='empty')break;if(outcome==='ready')ready++;else cancelled++;
  }catch{failed++;if(activeId)await db.update(s.accountExports).set({state:'failed',payload:null,tokenHash:null,error:'We could not prepare this export. Request it again or contact PSF.',attempts:sql`${s.accountExports.attempts}+1`}).where(and(eq(s.accountExports.id,activeId),eq(s.accountExports.state,'queued')));else throw new Error('Export worker unavailable');}
 }
 return {ready,cancelled,failed};
}
export async function downloadExport(req:Request,actor:AuthUser,id:string,token:string){return db.transaction(async tx=>{
 const current=await lockRoleManagement(tx,actor,'account.self');
 const [row]=await tx.select().from(s.accountExports).where(and(eq(s.accountExports.id,id),eq(s.accountExports.userId,current.id))).for('update');
 if(!row||!row.tokenHash||!safeEqual(row.tokenHash,sha256(token)))throw notFound('This export link is unavailable.');
 if(row.state!=='ready'||!row.expiresAt||row.expiresAt<=new Date()||!row.payload)throw new HttpError(410,'expired','This export has expired. Request a new copy in Account.');
 const who=await identity(tx,current.id);if(!who||who.revision!==row.identityRevision)throw new HttpError(410,'expired','Your account changed. Request a new export in Account.');
 const data=decrypt(row.payload);await audit(req,current,'user.data_exported',{type:'user',id:current.id},undefined,{exportId:row.id},tx);
 return {data,filename:'psf-my-data-'+row.readyAt!.toISOString().slice(0,10)+'.json'};
});}
/** Revalidate delayed delivery; never forward a snapshot link to a changed email/account. */
export async function resolveExportEmail(mail:typeof s.emailOutbox.$inferSelect){return db.transaction(async tx=>{
 await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
 const [row]=await tx.select().from(s.accountExports).where(eq(s.accountExports.mailId,mail.id));
 if(!row||row.state!=='ready'||!row.expiresAt||row.expiresAt<=new Date())return null;
 const who=await identity(tx,row.userId);if(!who||who.revision!==row.identityRevision||who.email!==mail.to)return null;
 return {to:who.email,subject:mail.subject,body:mail.body};
});}
export async function expireAccountExports(){
 const expired=await db.update(s.accountExports).set({state:'expired',payload:null,tokenHash:null}).where(and(eq(s.accountExports.state,'ready'),lt(s.accountExports.expiresAt,new Date()))).returning({id:s.accountExports.id});
 const removed=await db.delete(s.accountExports).where(lt(s.accountExports.createdAt,new Date(Date.now()-90*DAY))).returning({id:s.accountExports.id});
 return {expired:expired.length,removed:removed.length};
}
