import {eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {bad} from './http';
import {storePreparedImage,removeUncommittedImage,toImage,type MediaRow} from './media';
import {imageUpload} from './image-upload';
import {lockRoleManagement} from './role-management';
import {audit} from './audit';
import type {AuthUser} from './session';
export {inertSvg} from './inert-svg';
export async function validateTaxonomyMedia(tx:Pick<typeof db,'select'>,id:string|null,kind:'hero'|'icon') {
 if(!id)return;const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id));
 if(!m||!m.isPublic||!m.alt.trim())throw bad('Choose a public image with descriptive alt text.',kind+'MediaId');
 if(kind==='icon'?(m.mime!=='image/png'||m.width!==96||m.height!==96||m.bytes>200*1024):(!['image/png','image/jpeg','image/webp'].includes(m.mime)||m.width<2400||m.height<1000||Math.abs(m.width/m.height-2.4)>.015||m.bytes>8*1024*1024))throw bad(kind==='icon'?'Choose a 96 × 96 PNG icon.':'Choose a 12:5 hero image, at least 2400 × 1000 pixels, up to 8 MB.',kind+'MediaId');
}
export async function uploadTaxonomyMedia(req:Request,user:AuthUser){
 const upload=await imageUpload(req,['topic-hero','topic-icon']);let stored:MediaRow|undefined;
 try{return await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'taxonomy.manage');stored=await storePreparedImage(upload.file,upload.prepared,actor.id,upload.meta,{id:upload.uploadId,purpose:'taxonomy',executor:tx});await validateTaxonomyMedia(tx,stored.id,upload.kind==='topic-hero'?'hero':'icon');if(!stored.replayed)await audit(req,actor,'taxonomy.image_uploaded',{type:'media',id:stored.id},null,{kind:upload.kind,bytes:stored.bytes},tx);return{id:stored.id,...toImage(stored)};});}catch(e){await removeUncommittedImage(stored);throw e;}
}
