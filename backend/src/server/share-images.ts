import {and,eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import type {ShareImageSettings} from '@psf/contracts';
import {lockRoleManagement} from './role-management';
import {assertPublicationAccess} from './publication-access';
import {newsroomAuthorAvailable} from './newsroom';
import {publicEditorImage} from './editor-media';
import {mediaLookup} from './media';
import type {PublicationRecord} from '@psf/contracts';
import {IMAGE_RULES,imageMatchesRule} from '../../../shared/image-rules';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound,HttpError} from './http';
import {revalidateSite} from './revalidate';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export type ShareTarget='publication'|'newsroom';
export const ShareImageInput=z.object({
  version:z.number().int().nonnegative(),recordVersion:z.number().int().positive(),
  mediaId:z.uuid().nullable(),mediaVersion:z.number().int().positive().nullable(),
}).strict().refine(v=>(v.mediaId===null)===(v.mediaVersion===null),{message:'Choose an image version.',path:['mediaVersion']});
const target=(kind:ShareTarget,id:string)=>kind==='publication'?eq(schema.publicationShareImages.postId,id):eq(schema.publicationShareImages.newsroomId,id);

async function record(tx:Tx,u:AuthUser,kind:ShareTarget,id:string,mutate=false){
  if(kind==='publication'){
    const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for(mutate?'update':'share');
    if(!post)throw notFound();
    const {family}=await assertPublicationAccess(tx,u,post);
    let canManage=false;
    try{await assertPublicationAccess(tx,u,post,'publish');canManage=true;}catch(e){if(mutate||!(e instanceof HttpError)||![403,409].includes(e.status))throw e;}
    return {version:post.version,canManage,fallback:(post.live||post).publication,path:post.status==='published'&&post.publishedAt&&post.publishedAt<=new Date()?`/${family}/${post.slug}`:null};
  }
  if(!u.permissions.has('newsroom.manage'))throw forbidden();
  const [news]=await tx.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.id,id),newsroomAuthorAvailable())).for(mutate?'update':'share');
  if(!news||news.purgedAt)throw notFound();
  const canManage=!news.deletedAt&&news.status!=='deleted';
  if(mutate&&!canManage)throw conflict('Restore this newsroom post before changing its share image.');
  return {version:news.version,canManage,fallback:null,path:news.status==='published'&&news.publishedAt&&news.publishedAt<=new Date()?`/newsroom/${news.slug}`:null};
}
async function present(tx:Tx,u:AuthUser,kind:ShareTarget,id:string,r:Awaited<ReturnType<typeof record>>):Promise<ShareImageSettings>{
  const [saved]=await tx.select().from(schema.publicationShareImages).where(target(kind,id));
  const ref=saved?{id:saved.mediaId,version:saved.mediaVersion}: {id:r.fallback?.shareMediaId,version:r.fallback?.shareImageVersion};
  const image=ref.id&&ref.version?await publishedShareImage(ref.id,ref.version,tx):null;
  return {id,kind,version:saved?.version||0,recordVersion:r.version,image:image?{id:ref.id!,version:ref.version!,...image}:null,canManage:r.canManage,canUpload:u.permissions.has('media.manage'),publicPath:r.path};
}
export async function shareImageSettings(actor:AuthUser,kind:ShareTarget,id:string){return db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,'account.self'),r=await record(tx,u,kind,id);
  return present(tx,u,kind,id,r);
});}
export async function saveShareImage(req:Request,actor:AuthUser,kind:ShareTarget,id:string,input:z.infer<typeof ShareImageInput>){
  const result=await db.transaction(async tx=>{
    const u=await lockRoleManagement(tx,actor,'account.self'),r=await record(tx,u,kind,id,true);
    if(r.version!==input.recordVersion)throw conflict('This publication changed. Reload its current details before saving a share image.');
    const [old]=await tx.select().from(schema.publicationShareImages).where(target(kind,id)).for('update');
    if((old?.version||0)!==input.version)throw conflict('The share image changed. Reload the current image before saving.');
    if(input.mediaId){
      const [parent]=await tx.select().from(schema.media).where(eq(schema.media.id,input.mediaId)).for('share');
      const image=parent?await publicEditorImage(input.mediaId,input.mediaVersion!,tx):null;
      if(!image||!imageMatchesRule(image,IMAGE_RULES.share)||image.width!==1200||image.height!==630)throw bad('Choose a published 1200 × 630 JPG or PNG share image, no larger than 1 MB.','mediaId');
    }
    if((old||!r.fallback?.shareMediaId)&&(old?.mediaId||null)===input.mediaId&&(old?.mediaVersion||null)===input.mediaVersion)return present(tx,u,kind,id,r);
    const values={mediaId:input.mediaId,mediaVersion:input.mediaVersion,version:(old?.version||0)+1,updatedBy:u.id,updatedAt:new Date()};
    if(old)await tx.update(schema.publicationShareImages).set(values).where(eq(schema.publicationShareImages.id,old.id));
    else await tx.insert(schema.publicationShareImages).values({...values,...kind==='publication'?{postId:id}:{newsroomId:id}});
    await audit(req,u,'publication.share_image_changed',{type:kind,id},old?{mediaId:old.mediaId,mediaVersion:old.mediaVersion,version:old.version}:null,values,tx);
    return present(tx,u,kind,id,r);
  });
  await revalidateSite(['articles','newsroom']);return result;
}
/** Resolve the exact approved bytes to a public version, including promoted contributor uploads. */
async function publishedShareImage(id:string,version:number,reader:Pick<typeof db,'select'>=db){
 if(!await publicEditorImage(id,version,reader))return null;
 return (await mediaLookup([{id,version}],{reader}))(id,version);
}
/** Caller must first prove the parent record is currently public and supply its live snapshot. */
export async function approvedShareImage(kind:ShareTarget,id:string,fallback?:PublicationRecord|null){
 const [saved]=await db.select().from(schema.publicationShareImages).where(target(kind,id));
 const ref=saved?{id:saved.mediaId,version:saved.mediaVersion}:{id:fallback?.shareMediaId,version:fallback?.shareImageVersion};
 const image=ref.id&&ref.version?await publishedShareImage(ref.id,ref.version):null;
 return {image,revision:saved?`${saved.version}:${saved.updatedAt.toISOString()}`:ref.id?`contributor:${ref.id}:${ref.version}`:''};
}

/** Caller has already checked current access to this publication's editorial preview. */
export async function previewShareImage(id:string,fallback:PublicationRecord|null|undefined,reader:Pick<typeof db,'select'>){
 const [saved]=await reader.select().from(schema.publicationShareImages).where(target('publication',id));
 const ref=saved?{id:saved.mediaId,version:saved.mediaVersion}:{id:fallback?.shareMediaId,version:fallback?.shareImageVersion};
 return ref.id&&ref.version?(await mediaLookup([{id:ref.id,version:ref.version}],{reader,privateUrls:true}))(ref.id,ref.version):null;
}
