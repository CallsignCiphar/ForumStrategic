import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {manageContentDeletion} from '@/server/content-deletion';
export const POST=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req),input=await body(req,z.object({editRevision:z.number().int().positive(),reason:z.string().trim().min(10).max(1000)}).strict());return ok(await manageContentDeletion(req,actor,'submission',z.uuid().parse(params.id),{action:'restore',version:input.editRevision,reason:input.reason}));});
