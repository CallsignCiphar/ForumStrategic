import fs from 'node:fs/promises';
import path from 'node:path';
import {and,eq,or,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import {bad,notFound} from './http';
import {MEDIA_DIR,storePreparedImage,removeUncommittedImage,toImage,mediaFileKeys,type MediaRow} from './media';
import {imageUpload} from './image-upload';
import {IMAGE_RULES} from '../../../shared/image-rules';
import {mediaUsed} from './media-usage';
import {lockRoleManagement} from './role-management';
import {audit} from './audit';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export const NEWS_IMAGE_LIMIT=IMAGE_RULES.newsroom.maxBytes;
export const newsroomMediaView=(m:typeof schema.media.$inferSelect)=>({id:m.id,...toImage(m),...(!m.isPublic?{url:`/api/v1/admin/newsroom/media/${m.id}`}:{})});
export async function validateNewsroomImage(tx:Tx,id:string|null){if(!id)return;const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id)).for('update');if(!m||!m.isPublic&&m.purpose!=='newsroom')throw bad('Choose a newsroom thumbnail or a public library image.','imageId');if(!['image/jpeg','image/png','image/webp'].includes(m.mime)||m.bytes>NEWS_IMAGE_LIMIT||m.width<640||m.height<360)throw bad('Use a JPEG, PNG or WebP thumbnail of at least 640 × 360 pixels and no more than 5 MB.','imageId');if(m.alt.trim().length<3)throw bad('Add descriptive alt text before using this thumbnail.','imageId');}
export async function publishNewsroomImage(tx:Tx,id:string|null){if(!id)return;await validateNewsroomImage(tx,id);const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id));if(m.isPublic)return;const key=m.storageKey.replace(/^private\//,'');if(key===m.storageKey)throw bad('Invalid private thumbnail storage.');await tx.update(schema.media).set({isPublic:true,storageKey:key}).where(eq(schema.media.id,id));}
/** Pictures inside a post body: any library-safe raster with alt text. */
export async function validateNewsroomBodyImages(tx:Tx,ids:string[]){for(const id of ids){const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id)).for('update');if(!m||!m.isPublic&&m.purpose!=='newsroom')throw bad('Upload the body image again, or choose a public library image.','body');if(!['image/jpeg','image/png','image/webp','image/gif'].includes(m.mime))throw bad('Use JPEG, PNG, WebP or GIF images in the body.','body');if(m.alt.trim().length<3)throw bad('Add descriptive alt text to every body image.','body');}}
export async function publishNewsroomBodyImages(tx:Tx,ids:string[]){await validateNewsroomBodyImages(tx,ids);for(const id of ids){const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id));if(m.isPublic)continue;const key=m.storageKey.replace(/^private\//,'');if(key===m.storageKey)throw bad('Invalid private image storage.');await tx.update(schema.media).set({isPublic:true,storageKey:key}).where(eq(schema.media.id,id));}}
export async function uploadNewsroomImage(req:Request,user:AuthUser){const upload=await imageUpload(req,['newsroom','body','gallery','infographic'],'newsroom');let stored:MediaRow|undefined;try{return await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'newsroom.manage');stored=await storePreparedImage(upload.file,upload.prepared,actor.id,upload.meta,{id:upload.uploadId,private:true,purpose:'newsroom',executor:tx});if(!stored.replayed)await audit(req,actor,'newsroom.thumbnail_uploaded',{type:'media',id:stored.id},null,{bytes:stored.bytes},tx);return newsroomMediaView(stored);});}catch(e){await removeUncommittedImage(stored);throw e;}}
export async function newsroomImageFile(id:string){z.uuid().parse(id);const [m]=await db.select().from(schema.media).where(and(eq(schema.media.id,id),or(eq(schema.media.purpose,'newsroom'),eq(schema.media.isPublic,true))));if(!m)throw notFound();const file=await fs.readFile(path.join(MEDIA_DIR,m.fileKey)).catch(()=>null);if(!file)throw notFound();return new Response(new Uint8Array(file),{headers:{'Content-Type':m.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Length':String(file.length)}});}
/** Only unreferenced private newsroom uploads expire; published media cannot be recalled. */
export async function purgeUnusedNewsroomImages(){
 const removed=await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const rows=await tx.select().from(schema.media).where(and(eq(schema.media.purpose,'newsroom'),eq(schema.media.isPublic,false),sql`${schema.media.createdAt}<now()-interval '7 days'`,sql`NOT ${mediaUsed(sql`${schema.media.id}`)}`)).for('update');
  const files:string[]=[];
  for(const m of rows){files.push(...await mediaFileKeys(m.id,tx));await tx.delete(schema.media).where(eq(schema.media.id,m.id));}
  return {count:rows.length,files};
 });
 // A rollback must never leave a retained row pointing at deleted bytes.
 for(const key of removed.files)await fs.unlink(path.join(MEDIA_DIR,key)).catch(e=>{if(e.code!=='ENOENT')throw e;});
 return removed.count;
}
