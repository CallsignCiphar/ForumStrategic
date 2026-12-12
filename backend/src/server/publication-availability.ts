import {createHash} from 'node:crypto';
import {eq} from 'drizzle-orm';import {z} from 'zod';
import {db,schema} from '@/db/client';import {bustLive} from '@/lib/live';
import type {PublicationAvailability} from '../../../shared/publication-availability';
import {audit} from './audit';import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement} from './role-management';import {publicationContext} from './publication-access';
import {requireContentAccess} from './content-management';import {assertPostPublishable} from './publication-authors';
import {requireResearchEnabled} from './research-module';import {isCoauthor} from './submission-access';
import {snapshotOf} from './publication-snapshots';import {endFeaturedForPost} from './featured-removal';
import {notify,notifyStaff} from './notifications';import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';import type {Permission} from './permissions';
type Post=typeof schema.posts.$inferSelect;type Context=Awaited<ReturnType<typeof publicationContext>>;
export const AvailabilityAction=z.object({action:z.enum(['deactivate','reactivate','decline_reactivation']),version:z.number().int().positive(),note:z.string().trim().min(5).max(2000)}).strict();
const owner=(actor:AuthUser,p:Post,c:Context)=>p.authorId===actor.id||c.submission?.authorId===actor.id;
const involved=(actor:AuthUser,p:Post,c:Context)=>owner(actor,p,c)||p.createdBy===actor.id||isCoauthor(c.submission?.details,actor.email,actor.id)||c.authors.some(a=>a.userId===actor.id);
const administrator=(actor:AuthUser,c:Context)=>!actor.permissions.has('research.review')&&actor.permissions.has((c.family+'.view_all') as Permission)&&actor.permissions.has((c.family+'.deactivate') as Permission)&&(c.family!=='research'||actor.permissions.has('research.see_identities'));
const editionRevision=(p:Post,c:Context)=>createHash('sha256').update(JSON.stringify({approved:p.live||snapshotOf(p),body:p.live?.doc?null:p.bodyHtml,corrections:p.corrections,authors:c.authors.map(a=>[a.position,a.userId,a.removedAt])})).digest('hex');
export function availabilityControls(actor:AuthUser,p:Post,c:Context,asOwner=false):PublicationAvailability{
 const canOwn=owner(actor,p,c)&&actor.permissions.has((c.family+'.submit') as Permission)&&actor.emailVerified;
 const staff=!asOwner&&administrator(actor,c),independent=(!involved(actor,p,c)||owner(actor,p,c)&&c.family!=='research')&&!(c.family==='research'&&c.submission?.editorId===actor.id);
 const eligible=p.status==='published'&&!p.deletedAt&&!p.purgedAt&&!p.retraction&&!!p.publishedAt&&p.publishedAt<=new Date();
 const publish=staff&&independent&&actor.permissions.has((c.family+'.publish') as Permission);
 return {version:p.version,status:p.status,active:p.active,deactivatedAt:p.deactivatedAt?.toISOString()||null,requestedAt:p.reactivationRequestedAt?.toISOString()||null,
 canDeactivate:eligible&&p.active&&(asOwner?canOwn:staff),canReactivate:eligible&&!p.active&&publish,
 canRequestReactivation:eligible&&!p.active&&!p.reactivationRequestedAt&&asOwner&&canOwn,
 canDecline:eligible&&!p.active&&!!p.reactivationRequestedAt&&publish};
}
async function scope(actor:AuthUser,p:Post,c:Context,asOwner:boolean,reader:Pick<typeof db,'select'>){
 if(asOwner){if(!owner(actor,p,c))throw notFound('Publication not found.');if(!actor.permissions.has((c.family+'.submit') as Permission))throw forbidden();if(c.family==='research')await requireResearchEnabled(reader);}
 else{requireContentAccess(actor,c.family);if(!administrator(actor,c))throw forbidden('Publication availability permission is required.');}
}
export async function readPublicationAvailability(actor:AuthUser,id:string,asOwner=false){const [p]=await db.select().from(schema.posts).where(eq(schema.posts.id,id));if(!p||p.purgedAt)throw notFound();const c=await publicationContext(db,p);await scope(actor,p,c,asOwner,db);return availabilityControls(actor,p,c,asOwner);}
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function managePublicationAvailabilityInTransaction(tx:Tx,req:Request,current:AuthUser,id:string,input:z.infer<typeof AvailabilityAction>,asOwner=false){
  const [p]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('update');if(!p||p.purgedAt)throw notFound();
  let c=await publicationContext(tx,p);await scope(current,p,c,asOwner,tx);if(p.version!==input.version)throw conflict('This publication changed. Reload its current availability before continuing.');if(input.action==='reactivate'){await assertPostPublishable(tx,p);c=await publicationContext(tx,p);}
  const controls=availabilityControls(current,p,c,asOwner),now=new Date();let patch:Partial<typeof schema.posts.$inferInsert>,kind:string;
  if(input.action==='deactivate'){
   if(!controls.canDeactivate)throw conflict('This publication cannot be deactivated in its current state.');
   patch={active:false,deactivatedAt:now,deactivatedBy:current.id,reactivationRequestedAt:null,reactivationRequestedBy:null,reactivationRevision:null};kind='deactivated';await endFeaturedForPost(tx,p.id,'content_deactivated');
  }else if(input.action==='reactivate'){
   if(asOwner){if(!controls.canRequestReactivation)throw conflict('This publication cannot request reactivation in its current state.');patch={reactivationRequestedAt:now,reactivationRequestedBy:current.id,reactivationRevision:editionRevision(p,c)};kind='reactivation_requested';}
   else{if(!controls.canReactivate)throw forbidden('An independent editor with publication permission must approve reactivation.');if(p.reactivationRequestedAt&&p.reactivationRevision!==editionRevision(p,c))throw conflict('The approved edition or authors changed after the request. Decline it and ask the owner to review a new request.');patch={active:true,deactivatedAt:null,deactivatedBy:null,reactivationRequestedAt:null,reactivationRequestedBy:null,reactivationRevision:null};kind='reactivated';}
  }else{if(!controls.canDecline||asOwner)throw forbidden();patch={reactivationRequestedAt:null,reactivationRequestedBy:null,reactivationRevision:null};kind='reactivation_declined';}
  const [saved]=await tx.update(schema.posts).set({...patch,version:p.version+1,updatedAt:now,updatedBy:current.id,statusChangedAt:now,statusChangedBy:current.id}).where(eq(schema.posts.id,p.id)).returning();
  if(c.submission)await tx.insert(schema.submissionEvents).values({submissionId:c.submission.id,actorId:current.id,kind:'content_'+kind,note:input.note,visibleToAuthor:true});
  const ownerId=c.submission?.authorId||p.authorId;
  if(kind==='reactivation_requested')await notifyStaff(tx,(c.family+'.deactivate') as Permission,{kind:'publication_update',category:'editorial',title:'Publication reactivation requested',body:'An owner requested reactivation of the last approved edition. Review the current record before making a decision.',href:'/admin/'+c.family+'/published/'+p.id,dedupeKey:'publication-reactivation:'+p.id+':'+saved.version});
  if(ownerId&&ownerId!==current.id)await notify(tx,{userId:ownerId,kind:'publication_update',category:'submissions',title:kind==='reactivated'?'Publication reactivated':kind==='reactivation_declined'?'Reactivation request declined':'Publication deactivated',body:input.note,href:c.submission?'/portal/'+c.family+'/'+c.submission.id:'/portal/notifications',dedupeKey:'publication-availability:'+p.id+':'+saved.version});
  await audit(req,current,'content.'+kind,{type:'post',id:p.id},{active:p.active,version:p.version},{active:saved.active,version:saved.version,reason:input.note,pending:!!saved.reactivationRequestedAt,approvedEditionRetained:true},tx);
  return {id:p.id,slug:p.slug,availability:availabilityControls(current,saved,c,asOwner)};
}
export async function managePublicationAvailability(req:Request,actor:AuthUser,id:string,input:z.infer<typeof AvailabilityAction>,asOwner=false){
 const result=await db.transaction(async tx=>managePublicationAvailabilityInTransaction(tx,req,await lockRoleManagement(tx,actor,'account.self'),id,input,asOwner));
 bustLive();
 await revalidateSite(['site','articles','reports','research','home','topics','coverage','search','authors','sitemap','article:'+result.slug]);
 return result.availability;
}
