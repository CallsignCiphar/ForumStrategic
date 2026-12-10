import {postFamily} from './publication-family';
import {and,eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bustLive} from '@/lib/live';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement} from './role-management';
import {contentFamily,isCoauthor} from './submission-access';
import {assertPostPublishable,indexPostAuthors} from './publication-authors';
import {endFeaturedForPost} from './featured-removal';
import {manageNewsroomLifecycle} from './newsroom-lifecycle';
import {notify} from './notifications';
import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';
import type {Permission} from './permissions';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Post=typeof schema.posts.$inferSelect;
type Submission=typeof schema.submissions.$inferSelect;
export const DeletionInput=z.object({action:z.enum(['delete','restore']),version:z.number().int().positive(),reason:z.string().trim().min(5).max(2000),at:z.iso.datetime({offset:true}).optional(),expiresAt:z.iso.datetime({offset:true}).nullable().optional()}).strict();
type Input=z.infer<typeof DeletionInput>;
const familyOf=(post:Post|null,submission:Submission|null)=>post?postFamily(post,submission?.type):contentFamily(submission?.type||'Analysis');
const postStates=new Set(['draft','in_review','published','under_review','archived','scheduled']);
const submissionStates=new Set(['draft','submitted','desk_review','in_review','revisions_requested','awaiting_approval','approved','published','rejected','withdrawn','editor_decision','returned_formatting','minor_edits']);

/** Controls describe the current policy, but every mutation repeats it under the access/row locks. */
export function deletionControls(actor:AuthUser,post:Post|null,submission:Submission|null,authorIds:(string|null)[]=[]){
 const item=post||submission! ,family=familyOf(post,submission),permission=(family+'.delete') as Permission;
 const own=post?.authorId===actor.id||post?.createdBy===actor.id||submission?.authorId===actor.id;
 const independent=!own&&!isCoauthor(submission?.details,actor.email,actor.id)&&!authorIds.includes(actor.id);
 // An admin keeps authority over their own non-research item (owner, 10 Dec 2026); permanent deletion still needs someone independent.
 const access=(independent||own&&family!=='research')&&!actor.permissions.has('research.review')&&actor.permissions.has(permission)&&actor.permissions.has((family+'.view_all') as Permission)&&(!actor.mfaRequired||actor.mfaEnabled);
 const previous=item.deletedFromStatus;
 const publishAccess=!post||!['published','scheduled'].includes(previous||'')||actor.permissions.has((family+'.publish') as Permission)&&!(family==='research'&&submission?.editorId===actor.id);
 const allowed=access&&item.status!=='removed_ban'&&!post?.retraction&&!post?.purgedAt;
 return {family,title:item.title,kind:post?'publication' as const:'submission' as const,version:post?.version||submission!.editRevision,canDelete:allowed&&item.status!=='deleted',canRestore:allowed&&item.status==='deleted'&&!!item.deletedAt&&!!previous&&publishAccess,canHardDelete:independent&&!actor.permissions.has('research.review')&&actor.permissions.has((family+'.hard_delete') as Permission)&&actor.permissions.has((family+'.view_all') as Permission)&&(!actor.mfaRequired||actor.mfaEnabled)&&item.status==='deleted'&&!!item.deletedAt&&!!previous&&!post?.retraction&&!post?.purgedAt,deletedAt:item.deletedAt,restoreUntil:null,previousStatus:previous,scheduledAt:post?.deletedScheduledAt||null};
}

export async function lockedDeletionPair(tx:Tx,kind:'publication'|'submission',id:string){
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
  const {post,submission}=await lockedDeletionPair(tx,kind,id),item=post||submission!;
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
    await tx.update(schema.posts).set({status:'deleted',deletedAt:now,deletedBy:current.id,deletedFromStatus:post.status,deletedScheduledAt:post.scheduledAt,scheduledAt:null,reactivationRequestedAt:null,reactivationRequestedBy:null,reactivationRevision:null,version:post.version+1,updatedAt:now,statusChangedAt:now,statusChangedBy:current.id,updatedBy:current.id}).where(eq(schema.posts.id,post.id));
    await endFeaturedForPost(tx,post.id,'content_deleted');
   }
   if(submission){
    if(submission.status==='deleted')throw conflict('The linked manuscript is already deleted. Review the linked records first.');
    await tx.update(schema.submissions).set({status:'deleted',deletedAt:now,deletedBy:current.id,deletedFromStatus:submission.status,editRevision:submission.editRevision+1,updatedAt:now}).where(eq(schema.submissions.id,submission.id));
   }
   status='deleted';
  }else{
   if(item.status!=='deleted'||!item.deletedAt||!item.deletedFromStatus)throw conflict('This record has no recoverable previous state.');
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
  return {id,status,version:input.version+1,editRevision:submission?submission.editRevision+1:undefined,restoreUntil:null};
}
export async function manageContentDeletion(req:Request,actor:AuthUser,kind:'publication'|'submission'|'newsroom',id:string,input:Input){
 if(kind==='newsroom')return manageNewsroomLifecycle(req,actor,id,input);
 const result=await db.transaction(tx=>manageContentDeletionInTransaction(tx,req,actor,kind,id,input));
 bustLive();await revalidateSite(['articles','home','topics','research','atlas']);return result;
}
