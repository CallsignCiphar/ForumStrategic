import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {ShareImageInput,shareImageSettings,saveShareImage} from '@/server/share-images';
export const GET=api<{id:string}>(async(req,{params})=>ok(await shareImageSettings(await requireUser(req),'publication',z.uuid().parse(params.id))));
export const PUT=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req);await limit('share-image:'+u.id,60,900);return ok(await saveShareImage(req,u,'publication',z.uuid().parse(params.id),await body(req,ShareImageInput)));});
