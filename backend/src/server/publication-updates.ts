import {requireResearchEnabled} from './research-module';
import {postFamily} from './publication-family';
import {createHash} from 'node:crypto';
import {and,asc,desc,eq,inArray,isNull,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement} from './role-management';
import {snapshotOf,type Post} from './publication-snapshots';
import {contentFamily,isCoauthor} from './submission-access';
import {assertPostPublishable,isSuperAdmin} from './publication-authors';
import {notify,notifyStaff} from './notifications';
import {presentFile,storePrivateFile} from './private-files';
import type {Permission} from './permissions';
import type {AuthUser} from './session';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader=Pick<typeof db,'select'>;
type Update=typeof schema.publicationUpdateRequests.$inferSelect;
const plain=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(s=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s),'Remove unsupported control characters.');
export const UpdateRequestInput=z.object({requestId:z.uuid(),version:z.number().int().positive(),changes:plain(10,5000),reason:plain(10,2000),attachmentId:z.uuid().nullable().default(null)}).strict();
export const UpdateDecisionInput=z.object({requestId:z.uuid(),actionId:z.uuid(),version:z.number().int().positive(),state:z.enum(['in_progress','resolved','declined']),message:plain(10,3000)}).strict();
const pending=(state:string)=>['open','in_progress'].includes(state);
const canonical=(v:unknown):unknown=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
/** Only approved public fields count. Saves, moderation and recovery cannot satisfy an update. */
export const publishedContentHash=(post:Post)=>hash({slug:post.slug,snapshot:post.live||snapshotOf(post),body:(post.live||snapshotOf(post)).doc?null:post.bodyHtml,corrections:post.corrections});
export const updateFamily=(p:Post)=>postFamily({...p,...p.live});
export const updatePermission=(family:string):Permission=>family==='research'?'research.final_decide':`${family}.edit_any` as Permission;
const live=(p:Post)=>p.active&&p.status==='published'&&!!p.publishedAt&&p.publishedAt<=new Date()&&!p.retraction&&!p.purgedAt;
export function canReadUpdateStaff(u:AuthUser,family:string){return !u.permissions.has('research.review')&&u.permissions.has(`${family}.view_all` as Permission)&&(family!=='research'||u.permissions.has('research.see_identities'));}

async function context(reader:Reader,u:AuthUser,id:string,mode:'author'|'admin',post?:Post){
 const p=post||(await reader.select().from(schema.posts).where(eq(schema.posts.id,id)))[0];
 if(!p||p.purgedAt||p.status==='removed_ban'&&!isSuperAdmin(u))throw notFound('Publication not found.');
 const family=updateFamily(p);
 const linked=await reader.select().from(schema.submissions).where(eq(schema.submissions.publishedPostId,id));
 const authors=await reader.select().from(schema.postAuthors).where(eq(schema.postAuthors.postId,id));
 const owner=p.authorId===u.id&&!authors.some(a=>a.userId===u.id&&a.removedAt)||authors.some(a=>a.userId===u.id&&!a.removedAt)||linked.some(s=>s.authorId===u.id&&!authors.some(a=>a.userId===u.id&&a.removedAt));
 if(mode==='author'){if(!owner||p.status==='deleted'||p.deletedAt)throw notFound('Publication not found.');if(family==='research')await requireResearchEnabled(reader);}
 if(mode==='admin'&&!canReadUpdateStaff(u,family))throw forbidden('Your account cannot read update requests for this content family.');
 const independent=!owner&&p.createdBy!==u.id&&!linked.some(s=>isCoauthor(s.details,u.email,u.id)||family==='research'&&s.editorId===u.id);
 const canManage=mode==='admin'&&independent&&u.permissions.has(updatePermission(family))&&!['deleted','removed_ban'].includes(p.status)&&!p.retraction;
 return {p,family,linked,owner,canManage};
}
const authorHref=(p:Post)=>`/portal/publications/${p.id}/updates`;
const adminHref=(p:Post)=>`/admin/${updateFamily(p)}/published/${p.id}#update-requests`;

async function projection(tx:Reader,u:AuthUser,c:Awaited<ReturnType<typeof context>>,row:Update,mode:'author'|'admin'){
 const events=await tx.select({id:schema.publicationUpdateEvents.id,state:schema.publicationUpdateEvents.state,message:schema.publicationUpdateEvents.message,createdAt:schema.publicationUpdateEvents.createdAt}).from(schema.publicationUpdateEvents).where(eq(schema.publicationUpdateEvents.requestId,row.id)).orderBy(asc(schema.publicationUpdateEvents.createdAt),schema.publicationUpdateEvents.id);
 const [requester]=mode==='admin'&&row.requesterId?await tx.select({name:schema.users.name}).from(schema.users).where(eq(schema.users.id,row.requesterId)):[];
 return presentUpdate(u,c,row,mode,events,requester?.name);
}
type EventView=Pick<typeof schema.publicationUpdateEvents.$inferSelect,'id'|'state'|'message'|'createdAt'>;
function presentUpdate(u:AuthUser,c:Awaited<ReturnType<typeof context>>,row:Update,mode:'author'|'admin',events:EventView[],requester?:string){
 const canManage=c.canManage&&row.requesterId!==u.id&&pending(row.state);
 return {id:row.id,changes:row.changes,reason:row.reason,attachmentId:row.attachmentId,state:row.state,version:row.version,response:row.response,createdAt:row.createdAt,updatedAt:row.updatedAt,events,...mode==='admin'?{requester:requester||'Former account'}:{},canManage,canResolve:canManage&&live(c.p)&&publishedContentHash(c.p)!==row.publishedHash};
}
export async function listPublicationUpdates(actor:AuthUser,id:string,mode:'author'|'admin',params=new URLSearchParams()){
 const pageInput=z.coerce.number().int().min(1).max(100000).parse(params.get('page')||1);
 return db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,'account.self');
  const [p]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('share');
  const c=await context(tx,u,id,mode,p),r=schema.publicationUpdateRequests;
  const where=and(eq(r.postId,id),mode==='author'?eq(r.requesterId,u.id):undefined);
  const [{total}]=await tx.select({total:sql<number>`count(*)::int`}).from(r).where(where);
  const pageCount=Math.max(1,Math.ceil(total/20)),page=Math.min(pageInput,pageCount);
  const rows=await tx.select().from(r).where(where).orderBy(desc(r.createdAt),desc(r.id)).limit(20).offset((page-1)*20);
  const [open]=mode==='author'?await tx.select({id:r.id}).from(r).where(and(where,inArray(r.state,['open','in_progress']))).limit(1):[];
  const e=schema.publicationUpdateEvents,events=rows.length?await tx.select({id:e.id,requestId:e.requestId,state:e.state,message:e.message,createdAt:e.createdAt}).from(e).where(inArray(e.requestId,rows.map(r=>r.id))).orderBy(asc(e.createdAt),e.id):[];
  const userIds=[...new Set(rows.map(r=>r.requesterId).filter((id):id is string=>!!id))];
  const names=mode==='admin'&&userIds.length?await tx.select({id:schema.users.id,name:schema.users.name}).from(schema.users).where(inArray(schema.users.id,userIds)):[];
  return {publication:{id:c.p.id,title:c.p.live?.title||c.p.title,family:c.family,status:c.p.status,version:c.p.version,url:`/${c.family}/${c.p.slug}`,canRequest:mode==='author'&&u.emailVerified&&u.permissions.has((c.family+'.submit') as Permission)&&live(c.p)&&!open,unavailableReason:open?'Your existing request is still being reviewed.':!live(c.p)?'New requests are available while this item is live.':null},items:rows.map(row=>presentUpdate(u,c,row,mode,events.filter(e=>e.requestId===row.id).map(({requestId,...event})=>event),names.find(n=>n.id===row.requesterId)?.name)),total,page,pageCount};
 });
}

export async function createPublicationUpdate(req:Request,actor:AuthUser,id:string,input:z.infer<typeof UpdateRequestInput>){
 return db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,'account.self');
  const [p]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('update');
  const c=await context(tx,u,id,'author',p),r=schema.publicationUpdateRequests;
  if(!u.emailVerified||!u.permissions.has((c.family+'.submit') as Permission))throw forbidden('Verified contributor access is required to request an update.');
  const inputHash=hash(input),[existing]=await tx.select().from(r).where(eq(r.id,input.requestId));
  if(existing){if(existing.postId!==id||existing.requesterId!==u.id||existing.inputHash!==inputHash)throw conflict('This request identifier was already used. Reload before sending another request.');return {item:await projection(tx,u,c,existing,'author'),replayed:true};}
  if(!live(c.p))throw conflict('Only a live publication can receive a new update request.');
  if(c.p.version!==input.version)throw conflict('The publication changed. Reload it before requesting an update.');
  await assertPostPublishable(tx,c.p);
  const [open]=await tx.select({id:r.id}).from(r).where(and(eq(r.postId,id),eq(r.requesterId,u.id),inArray(r.state,['open','in_progress'])));
  if(open)throw conflict('You already have an open request for this publication. Wait for its editorial response.');
  if(input.attachmentId){
   const [file]=await tx.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,input.attachmentId)).for('share');
   if(!file||file.uploadedBy!==u.id||file.purpose!=='publication_update'||file.deletedAt||file.deleteAfter&&file.deleteAfter<=new Date())throw bad('Choose an attachment you uploaded for an update request.','attachmentId');
   if(file.status!=='ready')throw conflict(file.status==='rejected'?'Replace the rejected attachment.':'Wait for the attachment security check to finish.','attachmentId');
  }
  const [saved]=await tx.insert(r).values({id:input.requestId,postId:id,requesterId:u.id,changes:input.changes,reason:input.reason,attachmentId:input.attachmentId,inputHash,publishedHash:publishedContentHash(c.p)}).returning();
  await audit(req,u,'publication.update_requested',{type:'post',id},undefined,{requestId:saved.id,attachmentId:input.attachmentId,version:c.p.version},tx);
  await notifyStaff(tx,updatePermission(c.family),{kind:'publication_update_requested',category:'editorial',title:'A publication update needs review',body:'An author has requested a change to published content. Open the editorial record to read the request and supporting evidence.',href:adminHref(c.p),dedupeKey:`update-request:${saved.id}:created`,email:false});
  return {item:await projection(tx,u,c,saved,'author'),replayed:false};
 });
}

export async function decidePublicationUpdate(req:Request,actor:AuthUser,id:string,input:z.infer<typeof UpdateDecisionInput>){
 return db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,'account.self');
  const [p]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('update');
  const c=await context(tx,u,id,'admin',p),r=schema.publicationUpdateRequests,e=schema.publicationUpdateEvents;
  if(!c.canManage)throw forbidden('A separate editor with the appropriate permission must manage this request.');
  const [row]=await tx.select().from(r).where(and(eq(r.id,input.requestId),eq(r.postId,id))).for('update');
  if(!row)throw notFound('Update request not found.');
  if(row.requesterId===u.id)throw forbidden('You cannot decide your own update request.');
  const inputHash=hash(input),[receipt]=await tx.select().from(e).where(eq(e.id,input.actionId));
  if(receipt){if(receipt.requestId!==row.id||receipt.actorId!==u.id||receipt.inputHash!==inputHash)throw conflict('This action identifier was already used. Reload before continuing.');return {item:await projection(tx,u,c,row,'admin'),replayed:true};}
  if(row.version!==input.version)throw conflict('This request changed. Reload it before responding.');
  if(!pending(row.state))throw conflict('This request is already closed. Its recorded decision cannot be overwritten.');
  if(input.state==='in_progress'&&row.state!=='open')throw conflict('This request is already being reviewed.');
  const fingerprint=publishedContentHash(c.p);
  if(input.state==='resolved'){
   if(!live(c.p)||fingerprint===row.publishedHash)throw conflict('Publish the approved changes before resolving this request. Private saves and publication-status changes do not count.');
   await assertPostPublishable(tx,c.p);
  }
  const [saved]=await tx.update(r).set({state:input.state,response:input.message,version:row.version+1,updatedAt:new Date(),resolvedHash:input.state==='resolved'?fingerprint:null}).where(eq(r.id,row.id)).returning();
  await tx.insert(e).values({id:input.actionId,requestId:row.id,actorId:u.id,state:input.state,message:input.message,inputHash,version:saved.version});
  if(row.requesterId)await notify(tx,{userId:row.requesterId,kind:'publication_update_response',category:'submissions',title:input.state==='resolved'?'Your publication update is complete':input.state==='declined'?'An editor responded to your update request':'Your publication update is under review',body:input.message,href:authorHref(c.p),dedupeKey:`update-request:${row.id}:${saved.version}`});
  await audit(req,u,'publication.update_request_'+input.state,{type:'post',id},{requestId:row.id,state:row.state,version:row.version},{requestId:row.id,state:saved.state,version:saved.version},tx);
  return {item:await projection(tx,u,c,saved,'admin'),replayed:false};
 });
}

export async function uploadPublicationUpdateFile(req:Request,actor:AuthUser,id:string){
 async function check(){return db.transaction(async tx=>{const u=await lockRoleManagement(tx,actor,'account.self');const c=await context(tx,u,id,'author');if(!u.emailVerified||!u.permissions.has((c.family+'.submit') as Permission))throw forbidden('Verified contributor access is required to attach update evidence.');if(!live(c.p))throw conflict('Attachments are available while this publication is live.');await assertPostPublishable(tx,c.p);return u;});}
 const u=await check();let name:string;
 try{name=decodeURIComponent(req.headers.get('x-file-name')||'');}catch{throw bad('Invalid filename.');}
 name=name.replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,200);if(!name)throw bad('Choose a file.');
 const file=await storePrivateFile(req,u,'publication_update',name);
 try{const current=await check();await audit(req,current,'publication.update_attachment_uploaded',{type:'post',id},undefined,{fileId:file.id,bytes:file.bytes});return {file:presentFile(file,true)};}
 catch(error){await db.update(schema.privateFiles).set({deletedAt:new Date()}).where(eq(schema.privateFiles.id,file.id));throw error;}
}

/** These documents never enter manuscript/reviewer or general-library projections. */
export async function canReadUpdateAttachment(u:AuthUser,file:typeof schema.privateFiles.$inferSelect){
 const refs=await db.select().from(schema.publicationUpdateRequests).where(eq(schema.publicationUpdateRequests.attachmentId,file.id));
 if(!refs.length)return file.uploadedBy===u.id&&file.createdAt.getTime()>Date.now()-7*86400000;
 for(const ref of refs){
  try{const c=await context(db,u,ref.postId,ref.requesterId===u.id?'author':'admin');if(c.p.status==='removed_ban'&&!isSuperAdmin(u))continue;return true;}catch(error){if(!(error instanceof Error)||!('status' in error))throw error;}
 }
 return false;
}
