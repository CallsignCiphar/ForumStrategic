import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {listPublicationUpdates,createPublicationUpdate,UpdateRequestInput} from '@/server/publication-updates';
export const GET=api<{id:string}>(async(req,{params})=>ok(await listPublicationUpdates(await requireUser(req,'account.self'),z.uuid().parse(params.id),'author',new URL(req.url).searchParams)));
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,'account.self');await limit('publication-update:'+u.id,20,900);const result=await createPublicationUpdate(req,u,z.uuid().parse(params.id),await body(req,UpdateRequestInput));return ok(result,{status:result.replayed?200:201});});
