import {db} from '@/db/client';
import {imageUpload} from './image-upload';
import {storePreparedImage,removeUncommittedImage,mediaUrl,type MediaRow} from './media';
import {requireUser} from './session';
import {lockRoleManagement} from './role-management';
import {forbidden} from './http';
import {audit} from './audit';
import {limit} from './rate-limit';
export async function uploadPageAsset(req:Request){const actor=await requireUser(req,'cms.edit');if(!actor.permissions.has('media.manage'))throw forbidden();await limit('cms:page-asset:'+actor.id,30,3600);const upload=await imageUpload(req,['logo','favicon','share','cms-hero','cms-section','cms-flex','collaborator-logo','timeline']);let stored:MediaRow|undefined;
 try{return await db.transaction(async tx=>{const u=await lockRoleManagement(tx,actor,'cms.edit');if(!u.permissions.has('media.manage'))throw forbidden();stored=await storePreparedImage(upload.file,upload.prepared,u.id,upload.meta,{id:upload.uploadId,executor:tx});if(!stored.replayed)await audit(req,u,'cms.page_asset_uploaded',{type:'media',id:stored.id},null,{kind:upload.kind,bytes:stored.bytes},tx);return{id:stored.id,url:mediaUrl(stored),alt:stored.alt,bytes:stored.bytes,mime:stored.mime,width:stored.width,height:stored.height};});}catch(e){await removeUncommittedImage(stored);throw e;}
}
