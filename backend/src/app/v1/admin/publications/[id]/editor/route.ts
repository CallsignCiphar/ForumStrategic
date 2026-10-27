import {z} from 'zod';
import {body,ok} from '@/server/http';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {limit} from '@/server/rate-limit';
import {editingView,PublicationEditAction,savePublicationDraft,restorePublicationDraft} from '@/server/publication-editing';
import {loadPost,publishNow} from '@/server/cms';
import {conflict} from '@/server/http';
export const GET=api<{id:string}>(async(req,{params})=>ok(await editingView(await requireUser(req),z.uuid().parse(params.id))));
export const POST=api<{id:string}>(async(req,{params})=>{
 const u=await requireUser(req),id=z.uuid().parse(params.id);await limit('publication-edit:'+u.id,90,900);const input=await body(req,PublicationEditAction,1000000);
 if(input.action==='save'){const {action,...draft}=input;await savePublicationDraft(req,u,id,draft);}
 else if(input.action==='restore'){const {action,...restore}=input;await restorePublicationDraft(req,u,id,restore);}
 else {const p=await loadPost(id);if(p.version!==input.version)throw conflict('This publication changed. Reload before publishing.');await publishNow(req,p,u,input.reason);}
 return ok(await editingView(u,id));
});
