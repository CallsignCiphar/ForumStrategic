import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {limit} from '@/server/rate-limit';
import {manuscriptEditingView,editManuscript,ManuscriptEdit} from '@/server/manuscript-editing';
export const GET=api<{id:string}>(async(req,{params})=>ok(await manuscriptEditingView(await requireUser(req),z.uuid().parse(params.id))));
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req);await limit('manuscript-edit:'+u.id,90,900);return ok(await editManuscript(req,u,z.uuid().parse(params.id),await body(req,ManuscriptEdit,1000000)));});
