import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {and,eq,isNull,lte,or,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {MEDIA_DIR} from './media';
import {imageUpload} from './image-upload';
import {lockRoleManagement} from './role-management';
import {lockAccount,type AccountTransaction} from './account-security';
import {targetUser} from './guard';
import {accountIsAvailable} from './account-state';
import {conflict,forbidden,notFound} from './http';
import {audit} from './audit';
import {requireUser,type AuthUser} from './session';
import {limit} from './rate-limit';
type Photo=typeof schema.profilePhotos.$inferSelect;
const present=(p:Photo)=>({id:p.id,url:'/api/v1/profile-photos/'+p.id,alt:p.alt,credit:p.credit,width:p.width,height:p.height});
export async function photoTarget(tx:AccountTransaction,u:AuthUser,id:string){
 const actor=await lockRoleManagement(tx,u,id===u.id?'account.self':'users.edit');
 if(id===actor.id){await lockAccount(tx,actor);return actor;}
 const {user}=await targetUser(actor,id,false,tx);if(!accountIsAvailable(user))throw conflict('Photos can be uploaded only for active accounts.');
 return actor;
}
export async function uploadProfilePhoto(req:Request,id?:string,invitation=false,kind:'profile'|'profile-cover'='profile'){
 const user=await requireUser(req,invitation?'users.create':id?'users.edit':'account.self'),target=invitation?null:id||user.id;
 const authorize=(tx:AccountTransaction)=>invitation?lockRoleManagement(tx,user,'users.create'):photoTarget(tx,user,target!);
 const presentUpload=(p:Photo)=>({...present(p),...invitation?{url:'/api/v1/admin/invitations/photos/'+p.id}:{}});
 if(id===user.id)throw forbidden('Use your own profile to change your photo.');
 await db.transaction(authorize);await limit('profile:photo:'+user.id,20,3600);
 const upload=await imageUpload(req,[kind],kind),sha=createHash('sha256').update(upload.prepared.bytes).digest('hex'),requestId=upload.uploadId||randomUUID();let key:string|undefined;
 try{return await db.transaction(async tx=>{
  const actor=await authorize(tx),[prior]=await tx.select().from(schema.profilePhotos).where(eq(schema.profilePhotos.id,requestId));
  if(prior){if(prior.kind!==kind||prior.userId!==target||prior.uploadedBy!==actor.id||prior.sha256!==sha||prior.alt!==upload.meta.alt||prior.credit!==upload.meta.credit||prior.expiresAt&&prior.expiresAt<=new Date())throw conflict('This photo request has already been used. Select the photo again.');return {media:presentUpload(prior)};}
  key='profiles/'+randomUUID()+'.'+upload.prepared.extension;await fs.mkdir(path.dirname(path.join(MEDIA_DIR,key)),{recursive:true});await fs.writeFile(path.join(MEDIA_DIR,key),upload.prepared.bytes,{flag:'wx',mode:0o600});
  const [saved]=await tx.insert(schema.profilePhotos).values({id:requestId,kind,userId:target,uploadedBy:actor.id,fileKey:key,mime:upload.prepared.mime,bytes:upload.prepared.bytes.length,width:upload.prepared.width,height:upload.prepared.height,sha256:sha,alt:upload.meta.alt,credit:upload.meta.credit,expiresAt:new Date(Date.now()+86400000)}).returning();
  await audit(req,actor,'account.profile_photo_uploaded',{type:invitation?'invitation_photo':'user',id:target||saved.id},null,{photoId:saved.id},tx);return {media:presentUpload(saved)};
 });}catch(e){if(key){const [committed]=await db.select({id:schema.profilePhotos.id}).from(schema.profilePhotos).where(eq(schema.profilePhotos.fileKey,key));if(!committed)await fs.unlink(path.join(MEDIA_DIR,key)).catch(()=>{});}throw e;}
}
/** Never uses an untrusted path. Read authorization is rechecked after disk I/O by the caller. */
export async function photoBytes(photo:Photo){return fs.readFile(path.join(MEDIA_DIR,photo.fileKey)).catch(()=>null);}
export async function privatePhoto(tx:AccountTransaction,actor:AuthUser,id:string){
 const [photo]=await tx.select().from(schema.profilePhotos).where(eq(schema.profilePhotos.id,id));if(!photo?.userId||photo.expiresAt&&photo.expiresAt<=new Date())throw notFound();
 try{await photoTarget(tx,actor,photo.userId);}catch{throw notFound();}return photo;
}
export async function purgeProfilePhotos(){
 return db.transaction(async tx=>{await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
 const photos=await tx.select().from(schema.profilePhotos).where(and(or(and(isNull(schema.profilePhotos.userId),isNull(schema.profilePhotos.expiresAt)),lte(schema.profilePhotos.expiresAt,new Date())),sql`not exists (select 1 from profiles p where p.photo_id=${schema.profilePhotos.id} or p.cover_photo_id=${schema.profilePhotos.id})`)).for('update');let deleted=0;
 for(const photo of photos){try{await fs.unlink(path.join(MEDIA_DIR,photo.fileKey));}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')continue;}await tx.delete(schema.profilePhotos).where(eq(schema.profilePhotos.id,photo.id));deleted++;}return deleted;
 });
}

/** Application readers see only the applicant's currently attached photo, through the guarded application URL. */
export async function applicationProfilePhoto(req:Request,applicationId:string){
 const actor=await requireUser(req,'applications.view');
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'applications.view');if(current.permissions.has('research.review'))throw notFound();
  const [row]=await tx.select({photo:schema.profilePhotos}).from(schema.contributorApplications).innerJoin(schema.profiles,eq(schema.profiles.userId,schema.contributorApplications.userId)).innerJoin(schema.profilePhotos,eq(schema.profilePhotos.id,schema.profiles.photoId)).where(and(eq(schema.contributorApplications.id,applicationId),or(isNull(schema.profilePhotos.expiresAt),sql`${schema.profilePhotos.expiresAt}>now()`)));
  if(!row)throw notFound();return row.photo;
 });
}

/** A staged photo is visible only to the uploader while they still have invitation permission. */
export async function invitationPhoto(req:Request,id:string){
 const user=await requireUser(req,'users.create');return db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,'users.create'),[photo]=await tx.select().from(schema.profilePhotos).where(eq(schema.profilePhotos.id,id));
  if(!photo||photo.userId||photo.uploadedBy!==actor.id||!photo.expiresAt||photo.expiresAt<=new Date())throw notFound();return photo;
 });
}
