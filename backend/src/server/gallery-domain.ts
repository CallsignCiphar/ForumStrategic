import {and,asc,eq,inArray,isNull,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bad,conflict,forbidden,notFound,HttpError} from './http';
import {isSuperAdmin} from './publication-authors';
import {lockRoleManagement} from './role-management';
import type {AuthUser} from './session';
import type {AccountTransaction as Tx} from './account-security';
import {readConfig} from './platform-config';
import {revalidateSite} from './revalidate';
import {currentGalleryCategory, galleryControlProjection, joinGalleryControls} from './gallery-category-controls';
export type GalleryPhoto=typeof schema.galleryPhotos.$inferSelect;
export type GalleryFile=typeof schema.galleryFiles.$inferSelect;
export type GalleryReader=Pick<typeof db,'select'>;
const line=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(value=>!/[\u0000-\u001f\u007f]/u.test(value),'Use a single line of plain text.');
const calendar=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;},'Choose a valid calendar date.');
export const GalleryMetadata=z.object({title:line(1,100),caption:z.string().trim().max(500),categoryId:z.uuid({error:'Choose a gallery category.'}),location:line(0,120),takenOn:calendar.nullable(),tags:z.array(line(1,40)).max(10).default([]),alt:line(0,160),metaTitle:line(0,60).default(''),metaDescription:line(0,160).default('')}).strict();
export const GalleryDeclarations=z.object({ownWork:z.boolean().optional(),noSensitiveContent:z.literal(true),licenceToPublish:z.literal(true),contributorAgreement:z.literal(true)}).strict();
export const GalleryListQuery=z.object({category:z.string().trim().max(80).default(''),photographer:z.string().trim().max(100).default(''),q:z.string().trim().max(200).default(''),tag:z.string().trim().max(40).default(''),sort:z.enum(['newest','views','downloads']).default('newest'),page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:z.coerce.number().int().min(1).max(60).default(24)}).strict();
export const GalleryQueueQuery=z.object({status:z.enum(['all','draft','pending_review','changes_requested','approved','published','pending_reactivation','rejected','withdrawn','unpublished','removed_ban','inactive','deleted']).default('all'),q:z.string().trim().max(200).default(''),category:z.union([z.uuid(),z.literal('')]).default(''),photographer:z.union([z.uuid(),z.literal('')]).default(''),sort:z.enum(['newest','oldest']).default('newest'),from:calendar.optional(),to:calendar.optional(),page:z.coerce.number().int().min(1).max(100000).default(1)}).strict().refine(value=>!value.from||!value.to||value.from<=value.to,{message:'The end date cannot be before the start date.',path:['to']});
export function pktCalendar(now=new Date()){const values=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(value=>[value.type,value.value]));return {day:`${values.year}-${values.month}-${values.day}`,month:`${values.year}-${values.month}`,resetsAt:new Date(Date.UTC(+values.year,+values.month,1)-5*3600000)};}
export async function galleryQuota(userId:string,reader:GalleryReader=db){const {month,resetsAt}=pktCalendar(),[row]=await reader.select().from(schema.galleryMonthlyQuota).where(and(eq(schema.galleryMonthlyQuota.userId,userId),eq(schema.galleryMonthlyQuota.month,month))),setting=await readConfig('gallery',reader);return {used:row?.used||0,limit:setting.value.monthlyUploadLimit,month,resetsAt:resetsAt.toISOString(),maxBytes:20*1024*1024};}
/** One statement arbitrates concurrent uploads; deletion and replacement never refund a month. */
export async function consumeGalleryQuota(tx:Tx,userId:string){const quota=await galleryQuota(userId,tx);const rows=await tx.execute(sql`insert into gallery_monthly_quota(user_id,month,used,updated_at) values(${userId}::uuid,${quota.month},1,now()) on conflict(user_id,month) do update set used=gallery_monthly_quota.used+1,updated_at=now() where gallery_monthly_quota.used<${quota.limit} returning used`);if(!rows.rows.length)throw new HttpError(429,'gallery_monthly_limit',`You have used this month’s ${quota.limit} uploads. Your allowance resets at midnight PKT on the first of next month.`);return {...quota,used:Number((rows.rows[0] as {used:number}).used)};}
export async function galleryCategory(id:string, reader:GalleryReader=db, forUpload=false) {
 const categories=schema.taxonomyCategories;
 const [category]=await reader.select({id:categories.id,acceptGalleryUploads:galleryControlProjection.acceptGalleryUploads})
   .from(categories).leftJoin(schema.platformSettings,joinGalleryControls)
   .where(and(eq(categories.id,id),currentGalleryCategory));
 if(!category)throw bad('Choose a current gallery category.','categoryId');
 if(forUpload&&!category.acceptGalleryUploads)throw bad('This category is closed to new uploads. Choose another category.','categoryId');
 return category;
}
export function validateGalleryReady(photo:Pick<GalleryPhoto,'title'|'caption'|'location'|'takenOn'|'alt'>){if(!photo.title.trim())throw bad('Add a title.','title');if(!photo.caption.trim())throw bad('Add a caption describing the photograph.','caption');if(!photo.location.trim())throw bad('Add the location.','location');if(!photo.takenOn||photo.takenOn>pktCalendar().day)throw bad('Choose the date taken, up to today in PKT.','takenOn');if(photo.alt.trim().length<3)throw bad('Describe the photograph for screen readers.','alt');}
export async function lockGalleryPhoto(tx:Tx,actor:AuthUser,id:string,{admin=false,permission='gallery.submit',includeDeleted=false}:{admin?:boolean;permission?:'gallery.submit'|'gallery.write_direct'|'gallery.view_all'|'gallery.edit_any'|'gallery.decide'|'gallery.publish'|'gallery.deactivate'|'gallery.delete'|'gallery.hard_delete'|'featured.manage';includeDeleted?:boolean}={}){const current=await lockRoleManagement(tx,actor,permission),[photo]=await tx.select().from(schema.galleryPhotos).where(eq(schema.galleryPhotos.id,z.uuid().parse(id))).for('update');if(!photo||!includeDeleted&&photo.deletedAt||!admin&&photo.ownerId!==current.id||photo?.status==='removed_ban'&&!isSuperAdmin(current))throw notFound('Photograph not found.');if(admin&&!current.permissions.has('gallery.view_all'))throw forbidden();return {current,photo};}
export function galleryVersion(photo:GalleryPhoto,version:number){if(photo.version!==version)throw conflict('This photograph changed. Reload its latest version before continuing.');}
export async function galleryHistory(tx:Tx,photo:GalleryPhoto,actor:AuthUser,action:string,note='',changes:Record<string,unknown>={},reasonCode?:string){await tx.insert(schema.galleryReviews).values({photoId:photo.id,actorId:actor.id,action,note,version:photo.version+1,changes,reasonCode});}
export async function invalidateGallery(){await revalidateSite(['gallery','home','authors','sitemap','featured']);}
export const galleryVisible=(g=schema.galleryPhotos)=>and(eq(g.status,'published'),eq(g.active,true),isNull(g.deletedAt),sql`${g.publishedAt}<=now()`,sql`exists(select 1 from taxonomy_categories c where c.id=${g.categoryId} and c.kind='gallery_category' and c.active and c.deleted_at is null and c.merged_into_id is null)`,sql`exists(select 1 from users u where u.id=${g.ownerId} and u.status<>'banned')`,sql`exists(select 1 from gallery_files f where f.photo_id=${g.id} and f.variant='display_2048' and f.format='jpeg' and f.is_public)`)!;
const mediaBase=()=>new URL(process.env.SITE_URL||'http://www.localhost:3001').origin;
/** Batch public projection avoids per-card account/file/config queries on gallery lists. */
export async function publicGalleryPhotos(photos:GalleryPhoto[],reader:GalleryReader=db):Promise<import('@psf/contracts').GalleryPhotoCard[]>{
 if(!photos.length)return [];
 const [categories,owners,files,setting]=await Promise.all([
  reader.select({id:schema.taxonomyCategories.id,name:schema.taxonomyCategories.name,slug:schema.taxonomyCategories.slug}).from(schema.taxonomyCategories).where(inArray(schema.taxonomyCategories.id,[...new Set(photos.map(p=>p.categoryId))])),
  reader.select({id:schema.users.id,slug:schema.profiles.slug,name:schema.users.name,displayName:schema.profiles.displayName}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(inArray(schema.users.id,[...new Set(photos.map(p=>p.ownerId))])),
  reader.select().from(schema.galleryFiles).where(and(inArray(schema.galleryFiles.photoId,photos.map(p=>p.id)),eq(schema.galleryFiles.isPublic,true))),
  readConfig('gallery',reader),
 ]);
 return photos.map(photo=>{
  const category=categories.find(c=>c.id===photo.categoryId),owner=owners.find(u=>u.id===photo.ownerId);
  const rows=files.filter(f=>f.photoId===photo.id),file=(variant:string,format:string)=>rows.find(f=>f.variant===variant&&f.format===format);
  const url=(variant:string,format:string)=>{const row=file(variant,format);return row?`${mediaBase()}/api/v1/gallery/media/${photo.id}/${variant}.${format==='jpeg'?'jpg':format}?v=${row.sha256.slice(0,16)}`:null;};
  const display=file('display_2048','jpeg');if(!category||!owner||!display)throw notFound();
  const name=photo.creditName||owner.displayName||owner.name;
  return {slug:photo.slug,title:photo.title,caption:photo.caption,location:photo.location,takenOn:photo.takenOn,tags:photo.tags,alt:photo.alt,metaTitle:photo.metaTitle,metaDescription:photo.metaDescription,
   category:{name:category.name,slug:category.slug},photographer:{slug:photo.deskCredit?null:owner.slug,name,initials:name.split(/\s+/).map(value=>[...value][0]).slice(0,2).join('')},width:display.width,height:display.height,originalWidth:photo.width,originalHeight:photo.height,
   images:{display:url('display_2048','jpeg')!,displayWebp:url('display_2048','webp'),thumb400:url('thumb_400','webp'),thumb800:url('thumb_800','webp'),thumb1200:url('thumb_1200','webp')},views:photo.views,downloads:photo.downloads,publishedAt:photo.publishedAt!.toISOString(),allowDownload:photo.allowDownload&&setting.value.allowDownloads,camera:photo.camera};
 });
}
export async function publicGalleryPhoto(photo:GalleryPhoto,reader:GalleryReader=db){return (await publicGalleryPhotos([photo],reader))[0];}
export async function publicGalleryFacets(reader:GalleryReader=db, photographer='') {
 const categories=schema.taxonomyCategories;
 const rows=await reader.select({id:categories.id,name:categories.name,slug:categories.slug,description:categories.description,
   showGalleryFilter:galleryControlProjection.showGalleryFilter,
   count:sql<number>`(select count(*)::int from gallery_photos p where p.category_id="taxonomy_categories"."id" and ${photographer?sql`exists(select 1 from profiles profile where profile.user_id=p.owner_id and profile.slug=${photographer})`:sql`true`} and p.status='published' and p.active and p.deleted_at is null and p.published_at<=now() and exists(select 1 from gallery_files f where f.photo_id=p.id and f.variant='display_2048' and f.format='jpeg' and f.is_public) and exists(select 1 from users u where u.id=p.owner_id and u.status<>'banned'))`}).from(categories).leftJoin(schema.platformSettings,joinGalleryControls)
   .where(currentGalleryCategory).orderBy(asc(categories.sortOrder),asc(categories.name));
 return {allPhotoCount:rows.reduce((sum,row)=>sum+row.count,0),
   categories:rows.filter(row=>row.showGalleryFilter).map(({showGalleryFilter:_,...category})=>category)};
}
export async function publicGalleryCategories(reader:GalleryReader=db) {
 return (await publicGalleryFacets(reader)).categories;
}
export type PublicGalleryPhoto=Awaited<ReturnType<typeof publicGalleryPhoto>>;
