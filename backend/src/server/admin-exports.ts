import {and,asc,desc,eq,lt,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {audit,appendAudit} from './audit';
import {requireUser,type AuthUser} from './session';
import {lockRoleManagement} from './role-management';
import {isSuperAdmin} from './publication-authors';
import {bad,conflict,forbidden,notFound,HttpError} from './http';
import {encrypt,decrypt,sha256} from './crypto';
import {limit} from './rate-limit';
import {userDirectory} from './user-listing';
import {logFilters,pktSeconds,requireLogUser,safeLogEntry} from './activity-log';
import {analyticsDay} from './analytics-privacy';
import {TABLE_MODULES} from '../../../shared/workspace-tables';
import {xlsxWorkbook} from './xlsx';

type Kind='USERS'|'ACTIVITY_LOGS';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Job=typeof schema.adminExportJobs.$inferSelect;
const j=schema.adminExportJobs,DAY=86400000;
export const AdminExportRequest=z.object({requestId:z.uuid(),kind:z.enum(['USERS','ACTIVITY_LOGS']),query:z.string().max(8000).default(''),scope:z.enum(['all','selected']).default('all'),selected:z.array(z.uuid()).max(100).default([])}).strict().superRefine((v,c)=>{if(v.scope==='selected'?(v.kind!=='USERS'||!v.selected.length||new Set(v.selected).size!==v.selected.length):v.selected.length>0)c.addIssue({code:'custom',path:['selected'],message:'Choose unique users for a selected export, or export all matching records.'});});
type Input=z.infer<typeof AdminExportRequest>;
type Principal={id:string;sessionId:string;requestIp:string};
type Snapshot={id:string;kind:Kind;owner:string;principal:Principal;capturedAt:string;headings?:string[];rows?:unknown[][]};
const safeView=(row:Job)=>({id:row.id,kind:row.kind,state:row.state==='ready'&&row.expiresAt&&row.expiresAt<=new Date()?'expired':row.state,createdAt:row.createdAt,startedAt:row.startedAt,readyAt:row.readyAt,expiresAt:row.expiresAt,rowCount:row.rowCount,fileBytes:row.fileBytes,error:row.error});
const names=new Intl.DisplayNames(['en'],{type:'region'});
const plainLabel=(value:string|null)=>value==='invite_revoked'?'Invitation revoked':(value||'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const countryLabel=(value:string|null|undefined)=>!value||value==='ZZ'||!(/^[A-Z]{2}$/).test(value)?'Not recorded':names.of(value)||value;
const stamp=(value:unknown)=>value?pktSeconds(new Date(value as string)):'';
function normalized(input:Input){
 const module=input.kind==='USERS'?'users':'logs',def=TABLE_MODULES[module],allowed=new Set([...def.filters,...def.transientFilters||[]]),p=new URLSearchParams();
 for(const [key,value] of new URLSearchParams(input.query)){if(['columns','view','page','pageSize','before'].includes(key))continue;if(!allowed.has(key))throw bad('This export filter is not supported.');if(value)p.append(key,value);}
 p.sort();return p;
}
const requestHash=(input:Input,query:URLSearchParams)=>sha256(JSON.stringify([input.kind,query.toString(),input.scope,[...input.selected].sort()]));
/** Preserve the existing directory route and its fresh-admin recheck; only its checked projection is copied. */
async function snapshotRows(req:Request,input:Input,query:URLSearchParams){
 if(input.kind==='USERS'){
  const result=await userDirectory(new Request(new URL('/v1/admin/users?'+query,req.url),{headers:req.headers}),true);
  if(result.users.length>5000)throw bad('More than 5,000 users match. Narrow your filters before exporting.');
  let rows=result.users;if(input.scope==='selected'){const selected=new Set(input.selected);rows=rows.filter(row=>selected.has(row.id));if(rows.length!==selected.size)throw conflict('The selected users changed or no longer match these filters. Refresh and select them again.');}
  const headings=['User ID','Name','Email','Username','Roles','Status','Deleted','Deleted at (PKT)','Joined (PKT)','Last active (PKT)','Published items','Pending items','Institution','Designation','Two-factor enabled','Public profile','Programme','Graduation status','Graduation year','Decision time (PKT)','Decided by','Decision reason'];
  const hasCountry=result.countries!==undefined,actor=await requireUser(req,'users.view'),hasWorkload=actor.permissions.has('research.assign')&&!actor.permissions.has('research.review');if(hasCountry)headings.push('Signup country');if(hasWorkload)headings.push('Open reviews','Completed reviews','Overdue reviews','Average review days');
  return {headings,rows:rows.map(row=>[row.id,row.name,row.email,row.slug,[...row.platformRoles.map(role=>role.name),...row.roles.filter(role=>role!=='reader').map(plainLabel)].join('; '),plainLabel(row.displayStatus),row.deletedAt?'Yes':'No',stamp(row.deletedAt),stamp(row.createdAt),stamp(row.lastActiveAt),row.published,row.pending,row.institution,row.designation,row.mfaEnabled?'Yes':'No',row.isPublic?'Shown':'Hidden',row.programme,plainLabel(row.graduationStatus),row.graduationYear,stamp(row.statusChangedAt),row.statusChangedByName,row.statusReason,...hasCountry?[countryLabel('signupCountry' in row?row.signupCountry:undefined)]:[],...hasWorkload?[row.reviewWorkload?.open??'',row.reviewWorkload?.completed??'',row.reviewWorkload?.overdue??'',row.reviewWorkload?.average_days??'']:[]])};
 }
 await requireLogUser(req,true);const {where}=logFilters(new Request(new URL('/v1/admin/activity-logs?'+query,req.url),{headers:req.headers}));
 const rows=await db.select().from(schema.auditLog).where(where).orderBy(desc(schema.auditLog.id)).limit(10001);
 await requireLogUser(req,true);if(rows.length>10000)throw bad('More than 10,000 activity records match. Narrow your date range or filters before exporting.');
 return {headings:['Log ID','Date and time (PKT)','Actor type','Actor ID','Actor name','Actor email','Roles at action','Action','Target type','Target ID','Target label','URL path','Method','IP','Country','City','Browser','OS','Device','Result','Before','After'],rows:rows.map(raw=>{const row=safeLogEntry(raw);return [row.logId,pktSeconds(row.createdAt),row.actorType,row.actorId,row.actorName,row.actorEmail,row.actorRoles?.map(role=>role.name).join('; '),row.actionLabel,row.targetType,row.targetId,row.targetLabel,row.url,row.method,row.ip,row.country,row.city,row.browser,row.os,row.device,row.result,JSON.stringify(row.before),JSON.stringify(row.after)];})};
}
async function authority(tx:Tx,actor:AuthUser,kind:Kind){
 const current=await lockRoleManagement(tx,actor,kind==='USERS'?'users.view':'logs.view');
 if(kind==='ACTIVITY_LOGS'&&(!isSuperAdmin(current)||!current.permissions.has('logs.export')))throw forbidden();
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,current.id));if(!user?.emailVerifiedAt)throw forbidden('Verify your account first.');
 return {actor:current,revision:sha256(JSON.stringify([user.email,user.statusVersion,user.passwordChangedAt,user.mfaEnabled,user.mfaResetRequired,user.mfaRequiredByAdmin,[...current.permissions].sort(),current.platformRoles.map(role=>role.id).sort()]))};
}
function openSnapshot(row:Job):Snapshot{
 if(!row.requestCipher)throw Error('No export context.');const value=JSON.parse(decrypt(row.requestCipher));
 if(value.id!==row.id||value.owner!==row.requestedBy||value.kind!==row.kind||value.principal?.id!==row.requestedBy||value.principal?.sessionId!==row.sessionId||typeof value.principal?.requestIp!=='string'||value.principal.requestIp.length>100)throw Error('Invalid export context.');return value;
}
async function originalAuthority(tx:Tx,row:Job,context:Snapshot){
 if(!row.sessionId)throw forbidden('The requesting session ended. Request a new export.');
 // lockRoleManagement reloads every field, session policy and current grant; these placeholders confer no authority.
 const actor:AuthUser={id:row.requestedBy,sessionId:row.sessionId,requestIp:context.principal.requestIp,adminRequest:true,email:'',name:'',status:'',emailVerified:false,mfaEnabled:false,mfaResetRequired:false,roles:[],permissions:new Set(),platformRoles:[],rank:0,mfaRequired:true,mfaPassed:false};
 const current=await authority(tx,actor,row.kind as Kind);if(current.revision!==row.identityRevision)throw forbidden('Your access changed. Request a new export.');return current.actor;
}
export async function requestAdminExport(req:Request,input:Input){
 const actor=await requireUser(req),query=normalized(input),digest=requestHash(input,query);
 const before=await db.transaction(async tx=>{const current=await authority(tx,actor,input.kind),[same]=await tx.select().from(j).where(eq(j.id,input.requestId));if(same){if(same.requestedBy!==actor.id)throw notFound();if(same.requestDigest!==digest)throw conflict('Use a new request ID when changing export filters.');return {existing:safeView(same),...current};}return current;});
 if('existing' in before)return before.existing;
 await limit('admin-export:'+actor.id,10,3600);
 const data=await snapshotRows(req,input,query),capturedAt=new Date().toISOString();
 const snapshot:Snapshot={id:input.requestId,kind:input.kind,owner:actor.id,principal:{id:actor.id,sessionId:actor.sessionId,requestIp:actor.requestIp||'unknown'},capturedAt,...data};
 const plain=JSON.stringify(snapshot);if(Buffer.byteLength(plain)>32*1024*1024)throw bad('This export is too large. Narrow your filters.');
 return db.transaction(async tx=>{
  const current=await authority(tx,actor,input.kind);if(current.revision!==before.revision)throw conflict('Your account access changed. Reload and request this export again.');
  const [same]=await tx.select().from(j).where(eq(j.id,input.requestId));if(same){if(same.requestedBy!==actor.id)throw notFound();if(same.requestDigest!==digest)throw conflict('The export request changed.');return safeView(same);}
  const [{count}]=await tx.select({count:sql<number>`count(*)::int`}).from(j).where(and(eq(j.requestedBy,actor.id),sql`${j.state} in ('queued','running')`));if(count>=3)throw conflict('Wait for your current exports to finish before requesting another.');
  const [{total}]=await tx.select({total:sql<number>`count(*)::int`}).from(j).where(sql`${j.state} in ('queued','running')`);if(total>=100)throw new HttpError(503,'export_busy','The export queue is busy. Please try again shortly.');
  const [row]=await tx.insert(j).values({id:input.requestId,kind:input.kind,requestedBy:actor.id,sessionId:actor.sessionId,identityRevision:current.revision,requestDigest:digest,requestCipher:encrypt(plain)}).returning();
  await audit(req,current.actor,'export.'+(input.kind==='USERS'?'users':'logs')+'_requested',{type:'export_job',id:row.id},undefined,{kind:input.kind,rowCount:data.rows.length,scope:input.scope,capturedAt},tx);return safeView(row);
 });
}
export async function adminExportList(req:Request){
 const actor=await requireUser(req),query=z.object({kind:z.enum(['USERS','ACTIVITY_LOGS'])}).strict().parse(Object.fromEntries(new URL(req.url).searchParams));
 return db.transaction(async tx=>{await authority(tx,actor,query.kind);return {items:(await tx.select().from(j).where(and(eq(j.requestedBy,actor.id),eq(j.kind,query.kind))).orderBy(desc(j.createdAt)).limit(10)).map(safeView)};});
}
export async function adminExportStatus(req:Request,id:string){
 const actor=await requireUser(req);z.uuid().parse(id);return db.transaction(async tx=>{const [row]=await tx.select().from(j).where(and(eq(j.id,id),eq(j.requestedBy,actor.id)));if(!row)throw notFound();await authority(tx,actor,row.kind as Kind);return safeView(row);});
}
export async function processAdminExports(max=2){let ready=0,failed=0,cancelled=0;
 for(let i=0;i<max;i++){
  const claimed=await db.transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
   const [row]=await tx.select().from(j).where(eq(j.state,'queued')).orderBy(asc(j.createdAt),j.id).limit(1).for('update',{skipLocked:true});if(!row)return null;
   await tx.update(j).set({state:'running',startedAt:new Date(),updatedAt:new Date()}).where(eq(j.id,row.id));return row;
  });if(!claimed)break;
  try{
   const context=openSnapshot(claimed);if(claimed.createdAt.getTime()<Date.now()-DAY)throw forbidden('The request expired.');
   try{await db.transaction(tx=>originalAuthority(tx,claimed,context));}catch{throw forbidden('Your access changed.');}
   if(!Array.isArray(context.headings)||!Array.isArray(context.rows))throw Error('No export snapshot.');
   const file=xlsxWorkbook(context.headings,context.rows,claimed.kind==='USERS'?'Users':'Activity log');
   if(file.length>32*1024*1024)throw Error('Export is too large.');
   await db.transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);const [row]=await tx.select().from(j).where(eq(j.id,claimed.id)).for('update');if(!row||row.state!=='running')throw forbidden('The export was cancelled.');
    await originalAuthority(tx,row,context);const now=new Date(),expiresAt=new Date(now.getTime()+DAY);
    await tx.update(j).set({state:'ready',payloadCipher:encrypt(JSON.stringify({id:row.id,owner:row.requestedBy,kind:row.kind,file:file.toString('base64')})),requestCipher:encrypt(JSON.stringify({...context,headings:undefined,rows:undefined})),rowCount:context.rows!.length,fileBytes:file.length,readyAt:now,expiresAt,error:null,updatedAt:now}).where(eq(j.id,row.id));
    await appendAudit(null,{actorType:'system',action:'export.ready',targetType:'export_job',targetId:row.id,after:{kind:row.kind,rowCount:context.rows!.length,expiresAt}},tx);
   });ready++;
  }catch(error){const access=error instanceof HttpError&&error.status===403;await db.update(j).set({state:access?'cancelled':'failed',requestCipher:null,payloadCipher:null,error:access?'Account access or the requesting session changed. Sign in and request a new export.':'This export could not be prepared. Request another export or narrow your filters.',updatedAt:new Date()}).where(and(eq(j.id,claimed.id),eq(j.state,'running')));if(access)cancelled++;else failed++;}
 }
 if(failed)throw Error('Staff export preparation failed.');
 return {ready,failed,cancelled};
}
export async function downloadAdminExport(req:Request,id:string){
 const actor=await requireUser(req);z.uuid().parse(id);
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const [row]=await tx.select().from(j).where(and(eq(j.id,id),eq(j.requestedBy,actor.id))).for('update');if(!row)throw notFound();await authority(tx,actor,row.kind as Kind);
  if(row.state!=='ready'||!row.expiresAt||row.expiresAt<=new Date()||!row.payloadCipher)throw new HttpError(410,'export_unavailable','This export is not ready or has expired. Request a new copy.');
  try{await originalAuthority(tx,row,openSnapshot(row));}catch{await tx.update(j).set({state:'cancelled',payloadCipher:null,requestCipher:null,error:'Account access or the requesting session changed.',updatedAt:new Date()}).where(eq(j.id,row.id));return null;}
  const payload=JSON.parse(decrypt(row.payloadCipher));if(payload.id!==row.id||payload.owner!==actor.id||payload.kind!==row.kind||typeof payload.file!=='string')throw new HttpError(503,'export_unavailable','This export could not be opened. Request a new copy.');
  const bytes=Buffer.from(payload.file,'base64');if(bytes.length!==row.fileBytes||bytes.length>32*1024*1024)throw new HttpError(503,'export_unavailable','This export could not be opened. Request a new copy.');
  await audit(req,actor,'export.'+(row.kind==='USERS'?'users':'logs')+'_downloaded',{type:'export_job',id:row.id},undefined,{kind:row.kind,rowCount:row.rowCount},tx);return {bytes,filename:'psf-'+(row.kind==='USERS'?'users':'activity-log')+'-'+analyticsDay(row.readyAt!)+'.xlsx'};
 });
 if(!result)throw new HttpError(410,'export_unavailable','Account access changed. Request a new export.');
 return new Response(new Uint8Array(result.bytes),{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="'+result.filename+'"','Content-Length':String(result.bytes.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
}
export async function expireAdminExports(){
 const expired=await db.update(j).set({state:'expired',payloadCipher:null,requestCipher:null,error:null,updatedAt:new Date()}).where(sql`(${j.state}='ready' and ${j.expiresAt}<=now()) or (${j.state} in ('queued','running') and ${j.createdAt}<now()-interval '1 day')`).returning({id:j.id});
 const stalled=await db.update(j).set({state:'failed',payloadCipher:null,requestCipher:null,error:'The preparation was interrupted. Request a new export.',updatedAt:new Date()}).where(and(eq(j.state,'running'),lt(j.startedAt,new Date(Date.now()-10*60000)))).returning({id:j.id});
 const removed=await db.delete(j).where(lt(j.createdAt,new Date(Date.now()-90*DAY))).returning({id:j.id});return {expired:expired.length,stalled:stalled.length,removed:removed.length};
}
