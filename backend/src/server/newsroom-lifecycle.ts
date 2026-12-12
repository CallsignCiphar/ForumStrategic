import {and,eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement} from './role-management';
import {consumeReauthentication} from './reauthentication';
import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';
import type {PublicationAvailability} from '../../../shared/publication-availability';
type Row=typeof schema.newsroomPosts.$inferSelect;
type Input={action:'deactivate'|'reactivate'|'delete'|'restore'|'hard_delete';version:number;reason?:string;note?:string;confirmation?:string;at?:string;expiresAt?:string|null};
export function newsroomRecoveryState(row:Row,restricted:boolean,actor:AuthUser){
 const allowed=!restricted&&!row.purgedAt&&actor.permissions.has('newsroom.manage');
 return {family:'newsroom' as const,title:row.headline,kind:'newsroom' as const,version:row.version,canDelete:allowed&&row.status!=='deleted',canRestore:allowed&&row.status==='deleted'&&!!row.deletedAt&&!!row.deletedFromStatus,canHardDelete:allowed&&actor.permissions.has('newsroom.hard_delete')&&row.status==='deleted'&&!!row.deletedAt,deletedAt:row.deletedAt,restoreUntil:null,previousStatus:row.deletedFromStatus,scheduledAt:row.deletedScheduledAt,expiresAt:row.expiresAt};
}
export function newsroomAvailabilityControls(row:Row,restricted:boolean,actor:AuthUser):PublicationAvailability{
 const allowed=!restricted&&!row.purgedAt&&!row.deletedAt&&row.status==='published'&&!!row.publishedAt&&row.publishedAt<=new Date()&&actor.permissions.has('newsroom.manage')&&actor.permissions.has('newsroom.deactivate');
 return {version:row.version,status:row.status,active:row.active,deactivatedAt:row.deactivatedAt?.toISOString()||null,requestedAt:null,canDeactivate:allowed&&row.active,canReactivate:allowed&&!row.active,canRequestReactivation:false,canDecline:false};
}
async function restricted(row:Row,reader:Pick<typeof db,'select'>){if(!row.createdBy)return false;const [u]=await reader.select({status:schema.users.status}).from(schema.users).where(eq(schema.users.id,row.createdBy));return u?.status==='banned';}
export async function readNewsroomAvailability(actor:AuthUser,id:string){const [row]=await db.select().from(schema.newsroomPosts).where(eq(schema.newsroomPosts.id,id));if(!row||row.purgedAt)throw notFound();return newsroomAvailabilityControls(row,await restricted(row,db),actor);}
/** Current grants, record version and fresh proof (for purge) are checked in the same transaction. */
export async function manageNewsroomLifecycle(req:Request,actor:AuthUser,id:string,input:Input){
 const reason=(input.reason||input.note||'').trim();if(reason.length<5||reason.length>2000)throw bad('Give a reason of 5–2,000 characters.','reason');
 const saved=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,input.action==='hard_delete'?'newsroom.hard_delete':input.action==='deactivate'||input.action==='reactivate'?'newsroom.deactivate':'newsroom.manage');
  if(!current.permissions.has('newsroom.manage'))throw forbidden();
  const [row]=await tx.select().from(schema.newsroomPosts).where(eq(schema.newsroomPosts.id,id)).for('update');
  if(!row||row.purgedAt)throw notFound();if(await restricted(row,tx))throw forbidden('Restricted-account posts remain retained and read-only.');
  if(row.version!==input.version)throw conflict('This newsroom post changed. Reload the current record.');
  const controls=newsroomRecoveryState(row,false,current),availability=newsroomAvailabilityControls(row,false,current),now=new Date();let patch:Partial<typeof schema.newsroomPosts.$inferInsert>;
  if(input.action==='hard_delete'){
   if(!controls.canHardDelete)throw forbidden('Only deleted records may be permanently removed.');if(input.confirmation!=='DELETE')throw bad('Type DELETE to confirm.','confirmation');
   await consumeReauthentication(tx,req,current,'bulk-hard-delete:newsroom');
   await audit(req,current,'newsroom.hard_deleted',{type:'newsroom',id},{title:row.headline,ownerId:row.createdBy,slug:row.slug,status:row.status,version:row.version},{permanent:true,reason},tx);
   await tx.delete(schema.publicationShareImages).where(eq(schema.publicationShareImages.newsroomId,id));
   patch={headline:'Removed content',summary:'',summaryDoc:null,body:null,bodyDoc:null,archivedAt:null,locationId:null,topicSlug:null,sourceUrl:null,sourceLabel:null,imageId:null,createdBy:null,updatedBy:null,active:false,deactivatedAt:null,deactivatedBy:null,pinnedAt:null,pinnedUntil:null,breakingUntil:null,scheduledAt:null,expiresAt:null,deletedFromStatus:null,deletedScheduledAt:null,purgedAt:now};
  }else if(input.action==='delete'){
   if(!controls.canDelete)throw conflict('This post is already in Deleted.');if(input.at||input.expiresAt!==undefined)throw bad('Scheduling applies only to restoration.');
   patch={status:'deleted',deletedAt:now,deletedFromStatus:row.status,deletedScheduledAt:row.scheduledAt,scheduledAt:null,pinnedAt:null,pinnedUntil:null,breakingUntil:null};
  }else if(input.action==='restore'){
   if(!controls.canRestore||!['draft','published','scheduled'].includes(row.deletedFromStatus!))throw conflict('This post has no recoverable previous state.');
   const scheduledAt=row.deletedFromStatus==='scheduled'?(input.at?new Date(input.at):row.deletedScheduledAt):null;
   if(row.deletedFromStatus==='scheduled'&&(!scheduledAt||scheduledAt.getTime()<now.getTime()+60000))throw bad('Choose a publication time at least one minute ahead.','at');
   if(input.at&&row.deletedFromStatus!=='scheduled')throw bad('Only a recovered schedule accepts a publication time.','at');
   if(input.expiresAt!==undefined&&row.deletedFromStatus!=='scheduled')throw bad('Feed expiry can only be renewed when recovering a schedule.','expiresAt');
   const expiresAt=input.expiresAt===undefined?row.expiresAt:input.expiresAt?new Date(input.expiresAt):null;
   if(scheduledAt&&expiresAt&&expiresAt<=scheduledAt)throw bad('Set feed expiry after the publication time or leave it empty.','expiresAt');
   patch={status:row.deletedFromStatus!,scheduledAt,expiresAt,deletedAt:null,deletedFromStatus:null,deletedScheduledAt:null};
  }else{
   if(input.action==='deactivate'?!availability.canDeactivate:!availability.canReactivate)throw conflict('This post cannot change availability in its current state.');
   patch={active:input.action==='reactivate',deactivatedAt:input.action==='deactivate'?now:null,deactivatedBy:input.action==='deactivate'?current.id:null,...input.action==='deactivate'?{pinnedAt:null,pinnedUntil:null,breakingUntil:null}:{}};
  }
  const [next]=await tx.update(schema.newsroomPosts).set({...patch,version:row.version+1,updatedAt:now,...input.action!=='hard_delete'?{updatedBy:current.id}:{}}).where(eq(schema.newsroomPosts.id,id)).returning();
  if(input.action!=='hard_delete')await audit(req,current,'newsroom.'+({delete:'deleted',restore:'restored',deactivate:'deactivated',reactivate:'reactivated'} as const)[input.action],{type:'newsroom',id},{status:row.status,active:row.active,version:row.version},{status:next.status,active:next.active,version:next.version,reason,scheduledAt:next.scheduledAt,expiresAt:next.expiresAt},tx);
  return {id,status:next.status,version:next.version,availability:newsroomAvailabilityControls(next,false,current),...input.action==='hard_delete'?{permanent:true,retainedUrl:true}:{}};
 });
 await revalidateSite(['site','newsroom','home','coverage','search','sitemap']);return saved;
}
