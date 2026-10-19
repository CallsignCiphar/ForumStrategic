import {postFamily} from './publication-family';
import {and,eq,inArray,isNull,lte,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bustLive} from '@/lib/live';
import {audit,appendAudit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement} from './role-management';
import {contentFamily,isCoauthor} from './submission-access';
import {assertPostPublishable,indexPostAuthors} from './publication-authors';
import {endFeaturedForPost} from './featured-removal';
import {newsroomAuthorAvailable} from './newsroom';
import {notify} from './notifications';
import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';
import type {Permission} from './permissions';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Post=typeof schema.posts.$inferSelect;
type Submission=typeof schema.submissions.$inferSelect;
export const CONTENT_RECOVERY_DAYS=30;
export const recoveryDeadline=(date:Date|null)=>date?new Date(date.getTime()+CONTENT_RECOVERY_DAYS*86400000):null;
export const DeletionInput=z.object({action:z.enum(['delete','restore']),version:z.number().int().positive(),reason:z.string().trim().min(10).max(2000),at:z.iso.datetime({offset:true}).optional(),expiresAt:z.iso.datetime({offset:true}).nullable().optional()}).strict();
type Input=z.infer<typeof DeletionInput>;
const familyOf=(post:Post|null,submission:Submission|null)=>post?postFamily(post,submission?.type):contentFamily(submission?.type||'Analysis');
const postStates=new Set(['draft','in_review','published','under_review','archived','scheduled']);
const submissionStates=new Set(['draft','submitted','desk_review','in_review','revisions_requested','awaiting_approval','approved','published','rejected','withdrawn','editor_decision','returned_formatting','minor_edits']);

/** Controls describe the current policy, but every mutation repeats it under the access/row locks. */
export function deletionControls(actor:AuthUser,post:Post|null,submission:Submission|null,authorIds:(string|null)[]=[]){
 const item=post||submission! ,family=familyOf(post,submission),permission=(family+'.delete') as Permission;
 const independent=post?.authorId!==actor.id&&post?.createdBy!==actor.id&&submission?.authorId!==actor.id&&!isCoauthor(submission?.details,actor.email,actor.id)&&!authorIds.includes(actor.id);
 const access=independent&&!actor.permissions.has('research.review')&&actor.permissions.has(permission)&&actor.permissions.has((family+'.view_all') as Permission)&&(!actor.mfaRequired||actor.mfaEnabled);
 const deadline=recoveryDeadline(item.deletedAt),previous=item.deletedFromStatus;
 const publishAccess=!post||!['published','scheduled'].includes(previous||'')||actor.permissions.has((family+'.publish') as Permission)&&!(family==='research'&&submission?.editorId===actor.id);
 const allowed=access&&item.status!=='removed_ban'&&!post?.retraction&&!post?.purgedAt;
 return {kind:post?'publication' as const:'submission' as const,version:post?.version||submission!.editRevision,canDelete:allowed&&item.status!=='deleted',canRestore:allowed&&item.status==='deleted'&&!!previous&&!!deadline&&deadline.getTime()>Date.now()&&publishAccess,deletedAt:item.deletedAt,restoreUntil:deadline,previousStatus:previous,scheduledAt:post?.deletedScheduledAt||null};
}

async function loadPair(tx:Tx,kind:'publication'|'submission',id:string){
 const [post]=kind==='publication'?await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('update'):[];
 if(kind==='publication'&&(!post||post.purgedAt))throw notFound('Publication not found.');
 const records=await tx.select().from(schema.submissions).where(kind==='publication'?eq(schema.submissions.publishedPostId,id):eq(schema.submissions.id,id)).orderBy(schema.submissions.id).for('update');
 if(kind==='submission'&&!records.length)throw notFound('Submission not found.');
 if(kind==='submission'&&records[0].publishedPostId)throw conflict('Manage deletion and recovery from the linked publication.');
 if(records.length>1)throw conflict('This publication has multiple linked manuscripts. Review its editorial links before changing its lifecycle.');
 return {post:post||null,submission:records[0]||null};
}

export async function manageContentDeletionInTransaction(tx:Tx,req:Request,actor:AuthUser,kind:'publication'|'submission',id:string,input:Input){
 if(input.expiresAt!==undefined)throw bad('Feed expiry applies only to newsroom recovery.','expiresAt');
 const initial=kind==='publication'?(await tx.select().from(schema.posts).where(eq(schema.posts.id,id)))[0]:(await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)))[0];
 if(!initial||kind==='publication'&&(initial as Post).purgedAt)throw notFound();
 const family=kind==='publication'?familyOf(initial as Post,null):contentFamily((initial as Submission).type);
  const current=await lockRoleManagement(tx,actor,(family+'.delete') as Permission);
  const {post,submission}=await loadPair(tx,kind,id),item=post||submission!;
  if(familyOf(post,submission)!==family)throw conflict('The content family changed. Reload the record.');
  if(current.permissions.has('research.review')||!current.permissions.has((family+'.view_all') as Permission))throw forbidden();
  const authors=post?await indexPostAuthors(tx,post,undefined,false):[];
  if(post?.authorId===current.id||post?.createdBy===current.id||submission?.authorId===current.id||isCoauthor(submission?.details,current.email,current.id)||authors.some(a=>a.userId===current.id))throw forbidden('A separate editor must manage deletion and recovery.');
  if(post?.retraction)throw conflict('A retracted paper must retain its permanent public notice.');
  if(item.status==='removed_ban'||submission?.status==='removed_ban')throw conflict('Content removed by an account ban cannot be restored here.');
  if((post?.version||submission!.editRevision)!==input.version)throw conflict('This record changed. Reload it before continuing.');
  const now=new Date();
  let status:string=item.status;
  if(input.action==='delete'){
   if(item.status==='deleted')throw conflict('This item is already deleted. Reload its recovery details.');
   if(post){
    await tx.update(schema.posts).set({status:'deleted',deletedAt:now,deletedBy:current.id,deletedFromStatus:post.status,deletedScheduledAt:post.scheduledAt,scheduledAt:null,version:post.version+1,updatedAt:now,statusChangedAt:now,statusChangedBy:current.id,updatedBy:current.id}).where(eq(schema.posts.id,post.id));
    await endFeaturedForPost(tx,post.id,'content_deleted');
   }
   if(submission){
    if(submission.status==='deleted')throw conflict('The linked manuscript is already deleted. Review the linked records first.');
    await tx.update(schema.submissions).set({status:'deleted',deletedAt:now,deletedBy:current.id,deletedFromStatus:submission.status,editRevision:submission.editRevision+1,updatedAt:now}).where(eq(schema.submissions.id,submission.id));
   }
   status='deleted';
  }else{
   if(item.status!=='deleted'||!item.deletedAt||!item.deletedFromStatus)throw conflict('This record has no recoverable previous state.');
   if(recoveryDeadline(item.deletedAt)!<=now)throw conflict('The 30-day recovery period has ended.');
   if(submission&&post&&(submission.status!=='deleted'||!submission.deletedFromStatus))throw conflict('The linked manuscript changed. Reload before restoring.');
   if(submission&&!submissionStates.has(submission.deletedFromStatus!))throw conflict('The previous manuscript state is not recoverable.');
   if(post&&!postStates.has(post.deletedFromStatus!))throw conflict('The previous publication state is not recoverable.');
   const [owner]=submission?await tx.select({status:schema.users.status}).from(schema.users).where(eq(schema.users.id,submission.authorId)):[];
   if(owner?.status==='banned')throw conflict('A banned contributor’s work cannot be restored here.');
   if(post){
    const previous=post.deletedFromStatus as Post['status'];
    if(['published','scheduled'].includes(previous)){
     if(!current.permissions.has((family+'.publish') as Permission)||family==='research'&&submission?.editorId===current.id)throw forbidden('Independent publication permission is required to restore public or scheduled work.');
     await assertPostPublishable(tx,post);
    }
    const scheduledAt=previous==='scheduled'?(input.at?new Date(input.at):post.deletedScheduledAt):null;
    if(previous==='scheduled'&&(!scheduledAt||scheduledAt.getTime()<now.getTime()+60000))throw bad('Choose a new publication time at least one minute ahead.','at');
    if(input.at&&previous!=='scheduled')throw bad('Only a previously scheduled item accepts a publication time.','at');
    await tx.update(schema.posts).set({status:previous,scheduledAt,deletedAt:null,deletedBy:null,deletedFromStatus:null,deletedScheduledAt:null,version:post.version+1,updatedAt:now,statusChangedAt:now,statusChangedBy:current.id,updatedBy:current.id}).where(eq(schema.posts.id,post.id));
    status=previous;
   }
   if(submission){
    const previous=submission.deletedFromStatus as Submission['status'];
    await tx.update(schema.submissions).set({status:previous,deletedAt:null,deletedBy:null,deletedFromStatus:null,editRevision:submission.editRevision+1,updatedAt:now}).where(eq(schema.submissions.id,submission.id));
    if(!post)status=previous;
   }
  }
  if(submission)await tx.insert(schema.submissionEvents).values({submissionId:submission.id,actorId:current.id,kind:input.action==='delete'?'content_deleted':'content_restored',note:input.reason});
  for(const userId of [...new Set([submission?.authorId,post?.authorId,...authors.filter(a=>!a.removedAt).map(a=>a.userId)].filter((v):v is string=>!!v))])await notify(tx,{userId,kind:'publication_update',category:'submissions',title:input.action==='delete'?'Content moved to Deleted':'Content restored',body:input.reason,href:submission?.authorId===userId?`/portal/${family}/${submission.id}`:'/portal/notifications',dedupeKey:`content:${kind}:${id}:${input.version+1}:${input.action}`});
  await audit(req,current,`content.${input.action==='delete'?'deleted':'restored'}`,{type:kind==='publication'?'post':'submission',id},{status:item.status,version:input.version},{status,version:input.version+1,reason:input.reason},tx);
  return {id,status,version:input.version+1,editRevision:submission?submission.editRevision+1:undefined,restoreUntil:input.action==='delete'?recoveryDeadline(now):null};
}
export async function manageContentDeletion(req:Request,actor:AuthUser,kind:'publication'|'submission'|'newsroom',id:string,input:Input){
 if(kind==='newsroom')return manageNewsroomRecovery(req,actor,id,input);
 const result=await db.transaction(tx=>manageContentDeletionInTransaction(tx,req,actor,kind,id,input));
 bustLive();await revalidateSite(['articles','home','topics','research','atlas']);return result;
}

/** Retain an inert URL tombstone: removing an archive row would resurrect its file-based source. */
export async function purgeDeletedContent(){
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const cutoff=new Date(Date.now()-CONTENT_RECOVERY_DAYS*86400000),now=new Date();
  const posts=await tx.select().from(schema.posts).where(and(eq(schema.posts.status,'deleted'),isNull(schema.posts.purgedAt),lte(schema.posts.deletedAt,cutoff))).orderBy(schema.posts.deletedAt,schema.posts.id).limit(100).for('update',{skipLocked:true});
  let publications=0,manuscripts=0;
  for(const post of posts){
   if(post.retraction||!post.deletedFromStatus)continue;
   const linked=await tx.select().from(schema.submissions).where(eq(schema.submissions.publishedPostId,post.id)).orderBy(schema.submissions.id).for('update');
   if(linked.some(s=>s.status!=='deleted'||!s.deletedAt||s.deletedAt>cutoff))continue;
   await endFeaturedForPost(tx,post.id,'content_purged');
   for(const s of linked){await tx.delete(schema.submissions).where(eq(schema.submissions.id,s.id));manuscripts++;}
   await tx.delete(schema.publicationUpdateRequests).where(eq(schema.publicationUpdateRequests.postId,post.id));
   await tx.delete(schema.postRevisions).where(eq(schema.postRevisions.postId,post.id));
   await tx.delete(schema.postAuthors).where(eq(schema.postAuthors.postId,post.id));
   await tx.delete(schema.postPresence).where(eq(schema.postPresence.postId,post.id));
   await tx.delete(schema.contentLocations).where(and(eq(schema.contentLocations.contentSlug,post.slug),inArray(schema.contentLocations.contentKind,['article','report','research'])));
   await tx.update(schema.posts).set({title:'Removed content',summary:'',bodyHtml:null,doc:null,live:null,publication:null,seoTitle:null,seoDescription:null,featuredMediaId:null,imageUrl:null,byline:null,authorId:null,createdBy:null,updatedBy:null,statusChangedBy:null,deletedBy:null,moderationNote:null,corrections:[],tags:[],subtopic:null,deletedScheduledAt:null,deletedFromStatus:null,purgedAt:now,version:post.version+1,updatedAt:now}).where(eq(schema.posts.id,post.id));
   await appendAudit(null,{action:'content.purged',targetType:'post',targetId:post.id,after:{retainedUrl:true,manuscripts:linked.length}},tx);publications++;
  }
  const submissions=await tx.select().from(schema.submissions).where(and(eq(schema.submissions.status,'deleted'),lte(schema.submissions.deletedAt,cutoff),isNull(schema.submissions.publishedPostId))).orderBy(schema.submissions.deletedAt,schema.submissions.id).limit(100).for('update',{skipLocked:true});
  for(const s of submissions){if(!s.deletedFromStatus)continue;await tx.delete(schema.submissions).where(eq(schema.submissions.id,s.id));await appendAudit(null,{action:'content.purged',targetType:'submission',targetId:s.id,after:{retainedUrl:false}},tx);manuscripts++;}
  const news=await tx.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.status,'deleted'),isNull(schema.newsroomPosts.purgedAt),lte(schema.newsroomPosts.deletedAt,cutoff),newsroomAuthorAvailable())).orderBy(schema.newsroomPosts.deletedAt,schema.newsroomPosts.id).limit(100).for('update',{skipLocked:true});
  let newsroom=0;
  for(const row of news){if(!row.deletedFromStatus)continue;await tx.delete(schema.contentLocations).where(and(eq(schema.contentLocations.contentKind,'newsroom'),eq(schema.contentLocations.contentSlug,row.slug)));await tx.update(schema.newsroomPosts).set({headline:'Removed content',summary:'',summaryDoc:null,locationId:null,topicSlug:null,sourceUrl:null,sourceLabel:null,imageId:null,scheduledAt:null,expiresAt:null,pinnedAt:null,pinnedUntil:null,breakingUntil:null,createdBy:null,updatedBy:null,deletedFromStatus:null,deletedScheduledAt:null,purgedAt:now,version:row.version+1,updatedAt:now}).where(eq(schema.newsroomPosts.id,row.id));await appendAudit(null,{action:'content.purged',targetType:'newsroom',targetId:row.id,after:{retainedUrl:true}},tx);newsroom++;}
  return {publications,manuscripts,newsroom};
 });
 if(result.publications||result.newsroom){bustLive();await revalidateSite(['articles','home','topics','research','atlas','newsroom','coverage']);}return result;
}

/** Newsroom has a single manage permission; restoring never reactivates old pins or breaking labels. */
export function newsroomRecoveryState(row:typeof schema.newsroomPosts.$inferSelect,restricted:boolean){const deadline=recoveryDeadline(row.deletedAt);return {kind:'newsroom' as const,version:row.version,canDelete:false,canRestore:!restricted&&!row.purgedAt&&row.status==='deleted'&&!!row.deletedFromStatus&&!!deadline&&deadline.getTime()>Date.now(),deletedAt:row.deletedAt,restoreUntil:deadline,previousStatus:row.deletedFromStatus,scheduledAt:row.deletedScheduledAt,expiresAt:row.expiresAt};}
async function manageNewsroomRecovery(req:Request,actor:AuthUser,id:string,input:Input){
 if(input.action!=='restore')throw bad('Delete newsroom content through its editor.','action');
 const result=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'newsroom.manage'),[row]=await tx.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.id,id),newsroomAuthorAvailable())).for('update');
  if(!row||row.purgedAt)throw notFound();if(row.version!==input.version)throw conflict('This newsroom post changed. Reload before restoring.');
  if(row.status!=='deleted'||!row.deletedFromStatus||!['draft','published','scheduled'].includes(row.deletedFromStatus)||!row.deletedAt)throw conflict('This record has no recoverable previous state.');
  if(recoveryDeadline(row.deletedAt)!<=new Date())throw conflict('The 30-day recovery period has ended.');
  const scheduledAt=row.deletedFromStatus==='scheduled'?(input.at?new Date(input.at):row.deletedScheduledAt):null;
  if(row.deletedFromStatus==='scheduled'&&(!scheduledAt||scheduledAt.getTime()<Date.now()+60000))throw bad('Choose a publication time at least one minute ahead.','at');
  if(input.at&&row.deletedFromStatus!=='scheduled')throw bad('Only a previously scheduled item accepts a publication time.','at');
  if(input.expiresAt!==undefined&&row.deletedFromStatus!=='scheduled')throw bad('Feed expiry can only be renewed when recovering a schedule.','expiresAt');
  const expiresAt=input.expiresAt===undefined?row.expiresAt:input.expiresAt?new Date(input.expiresAt):null;
  if(scheduledAt&&expiresAt&&expiresAt<=scheduledAt)throw bad('Set feed expiry after the new publication time, or leave it empty.','expiresAt');
  await tx.update(schema.newsroomPosts).set({status:row.deletedFromStatus,scheduledAt,expiresAt,deletedAt:null,deletedFromStatus:null,deletedScheduledAt:null,version:row.version+1,updatedAt:new Date(),updatedBy:current.id}).where(eq(schema.newsroomPosts.id,id));
  await audit(req,current,'newsroom.restored',{type:'newsroom',id},{status:row.status,version:row.version},{status:row.deletedFromStatus,version:row.version+1,reason:input.reason,scheduledAt,expiresAt},tx);
  return {id,status:row.deletedFromStatus,version:row.version+1};
 });await revalidateSite(['newsroom','home','coverage']);return result;
}
