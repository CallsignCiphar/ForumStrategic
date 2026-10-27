import {z} from 'zod';
import {body,ok} from '@/server/http';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {restorePublicationDraft} from '@/server/publication-editing';
export const POST=api<{id:string;rid:string}>(async(req,{params})=>{const u=await requireUser(req,'posts.edit'),input=await body(req,z.object({version:z.number().int().positive()}).strict());return ok({post:await restorePublicationDraft(req,u,z.uuid().parse(params.id),{...input,revisionId:z.uuid().parse(params.rid),reason:'Restored a saved revision from the CMS.'})});});
