import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {limit} from '@/server/rate-limit';
import {inspectEditorialLinks} from '@/server/editorial-inspection';
export const POST=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req),input=await body(req,z.object({revision:z.number().int().positive(),offset:z.number().int().min(0).max(20000).default(0)}).strict());await limit('editorial-links:'+actor.id,30,900);return ok(await inspectEditorialLinks(actor,z.uuid().parse(params.id),input.revision,input.offset));});
