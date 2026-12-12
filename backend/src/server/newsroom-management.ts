import {NEWSROOM_TYPES} from '../../../shared/newsroom-types';
import {publicNewsroomSummary} from './newsroom-summary';
import {newsroomRecoveryState,newsroomAvailabilityControls} from './newsroom-lifecycle';
import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {readCountSql} from "./readership";
import { taxonomySnapshot, classificationSql } from "./taxonomy";
import {randomUUID} from 'node:crypto';
import {and,asc,desc,eq,gt,ilike,isNull,isNotNull,lte,ne,or,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {NewsroomInput,validateNewsroom,newsroomPinned,isNewsroomPinned,newsroomAuthorAvailable,newsroomActive} from './newsroom';
import {newsroomMediaView,publishNewsroomImage,validateNewsroomImage,publishNewsroomBodyImages,validateNewsroomBodyImages} from './newsroom-media';
import {newsroomBodyImages,newsroomBodyPreview} from './newsroom-body';
import {isSuperAdmin} from './publication-authors';
import {lockRoleManagement} from './role-management';
import {bad,conflict,notFound} from './http';
import {audit} from './audit';
import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Row=typeof schema.newsroomPosts.$inferSelect;
async function present(row:Row,actor:AuthUser){const [{reads}]=await db.select({reads:readCountSql(sql`${row.id}::uuid`)}).from(schema.newsroomPosts).where(eq(schema.newsroomPosts.id,row.id));const [location]=row.locationId?await db.select().from(schema.locations).where(eq(schema.locations.id,row.locationId)):[];const [image]=row.imageId?await db.select().from(schema.media).where(eq(schema.media.id,row.imageId)):[];const [creator]=row.createdBy?await db.select({name:schema.users.name,status:schema.users.status}).from(schema.users).where(eq(schema.users.id,row.createdBy)):[];const now=new Date();const taxonomy=await taxonomySnapshot();return {...row,publicSummary:publicNewsroomSummary(row),deletion:newsroomRecoveryState(row,creator?.status==='banned',actor),availability:newsroomAvailabilityControls(row,creator?.status==='banned',actor),reads,topicSlug:row.topicSlug?taxonomy.classification(row.topicSlug).slug:null,image:image&&(image.isPublic||image.purpose==='newsroom')?newsroomMediaView(image):null,location:location?{id:location.id,name:location.name,countryName:location.countryName,region:location.region,countryCode:location.countryCode}:null,creatorName:creator?.name||'PSF Desk',restricted:creator?.status==='banned',pinned:isNewsroomPinned(row,now),effectiveStatus:row.status==='published'&&!row.active?'inactive':row.status==='published'&&row.archivedAt?'archived':row.status==='published'&&row.expiresAt&&row.expiresAt<=now?'expired':row.status};}
export async function newsroomAdminItem(user:AuthUser,id:string){z.uuid().parse(id);const [row]=await db.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.id,id),isSuperAdmin(user)?undefined:newsroomAuthorAvailable()));if(!row||row.purgedAt)throw notFound();return {...await present(row,user),bodyBlocks:await newsroomBodyPreview(row.bodyDoc)};}
export async function newsroomAdminList(user:AuthUser,p:URLSearchParams,exportAll=false){
 const now=new Date(),status=p.get('status')||'',q=(p.get('q')||'').trim().slice(0,120),region=p.get('region')||'',country=p.get('country')||'',topic=p.get('topic')||'',from=p.get('from')||'',to=p.get('to')||'',breaking=p.get('breaking')==='true',pinned=p.get('pinned')==='true';
 if(status&&!['draft','published','scheduled','expired','archived','past','deleted','inactive'].includes(status))throw bad('Choose a valid newsroom status.','status');for(const value of [from,to])if(value&&!z.iso.date().safeParse(value).success)throw bad('Choose valid publication dates.','from');if(from&&to&&from>to)throw bad('The end date must be after the start date.','to');
 const type=p.get('type')||'',sort=z.enum(['newest','most_viewed']).parse(p.get('sort')||'newest');
 if(type&&!NEWSROOM_TYPES.some(value=>value===type))throw bad('Choose a newsroom post type.','type');
 const taxonomy=await taxonomySnapshot(),classification=classificationSql(taxonomy,schema.newsroomPosts.topicSlug);
 const stamp=sql`coalesce(${schema.newsroomPosts.publishedAt},${schema.newsroomPosts.scheduledAt},${schema.newsroomPosts.createdAt})`;
 const byState=(status:string)=>status==='past'?and(eq(schema.newsroomPosts.status,'published'),eq(schema.newsroomPosts.active,true),isNull(schema.newsroomPosts.deletedAt),or(isNotNull(schema.newsroomPosts.archivedAt),lte(schema.newsroomPosts.expiresAt,now))):status==='inactive'?and(eq(schema.newsroomPosts.active,false),isNull(schema.newsroomPosts.deletedAt)):status==='archived'?and(eq(schema.newsroomPosts.status,'published'),eq(schema.newsroomPosts.active,true),isNotNull(schema.newsroomPosts.archivedAt)):status==='expired'?and(eq(schema.newsroomPosts.status,'published'),eq(schema.newsroomPosts.active,true),isNull(schema.newsroomPosts.archivedAt),lte(schema.newsroomPosts.expiresAt,now)):status==='published'?newsroomActive(now):status?eq(schema.newsroomPosts.status,status):isNull(schema.newsroomPosts.deletedAt);
 const matching=(state:string)=>and(type?eq(schema.newsroomPosts.type,type):undefined,isNull(schema.newsroomPosts.purgedAt),byState(state),isSuperAdmin(user)?undefined:newsroomAuthorAvailable(),q?or(ilike(schema.newsroomPosts.headline,'%'+q.replace(/[%_\\]/g,'\\$&')+'%'),ilike(schema.newsroomPosts.slug,'%'+q.replace(/[%_\\]/g,'\\$&')+'%')):undefined,topic?sql`${classification.topic} = ${taxonomy.classification(topic).slug}`:undefined,region?eq(schema.locations.region,region):undefined,country?eq(schema.locations.countryCode,country):undefined,from?sql`${stamp}>=${from+'T00:00:00+05:00'}`:undefined,to?sql`${stamp}<=${to+'T23:59:59.999+05:00'}`:undefined,breaking?and(eq(schema.newsroomPosts.status,'published'),gt(schema.newsroomPosts.breakingUntil,now)):undefined,pinned?newsroomPinned(now):undefined);
 const where=matching(status);
 // One total per list tab, under the same search and filters.
 const counts=Object.fromEntries(await Promise.all(['','published','scheduled','draft','inactive','past','deleted'].map(async state=>[state||'all',(await db.select({n:sql<number>`count(*)::int`}).from(schema.newsroomPosts).leftJoin(schema.locations,eq(schema.newsroomPosts.locationId,schema.locations.id)).where(matching(state)))[0].n] as const)));
 const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(schema.newsroomPosts).leftJoin(schema.locations,eq(schema.newsroomPosts.locationId,schema.locations.id)).where(where),pageSize=exportAll?(LIST_EXPORT_ROW_LIMIT+1):TablePageSize.parse(p.get('pageSize')??undefined),pageCount=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(pageCount,Math.max(1,Math.floor(Number(p.get('page')))||1));
 const rows=await db.select({post:schema.newsroomPosts}).from(schema.newsroomPosts).leftJoin(schema.locations,eq(schema.newsroomPosts.locationId,schema.locations.id)).where(where).orderBy(...(sort==='most_viewed'?[desc(readCountSql(sql`${schema.newsroomPosts.id}`))]:[]),desc(stamp),desc(schema.newsroomPosts.id)).limit(pageSize).offset((page-1)*pageSize);
 return {items:await Promise.all(rows.map(r=>present(r.post,user))),counts,total,page,pageSize,pageCount,filters:{status,q,region,country,topic,from,to,breaking,pinned,type,sort}};
}
export async function newsroomPinPlan(executor:Pick<typeof db,'select'>=db,id?:string){const rows=await executor.select({id:schema.newsroomPosts.id,version:schema.newsroomPosts.version,headline:schema.newsroomPosts.headline}).from(schema.newsroomPosts).where(and(id?ne(schema.newsroomPosts.id,id):undefined,eq(schema.newsroomPosts.active,true),isNull(schema.newsroomPosts.deletedAt),newsroomAuthorAvailable(),newsroomPinned(new Date()))).orderBy(asc(sql`coalesce(${schema.newsroomPosts.pinnedAt},${schema.newsroomPosts.updatedAt})`),asc(schema.newsroomPosts.id));return {count:rows.length,replacement:rows.length>=3?rows[0]:null};}
export async function saveNewsroom(req:Request,user:AuthUser,input:z.infer<typeof NewsroomInput>,id?:string,version?:number){
 if(id)z.uuid().parse(id);
 const row=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'newsroom.manage');let before:Row|undefined;if(id){[before]=await tx.select().from(schema.newsroomPosts).where(eq(schema.newsroomPosts.id,id)).for('update');if(!before||before.purgedAt)throw notFound();if(before.deletedAt)throw conflict('Restore this post from its recovery screen before editing.');if(before.version!==version)throw conflict('This post changed. Reload it before saving.');if(before.createdBy){const [owner]=await tx.select({status:schema.users.status}).from(schema.users).where(eq(schema.users.id,before.createdBy));if(owner?.status==='banned')throw conflict('Posts from a permanently restricted account are retained read-only.');}}
  if(!id&&input.status==='deleted')throw bad('Create a draft before deleting a post.','status');
  if(before&&input.status==='deleted'){
   const [removed]=await tx.update(schema.newsroomPosts).set({status:'deleted',deletedAt:new Date(),deletedFromStatus:before.status,deletedScheduledAt:before.scheduledAt,scheduledAt:null,pinnedAt:null,pinnedUntil:null,breakingUntil:null,updatedAt:new Date(),updatedBy:actor.id,version:before.version+1}).where(eq(schema.newsroomPosts.id,before.id)).returning();
   await audit(req,actor,'newsroom.deleted',{type:'newsroom',id:before.id},{status:before.status,version:before.version},{status:'deleted',version:removed.version},tx);return removed;
  }

  const publishStart=input.status==='scheduled'&&input.scheduledAt?new Date(input.scheduledAt).getTime():Date.now();
  const breakingUntil=input.breaking===undefined?input.breakingUntil:!input.breaking?null:before?.status==='published'&&input.status==='published'&&before.breakingUntil&&before.breakingUntil>new Date()?before.breakingUntil.toISOString():new Date(publishStart+6*3600000).toISOString();
  const {pinned,replacePin,breaking,...values}=await validateNewsroom({...input,type:(input.type||before?.type||'Update') as typeof input.type,breakingUntil},before?.publishedAt,tx);await validateNewsroomImage(tx,values.imageId);if(before?.publishedAt&&before.slug!==values.slug)throw bad('The URL of a published newsroom post cannot be changed.','slug');
  const [same]=await tx.select({id:schema.newsroomPosts.id}).from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.slug,values.slug),id?ne(schema.newsroomPosts.id,id):undefined));if(same)throw conflict('This URL is already in use.','slug');
  const now=new Date(),wantsPin=values.status!=='deleted'&&(pinned??!!values.pinnedUntil);if(before?.archivedAt&&(wantsPin||breaking))throw bad('Return this post to the feed before pinning or marking it Breaking.');if(before?.active===false&&(wantsPin||breaking))throw bad('Reactivate this post before pinning or marking it Breaking.');if(wantsPin){const plan=await newsroomPinPlan(tx,id);if(plan.replacement){if(plan.replacement.id!==replacePin?.id||plan.replacement.version!==replacePin?.version)throw conflict('Three posts are already pinned. Review which post will be unpinned before saving.','replacePin');const [old]=await tx.update(schema.newsroomPosts).set({pinnedAt:null,pinnedUntil:null,version:sql`${schema.newsroomPosts.version}+1`,updatedAt:now,updatedBy:actor.id}).where(eq(schema.newsroomPosts.id,plan.replacement.id)).returning();await audit(req,actor,'newsroom.pin_replaced',{type:'newsroom',id:old.id},{pinned:true},{pinned:false,replacedBy:id||values.slug},tx);}else if(replacePin)throw conflict('The pin list changed. Review the current pins before saving.','replacePin');}
  const body=values.body===undefined?before?.body??null:values.body||null,bodyDoc=values.bodyDoc!==undefined?values.bodyDoc:body===(before?.body??null)?before?.bodyDoc??null:null;
  await validateNewsroomBodyImages(tx,newsroomBodyImages(bodyDoc));
  const record={...values,body,bodyDoc,pinnedAt:wantsPin?(before&&isNewsroomPinned(before,now)?before.pinnedAt||before.updatedAt:now):null,pinnedUntil:wantsPin?values.pinnedUntil:null,breakingUntil:values.status==='deleted'?null:values.breakingUntil,publishedAt:before?.publishedAt||(values.status==='published'?now:null),deletedAt:values.status==='deleted'?now:null,updatedAt:now,updatedBy:actor.id};
  if(values.status==='published'){await publishNewsroomImage(tx,values.imageId);await publishNewsroomBodyImages(tx,newsroomBodyImages(bodyDoc));}
  const [saved]=before?await tx.update(schema.newsroomPosts).set({...record,version:before.version+1}).where(eq(schema.newsroomPosts.id,before.id)).returning():await tx.insert(schema.newsroomPosts).values({...record,createdBy:actor.id}).returning();
  await audit(req,actor,before?'newsroom.updated':'newsroom.created',{type:'newsroom',id:saved.id},before?{version:before.version,status:before.status,pinned:isNewsroomPinned(before,now)}:null,{version:saved.version,status:saved.status,pinned:isNewsroomPinned(saved,now),imageId:saved.imageId},tx);return saved;
 });await revalidateSite(['newsroom','home','coverage']);return present(row,user);
}
export async function duplicateNewsroom(req:Request,user:AuthUser,id:string,version:number){z.uuid().parse(id);const result=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'newsroom.manage'),[source]=await tx.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.id,id),newsroomAuthorAvailable())).for('share');if(!source||source.deletedAt||source.purgedAt)throw notFound();if(source.version!==version)throw conflict('This post changed. Reload it before duplicating.');const [row]=await tx.insert(schema.newsroomPosts).values({headline:('Copy of '+source.headline).slice(0,110).trim(),type:source.type,slug:source.slug.slice(0,145)+'-copy-'+randomUUID().slice(0,8),summary:source.summary,summaryDoc:source.summaryDoc,body:source.body,bodyDoc:source.bodyDoc,locationId:source.locationId,topicSlug:source.topicSlug,sourceUrl:source.sourceUrl,sourceLabel:source.sourceLabel,imageId:source.imageId,status:'draft',createdBy:actor.id,updatedBy:actor.id}).returning();await audit(req,actor,'newsroom.duplicated',{type:'newsroom',id:row.id},null,{sourceId:source.id,status:'draft'},tx);return row;});return present(result,user);}

export const NewsroomPinInput=z.object({
 version:z.number().int().positive(),
 pinned:z.boolean(),
 replacePin:z.object({id:z.uuid(),version:z.number().int().positive()}).strict().nullable().optional(),
}).strict();

/** One-step pin from the list. Same three-pin limit and replacement review as the editor. */
export async function setNewsroomPin(req:Request,initial:AuthUser,id:string,input:z.infer<typeof NewsroomPinInput>){
 const result=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,'newsroom.manage');
  const [row]=await tx.select().from(schema.newsroomPosts)
   .where(and(eq(schema.newsroomPosts.id,id),isNull(schema.newsroomPosts.purgedAt),newsroomAuthorAvailable()))
   .for('update');
  if(!row)throw notFound();
  const now=new Date();
  if(row.version!==input.version||row.deletedAt||isNewsroomPinned(row,now)===input.pinned
   ||input.pinned&&(row.status!=='published'||!row.active||!!row.archivedAt))
   throw conflict('The current post cannot make that change. Reload the newsroom list.');
  if(input.pinned){
   const plan=await newsroomPinPlan(tx,id);
   if(plan.replacement){
    if(plan.replacement.id!==input.replacePin?.id||plan.replacement.version!==input.replacePin?.version)
     throw conflict('Three posts are already pinned. Review which post will be unpinned.','replacePin');
    const [old]=await tx.update(schema.newsroomPosts).set({pinnedAt:null,pinnedUntil:null,version:sql`${schema.newsroomPosts.version}+1`,updatedAt:now,updatedBy:actor.id}).where(eq(schema.newsroomPosts.id,plan.replacement.id)).returning();
    await audit(req,actor,'newsroom.pin_replaced',{type:'newsroom',id:old.id},{pinned:true},{pinned:false,replacedBy:id},tx);
   }else if(input.replacePin)throw conflict('The pin list changed. Review the current pins.','replacePin');
  }
  const [changed]=await tx.update(schema.newsroomPosts).set({pinnedAt:input.pinned?now:null,pinnedUntil:null,version:row.version+1,updatedAt:now,updatedBy:actor.id}).where(eq(schema.newsroomPosts.id,row.id)).returning();
  await audit(req,actor,'newsroom.updated',{type:'newsroom',id:row.id},{version:row.version,status:row.status,pinned:!input.pinned},{version:changed.version,status:changed.status,pinned:input.pinned},tx);
  return changed;
 });
 await revalidateSite(['newsroom','home','coverage']);
 return {item:await present(result,initial)};
}

export const NewsroomArchiveInput=z.object({
 version:z.number().int().positive(),
 archived:z.boolean(),
 reason:z.string().trim().min(5,'Use at least 5 characters for the reason.').max(1000),
}).strict();

export async function setNewsroomArchive(req:Request,initial:AuthUser,id:string,input:z.infer<typeof NewsroomArchiveInput>){
 const result=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,'newsroom.manage');
  const [row]=await tx.select().from(schema.newsroomPosts)
   .where(and(eq(schema.newsroomPosts.id,id),isNull(schema.newsroomPosts.purgedAt),newsroomAuthorAvailable()))
   .for('update');
  if(!row)throw notFound();
  if(row.version!==input.version||row.status!=='published'||!row.active||row.deletedAt||!!row.archivedAt===input.archived){
   throw conflict('The current post cannot make that change. Reload the newsroom list.');
  }
  const now=new Date();
  const [changed]=await tx.update(schema.newsroomPosts).set({
   archivedAt:input.archived?now:null,
   ...input.archived?{pinnedAt:null,pinnedUntil:null,breakingUntil:null}:{},
   updatedAt:now,updatedBy:actor.id,version:row.version+1,
  }).where(eq(schema.newsroomPosts.id,id)).returning();
  await audit(req,actor,input.archived?'newsroom.archived':'newsroom.returned_to_feed',{type:'newsroom',id},
   {archivedAt:row.archivedAt,version:row.version},{archivedAt:changed.archivedAt,version:changed.version,reason:input.reason},tx);
  return {version:changed.version,archivedAt:changed.archivedAt};
 });
 await revalidateSite(['newsroom','home','coverage','site']);
 return result;
}
