import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {DeletionInput,manageContentDeletion} from '@/server/content-deletion';
export const POST=api<{kind:string;id:string}>(async(req,{params})=>{const actor=await requireUser(req);await limit('content-lifecycle:'+actor.id,60,900);return ok(await manageContentDeletion(req,actor,z.enum(['publication','submission','newsroom']).parse(params.kind),z.uuid().parse(params.id),await body(req,DeletionInput)));});
