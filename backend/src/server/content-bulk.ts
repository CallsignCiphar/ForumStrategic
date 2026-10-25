import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bustLive} from '@/lib/live';
import {appendAudit} from './audit';
import {lockRoleManagement} from './role-management';
import {digest,roleOperation} from './role-assignments';
import {requireContentAccess} from './content-management';
import {publicationContext,assertPublicationAccess} from './publication-access';
import {publicationActions,managePublicationInTransaction} from './publication-management';
import {deletionControls,manageContentDeletionInTransaction} from './content-deletion';
import {savePublicationDraftInTransaction,PublicationPatch} from './publication-editing';
import {canEditManuscript} from './manuscript-access';
import {editManuscriptInTransaction,ManuscriptEdit} from './manuscript-editing';
import {contentFamily} from './submission-access';
import {activeTopics} from './taxonomy';
import {revalidateSite} from './revalidate';
import {bad,conflict,forbidden,notFound} from './http';
import type {AuthUser} from './session';
import type {Permission} from './permissions';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const Item=z.object({kind:z.enum(['publication','submission']),id:z.uuid(),version:z.number().int().positive()}).strict();
const base={family:z.enum(['articles','reports']),items:z.array(Item).min(1).max(100).refine(items=>new Set(items.map(i=>i.kind+':'+i.id)).size===items.length,'Select each record only once.')};
export const ContentBulkPreview=z.object({...base,action:z.enum(['unpublish','delete','move','tag'])}).strict();
const command={...base,requestId:z.uuid(),revision:z.string().regex(/^[a-f0-9]{64}$/),reason:z.string().trim().min(10).max(1000)};
export const ContentBulkAction=z.discriminatedUnion('action',[
 z.object({...command,action:z.literal('unpublish')}).strict(),
 z.object({...command,action:z.literal('delete')}).strict(),
 z.object({...command,action:z.literal('move'),topic:z.string().min(1).max(80),subtopic:z.string().min(1).max(80).nullable()}).strict(),
 z.object({...command,action:z.literal('tag'),tag:z.string().trim().min(1).max(40)}).strict()
]);
type Preview=z.infer<typeof ContentBulkPreview>;
function permission(input:Preview):Permission{return `${input.family}.${input.action==='delete'?'delete':input.action==='unpublish'?'publish':'edit_any'}`;}
async function inspect(tx:Tx,actor:AuthUser,input:Preview){
 requireContentAccess(actor,input.family);if(!actor.permissions.has(permission(input)))throw forbidden();
 const records=[];
 for(const item of [...input.items].sort((a,b)=>(a.kind+a.id).localeCompare(b.kind+b.id))){
  if(item.kind==='publication'){
   const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,item.id)).for('update');if(!post||post.purgedAt)throw notFound('A selected publication is unavailable.');
   const {submission,authors,family}=await publicationContext(tx,post);if(family!==input.family)throw forbidden('Select records from the current content family only.');
   if(post.version!==item.version)throw conflict('A selected publication changed. Refresh the list and review the selection again.');
   if(input.action==='delete'){if(!deletionControls(actor,post,submission||null,authors.map(a=>a.userId)).canDelete)throw forbidden('The selection includes a record you cannot delete.');}
   else if(input.action==='unpublish'){if(!publicationActions(actor,post,submission,authors).some(a=>a.action==='unpublish'))throw conflict('Select only live publications that you can independently unpublish.');}
   else await assertPublicationAccess(tx,actor,post,'edit');
   records.push({...item,title:post.title,status:post.status,tags:post.tags,topic:post.topic,subtopic:post.subtopic,linkedVersion:submission?.editRevision||null,authorId:post.authorId,createdBy:post.createdBy,authors:authors.map(a=>[a.userId,a.removedAt]),details:submission?.details||null});
  }else{
   const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,item.id)).for('update');if(!s)throw notFound('A selected manuscript is unavailable.');if(contentFamily(s.type)!==input.family)throw forbidden('Select records from the current content family only.');
   if(s.editRevision!==item.version)throw conflict('A selected manuscript changed. Refresh the list and review the selection again.');
   if(s.publishedPostId)throw conflict('Use the linked publication for scheduled or published work.');
   if(input.action==='unpublish')throw bad('Unpublish applies only to live publications.');
   if(input.action==='delete'){if(!deletionControls(actor,null,s).canDelete)throw forbidden('The selection includes a manuscript you cannot delete.');}
   else if(!canEditManuscript(actor,s))throw forbidden('The selection includes a manuscript you cannot edit.');
   records.push({...item,title:s.title,status:s.status,tags:s.keywords,topic:s.areaTopic,subtopic:s.areaSub,authorId:s.authorId,details:s.details});
  }
 }
 return {records,revision:digest([input.family,input.action,records])};
}
export async function previewContentBulk(initial:AuthUser,input:Preview){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,permission(input)),data=await inspect(tx,actor,input);
 return {revision:data.revision,records:data.records.map(({id,kind,title,status})=>({id,kind,title,status})),topics:input.action==='move'?await activeTopics(tx):[]};
});}
export async function executeContentBulk(req:Request,initial:AuthUser,input:z.infer<typeof ContentBulkAction>){
 const result=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,permission(input));requireContentAccess(actor,input.family);
  const inputDigest=digest(input),action='content.bulk_'+input.action,replay=await roleOperation(tx,actor,input.requestId,inputDigest,action);
  if(replay)return {...replay,replayed:true};
  const data=await inspect(tx,actor,input);if(data.revision!==input.revision)throw conflict('The selected records changed. Reload the selection review before continuing.');
  for(const record of data.records){
   if(input.action==='delete')await manageContentDeletionInTransaction(tx,req,actor,record.kind,record.id,{action:'delete',version:record.version,reason:input.reason});
   else if(input.action==='unpublish')await managePublicationInTransaction(tx,req,actor,record.id,{action:'unpublish',version:record.version,note:input.reason});
   else{
    const tags=input.action==='tag'?[...record.tags]:undefined;
    if(input.action==='tag'&&tags&&!tags.some(t=>t.toLocaleLowerCase('en-GB')===input.tag.toLocaleLowerCase('en-GB')))tags.push(input.tag);
    if(record.kind==='publication')await savePublicationDraftInTransaction(tx,req,actor,record.id,PublicationPatch.parse({version:record.version,reason:input.reason,...input.action==='move'?{topic:input.topic,subtopic:input.subtopic}:{tags}}));
    else await editManuscriptInTransaction(tx,req,actor,record.id,ManuscriptEdit.parse({action:'save',editRevision:record.version,reason:input.reason,...input.action==='move'?{areaTopic:input.topic,areaSub:input.subtopic}:{keywords:tags}}));
   }
  }
  const result={ok:true,count:data.records.length,action:input.action,workingCopies:input.action==='move'||input.action==='tag'};
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action,targetType:'content_group',targetId:input.requestId,after:{requestId:input.requestId,inputDigest,result,items:input.items,reason:input.reason}},tx);return result;
 });
 if(input.action==='unpublish'||input.action==='delete'){bustLive();await revalidateSite(['articles','home','topics','research','atlas']);}
 return result;
}
