import sharp from 'sharp';
import {and,eq,isNull,sql} from 'drizzle-orm';import {z} from 'zod';import {parse as exifParse} from 'exifr';
import {db,schema} from '@/db/client';import {slugify} from '@/lib/content';
import {GalleryMetadata,GalleryDeclarations,galleryCategory,galleryQuota,consumeGalleryQuota,validateGalleryReady,invalidateGallery,lockGalleryPhoto,galleryVersion,type GalleryPhoto} from './gallery-domain';
import {imageUpload} from './image-upload';import {bad,conflict,notFound} from './http';import {limit} from './rate-limit';import {audit} from './audit';import {lockRoleManagement} from './role-management';import type {AuthUser} from './session';import {securityContext} from './security-context';import {notify,notifyStaff} from './notifications';
import {LegalVersions,checkLegalAcceptance} from './legal-versions';import {galleryHash,writeGalleryBytes,removeUncommittedGalleryFiles} from './gallery-storage';import {galleryPerceptualHash} from './gallery-frame';
const UploadMetadata=GalleryMetadata.extend({version:z.number().int().positive().optional(),submit:z.boolean().default(false),declarations:GalleryDeclarations.optional(),legalVersions:LegalVersions.optional()}).strict().superRefine((data,context)=>{if(data.submit&&!data.legalVersions)context.addIssue({code:'custom',path:['legalVersions'],message:'Review and accept the current Contributor Agreement before submitting.'});});
const keys=['title','caption','categoryId','location','takenOn','tags','alt','metaTitle','metaDescription'] as const;
function cleanMetadata(data:z.infer<typeof GalleryMetadata>){if(new Set(data.tags.map(tag=>tag.toLocaleLowerCase('en'))).size!==data.tags.length)throw bad('Use each tag only once.','tags');return Object.fromEntries(keys.map(key=>[key,data[key]])) as z.infer<typeof GalleryMetadata>;}
/** A small explicit camera-field projection; GPS, serial numbers and raw EXIF are never returned/stored here. */
async function cameraMetadata(bytes:Buffer){try{const raw=await exifParse(bytes,{pick:['Make','Model','LensModel','FNumber','FocalLength','ExposureTime','ISO'],gps:false,xmp:false,iptc:false,icc:false});const result:Record<string,string|number>={};for(const key of ['Make','Model','LensModel','FNumber','FocalLength','ExposureTime','ISO']){const value=raw?.[key];if(typeof value==='string')result[key]=value.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,160);else if(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<10_000_000)result[key]=value;}return result;}catch{return {};}}
export async function uploadGalleryPhoto(req:Request,actor:AuthUser,replaceId?:string){
 await db.transaction(async tx=>{if(replaceId){const {photo}=await lockGalleryPhoto(tx,actor,replaceId);if(!['draft','changes_requested'].includes(photo.status))throw conflict('This photograph is not open for file changes.');}else await lockRoleManagement(tx,actor,'gallery.submit');});
 await limit('gallery:upload:'+actor.id,20,60);
 const uploaded=await imageUpload(req,['gallery-photo'],'gallery-photo');if(uploaded.prepared.edits.crop||uploaded.prepared.edits.rotation)throw bad('Upload the final photograph without a browser crop or rotation.','file');let body:unknown;try{body=JSON.parse(String(uploaded.form.get('metadata')||''));}catch{throw bad('Complete the photograph details.','metadata');}
 const input=UploadMetadata.parse(body),metadata=cleanMetadata(input),raw=Buffer.from(await uploaded.file.arrayBuffer()),sha=galleryHash(raw),requestId=uploaded.uploadId;if(!requestId)throw bad('The upload request is missing its identifier. Select the file again.','uploadId');
 if(input.submit){validateGalleryReady(metadata);GalleryDeclarations.parse(input.declarations);}
 const [perceptualHash,camera,context,preview]=await Promise.all([galleryPerceptualHash(raw),cameraMetadata(raw),securityContext(req),sharp(raw,{limitInputPixels:64_000_000}).autoOrient().resize({width:800,height:800,fit:'inside',withoutEnlargement:true}).webp({quality:78}).toBuffer({resolveWithObject:true})]),written:string[]=[];
 try{
  const saved=await db.transaction(async tx=>{
   const current=await lockRoleManagement(tx,actor,'gallery.submit');
   const [replayFile]=await tx.select().from(schema.galleryFiles).where(eq(schema.galleryFiles.id,requestId));
   const [existing]=await tx.select().from(schema.galleryPhotos).where(eq(schema.galleryPhotos.id,replaceId||requestId)).for('update');
   if(replayFile){if(!existing||existing.ownerId!==current.id||existing.deletedAt||replayFile.photoId!==existing.id||replayFile.sha256!==sha||keys.some(key=>JSON.stringify(existing[key])!==JSON.stringify(metadata[key])))throw conflict('This upload identifier was already used for different details.');return {id:existing.id,reference:existing.reference,status:existing.status,version:existing.version,replayed:true};}
   if(replaceId){if(!existing||existing.ownerId!==current.id||existing.deletedAt)throw notFound('Photograph not found.');if(!input.version)throw bad('Reload the photograph before replacing its file.','version');galleryVersion(existing,input.version);if(!['draft','changes_requested'].includes(existing.status))throw conflict('This photograph is not open for file changes.');}
   else if(existing)throw conflict('This upload identifier was already used.');
   await galleryCategory(metadata.categoryId,tx, true);
   const [duplicate]=await tx.select({id:schema.galleryPhotos.id,reference:schema.galleryPhotos.reference}).from(schema.galleryPhotos).where(and(eq(schema.galleryPhotos.ownerId,current.id),eq(schema.galleryPhotos.sha256,sha),isNull(schema.galleryPhotos.deletedAt),sql`${schema.galleryPhotos.status} not in ('withdrawn','rejected')`,replaceId?sql`${schema.galleryPhotos.id}<>${replaceId}::uuid`:undefined)).limit(1);if(duplicate)throw conflict('You have already uploaded this photograph ('+duplicate.reference+').','file');
   const quota=await consumeGalleryQuota(tx,current.id),id=replaceId||requestId,format=uploaded.prepared.mime.replace('image/',''),extension=format==='jpeg'?'jpg':format,key=`gallery/originals/${id}/${sha}.${extension}`;
   await writeGalleryBytes(key,raw);written.push(key);const now=new Date(),version=existing?existing.version+1:1;
   const legal=input.submit?await checkLegalAcceptance(tx,input.legalVersions,'agreement'):null,declarations=input.submit?{...Object.fromEntries(Object.keys(GalleryDeclarations.shape).map(key=>[key,now.toISOString()])),agreementVersion:legal!.agreement}:existing?.declarations||{};
   const values={...metadata,ownerId:current.id,width:uploaded.prepared.sourceWidth,height:uploaded.prepared.sourceHeight,originalBytes:raw.length,sha256:sha,perceptualHash,camera,version,status:input.submit?'pending_review':existing?.status||'draft',declarations,...input.submit?{submittedAt:now,submissionContext:context}: {},updatedAt:now,lastError:null};
   let photo:GalleryPhoto;
   if(existing){const originals=await tx.select().from(schema.galleryFiles).where(eq(schema.galleryFiles.photoId,id));for(const old of originals)if(old.storageKey!==key)await tx.insert(schema.galleryFileGarbage).values({storageKey:old.storageKey}).onConflictDoNothing();await tx.delete(schema.galleryFiles).where(eq(schema.galleryFiles.photoId,id));[photo]=await tx.update(schema.galleryPhotos).set(values).where(eq(schema.galleryPhotos.id,id)).returning();}
   else{await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-gallery-slugs'))`);let slug=slugify(metadata.title).slice(0,72)||'photograph';const base=slug;for(let n=2;;n++){const [used]=await tx.select({id:schema.galleryPhotos.id}).from(schema.galleryPhotos).where(eq(schema.galleryPhotos.slug,slug));if(!used)break;if(n>10000)throw conflict('Choose a different photograph title.','title');slug=base+'-'+n;}[photo]=await tx.insert(schema.galleryPhotos).values({...values,id,slug}).returning();}
   await tx.insert(schema.galleryFiles).values({id:requestId,photoId:id,variant:'original',format,storageKey:key,isPublic:false,width:photo.width,height:photo.height,bytes:raw.length,sha256:sha});
   const previewHash=galleryHash(preview.data),previewKey=`gallery/originals/${id}/${previewHash}-thumb_800.webp`;await writeGalleryBytes(previewKey,preview.data);written.push(previewKey);await tx.insert(schema.galleryFiles).values({photoId:id,variant:'thumb_800',format:'webp',storageKey:previewKey,isPublic:false,width:preview.info.width,height:preview.info.height,bytes:preview.data.length,sha256:previewHash});
   await tx.insert(schema.galleryReviews).values({photoId:id,actorId:current.id,action:replaceId?'file_replaced':'uploaded',version,note:''});
   await audit(req,current,replaceId?'gallery.photo_file_replaced':'gallery.photo_uploaded',{type:'gallery_photo',id},existing?{version:existing.version,sha256:existing.sha256}:null,{reference:photo.reference,version,sha256:sha,month:quota.month,quotaUsed:quota.used},tx);
   if(input.submit){
    await tx.insert(schema.galleryReviews).values({photoId:id,actorId:current.id,action:'submitted',version,note:''});
    await notify(tx,{userId:current.id,kind:'gallery_submission_received',category:'submissions',email:false,title:'Photograph submitted for review',body:`${photo.reference} · ${photo.title}`,href:'/portal/contributions/'+id,permission:'gallery.submit',dedupeKey:`gallery-receipt:${id}:${version}`});
    await notifyStaff(tx,'gallery.decide',{kind:'gallery_photo_submitted',category:'editorial',title:'A new photograph is ready for review',body:photo.title,href:'/admin/gallery/'+id,dedupeKey:'gallery-review:'+id+':'+version});
    await audit(req,current,'gallery.photo_submitted',{type:'gallery_photo',id},null,{reference:photo.reference,version,agreementVersion:legal!.agreement},tx);
   }
   return {id,reference:photo.reference,status:photo.status,version,replayed:false};
  });
  return {...saved,quota:await galleryQuota(actor.id)};
 }catch(error){await removeUncommittedGalleryFiles(written);throw error;}
}
