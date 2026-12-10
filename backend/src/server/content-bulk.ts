import {eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bustLive} from '@/lib/live';
import {appendAudit} from './audit';
import {lockRoleManagement} from './role-management';
import {digest,roleOperation} from './role-assignments';
import {availabilityControls,managePublicationAvailabilityInTransaction} from './publication-availability';
import {requireContentAccess} from './content-management';
import {publicationContext,assertPublicationAccess} from './publication-access';
import {publicationActions,managePublicationInTransaction} from './publication-management';
import {deletionControls,manageContentDeletionInTransaction} from './content-deletion';
import {savePublicationDraftInTransaction,PublicationPatch} from './publication-editing';
import {canEditManuscript} from './manuscript-access';
import {editManuscriptInTransaction,ManuscriptEdit} from './manuscript-editing';
import {contentFamily,mayDecideOwn} from './submission-access';
import {assignHandlingEditor,assertCanHandleSubmission,type Sub} from './workflow';
import {accessFor} from './access';
import {accountIsAvailable} from './account-state';
import {targetUser} from './guard';
import {activeTopics} from './taxonomy';
import {revalidateSite} from './revalidate';
import {bad,conflict,forbidden,HttpError,notFound} from './http';
import type {AuthUser} from './session';
import type {Permission} from './permissions';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const Item=z.object({kind:z.enum(['publication','submission']),id:z.uuid(),version:z.number().int().positive()}).strict();
const base={family:z.enum(['articles','reports','editorial']),items:z.array(Item).min(1).max(100).refine(items=>new Set(items.map(i=>i.kind+':'+i.id)).size===items.length,'Select each record only once.')};
export const ContentBulkPreview=z.object({...base,action:z.enum(['unpublish','deactivate','delete','move','tag','assign_editor'])}).strict();
const command={...base,requestId:z.uuid(),revision:z.string().regex(/^[a-f0-9]{64}$/),reason:z.string().trim().min(5).max(1000)};
export const ContentBulkAction=z.discriminatedUnion('action',[
 z.object({...command,action:z.literal('unpublish')}).strict(),
 z.object({...command,action:z.literal('deactivate')}).strict(),
 z.object({...command,action:z.literal('delete')}).strict(),
 z.object({...command,action:z.literal('assign_editor'),editorId:z.uuid()}).strict(),
 z.object({...command,action:z.literal('move'),topic:z.string().min(1).max(80),subtopic:z.string().min(1).max(80).nullable()}).strict(),
 z.object({...command,action:z.literal('tag'),tag:z.string().trim().min(1).max(40)}).strict()
]);
type Preview=z.infer<typeof ContentBulkPreview>;
type Family='articles'|'reports';
const verb=(action:Preview['action'])=>action==='delete'?'delete':action==='unpublish'?'publish':action==='deactivate'?'deactivate':action==='assign_editor'?'decide':'edit_any';
const need=(family:Family,action:Preview['action']):Permission=>`${family}.${verb(action)}`;
// A mixed Articles and reports selection is locked on a family the actor may act on; every record is checked again below.
function permission(actor:AuthUser,input:Preview):Permission{return need(input.family!=='editorial'?input.family:(['articles','reports'] as const).find(f=>actor.permissions.has(need(f,input.action)))||'articles',input.action);}
async function eligibleEditor(tx:Tx,actor:AuthUser,families:Family[],id:string){
 const {user,roles}=await targetUser(actor,id,true,tx);
 const access=await accessFor(id,roles,tx);
 if(!accountIsAvailable(user)||!user.emailVerifiedAt||!user.mfaEnabled||user.mfaResetRequired||user.mfaRecoveryReceiptHash||user.passwordHash==='!invited'||access.permissions.has('research.review')||families.some(family=>!access.permissions.has(`${family}.view_all`)||!access.permissions.has(`${family}.decide`))){
  throw forbidden('Choose an active editor with access to this queue and completed two-factor setup.');
 }
 return {id:user.id,name:user.name,email:user.email};
}
async function editorOptions(tx:Tx,actor:AuthUser,families:Family[],submissions:Sub[]){
 // Scope the candidate scan to potential editors before checking current effective grants.
 const candidates=await tx.execute<{id:string}>(sql`select u.id from users u
  where (u.status='active' or u.status='suspended' and u.suspended_until<=now())
   and u.deleted_at is null and u.email_verified_at is not null and u.mfa_enabled
  and (exists(select 1 from user_roles ur where ur.user_id=u.id and ur.role in ('editor','moderator','admin','super_admin'))
   or exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=u.id
    and (r.key in ('editor','admin','super_admin') or ${sql.join(families.map(family=>sql`${family+'.decide'}=any(r.permissions)`),sql` or `)})))
  order by u.id=${actor.id}::uuid desc,lower(u.name),u.id`);
 const options=[];
 for(const candidate of candidates.rows){
  try{
   const editor=await eligibleEditor(tx,actor,families,candidate.id);
   for(const submission of submissions)assertCanHandleSubmission(editor,submission);
   options.push({id:editor.id,name:editor.name,self:editor.id===actor.id});
  }catch(error){if(!(error instanceof HttpError&&[403,404].includes(error.status)))throw error;}
 }
 return options;
}
async function inspect(tx:Tx,actor:AuthUser,input:Preview){
 const records=[],assignments:Sub[]=[],families=new Set<Family>();
 function allow(family:string){
  if(input.family!=='editorial'&&family!==input.family)throw forbidden('Select records from the current content family only.');
  if(family!=='articles'&&family!=='reports')throw forbidden('Select articles or reports only.');
  requireContentAccess(actor,family);if(!actor.permissions.has(need(family,input.action)))throw forbidden();families.add(family);
 }
 if(input.family!=='editorial')allow(input.family);
 for(const item of [...input.items].sort((a,b)=>(a.kind+a.id).localeCompare(b.kind+b.id))){
  if(item.kind==='publication'){
   if(input.action==='assign_editor')throw bad('Select only submitted manuscripts to assign an editor.');
   const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,item.id)).for('update');if(!post||post.purgedAt)throw notFound('A selected publication is unavailable.');
   const {submission,authors,family}=await publicationContext(tx,post);allow(family);
   if(post.version!==item.version)throw conflict('A selected publication changed. Refresh the list and review the selection again.');
   if(input.action==='delete'){if(!deletionControls(actor,post,submission||null,authors.map(a=>a.userId)).canDelete)throw forbidden('The selection includes a record you cannot delete.');}
   else if(input.action==='unpublish'){if(!publicationActions(actor,post,submission,authors).some(a=>a.action==='unpublish'))throw conflict('Select only live publications that you can independently unpublish.');}
   else if(input.action==='deactivate'){if(!availabilityControls(actor,post,{submission,authors,family}).canDeactivate)throw conflict('Select only live publications you can deactivate.');}
   else await assertPublicationAccess(tx,actor,post,'edit');
   records.push({...item,title:post.title,status:post.status,tags:post.tags,topic:post.topic,subtopic:post.subtopic,linkedVersion:submission?.editRevision||null,authorId:post.authorId,createdBy:post.createdBy,authors:authors.map(a=>[a.userId,a.removedAt]),details:submission?.details||null});
  }else{
   const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,item.id)).for('update');if(!s)throw notFound('A selected manuscript is unavailable.');allow(contentFamily(s.type));
   if(s.editRevision!==item.version)throw conflict('A selected manuscript changed. Refresh the list and review the selection again.');
   if(s.publishedPostId)throw conflict('Use the linked publication for scheduled or published work.');
   if(input.action==='unpublish'||input.action==='deactivate')throw bad('This action applies only to live publications.');
   if(input.action==='assign_editor'){
    assertCanHandleSubmission(actor,s,mayDecideOwn(actor,s.type));
    assignments.push(s);
   }else if(input.action==='delete'){if(!deletionControls(actor,null,s).canDelete)throw forbidden('The selection includes a manuscript you cannot delete.');}
   else if(!canEditManuscript(actor,s))throw forbidden('The selection includes a manuscript you cannot edit.');
   records.push({...item,title:s.title,status:s.status,tags:s.keywords,topic:s.areaTopic,subtopic:s.areaSub,authorId:s.authorId,editorId:s.editorId,details:s.details});
  }
 }
 return {records,assignments,families:[...families].sort(),revision:digest([input.family,input.action,records])};
}
export async function previewContentBulk(initial:AuthUser,input:Preview){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,permission(initial,input)),data=await inspect(tx,actor,input);
 return {revision:data.revision,records:data.records.map(({id,kind,title,status})=>({id,kind,title,status})),topics:input.action==='move'?await activeTopics(tx):[],editors:input.action==='assign_editor'?await editorOptions(tx,actor,data.families,data.assignments):[]};
});}
export async function executeContentBulk(req:Request,initial:AuthUser,input:z.infer<typeof ContentBulkAction>){
 const result=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,permission(initial,input));requireContentAccess(actor,input.family==='editorial'?permission(actor,input).split('.')[0] as Family:input.family);
  const inputDigest=digest(input),action='content.bulk_'+input.action,replay=await roleOperation(tx,actor,input.requestId,inputDigest,action);
  if(replay)return {...replay,replayed:true};
  const data=await inspect(tx,actor,input);if(data.revision!==input.revision)throw conflict('The selected records changed. Reload the selection review before continuing.');
  if(input.action==='assign_editor'){
   const editor=await eligibleEditor(tx,actor,data.families,input.editorId);
   for(const s of data.assignments)assertCanHandleSubmission(editor,s);
   for(const s of data.assignments)await assignHandlingEditor(tx,req,actor,s,editor);
  }else for(const record of data.records){
   if(input.action==='delete')await manageContentDeletionInTransaction(tx,req,actor,record.kind,record.id,{action:'delete',version:record.version,reason:input.reason});
   else if(input.action==='deactivate')await managePublicationAvailabilityInTransaction(tx,req,actor,record.id,{action:'deactivate',version:record.version,note:input.reason});
   else if(input.action==='unpublish')await managePublicationInTransaction(tx,req,actor,record.id,{action:'unpublish',version:record.version,note:input.reason});
   else{
    const tags=input.action==='tag'?[...record.tags]:undefined;
    if(input.action==='tag'&&tags&&!tags.some(t=>t.toLocaleLowerCase('en-GB')===input.tag.toLocaleLowerCase('en-GB')))tags.push(input.tag);
    if(record.kind==='publication')await savePublicationDraftInTransaction(tx,req,actor,record.id,PublicationPatch.parse({version:record.version,reason:input.reason,...input.action==='move'?{topic:input.topic,subtopic:input.subtopic}:{tags}}));
    else await editManuscriptInTransaction(tx,req,actor,record.id,ManuscriptEdit.parse({action:'save',editRevision:record.version,reason:input.reason,...input.action==='move'?{areaTopic:input.topic,areaSub:input.subtopic}:{keywords:tags}}));
   }
  }
  const result={ok:true,count:data.records.length,action:input.action,workingCopies:input.action==='move'||input.action==='tag'};
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action,targetType:'content_group',targetId:input.requestId,after:{requestId:input.requestId,inputDigest,result,items:input.items,reason:input.reason,...input.action==='assign_editor'?{editorId:input.editorId}:{}}},tx);return result;
 });
 if(input.action==='unpublish'||input.action==='delete'||input.action==='deactivate'){bustLive();await revalidateSite(['site','articles','reports','home','topics','research','atlas','coverage','search','authors','sitemap']);}
 return result;
}
