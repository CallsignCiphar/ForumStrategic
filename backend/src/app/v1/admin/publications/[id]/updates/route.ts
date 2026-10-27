import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {listPublicationUpdates,decidePublicationUpdate,UpdateDecisionInput} from '@/server/publication-updates';
export const GET=api<{id:string}>(async(req,{params})=>ok(await listPublicationUpdates(await requireUser(req),z.uuid().parse(params.id),'admin',new URL(req.url).searchParams)));
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req);await limit('publication-update-decision:'+u.id,60,900);return ok(await decidePublicationUpdate(req,u,z.uuid().parse(params.id),await body(req,UpdateDecisionInput)));});
