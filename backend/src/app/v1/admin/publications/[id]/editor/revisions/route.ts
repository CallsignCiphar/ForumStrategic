import {z} from 'zod';
import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {publicationRevisionPage} from '@/server/publication-editing';
export const GET=api<{id:string}>(async(req,{params})=>{
 const input=z.object({after:z.uuid().optional()}).parse(Object.fromEntries(new URL(req.url).searchParams));
 return ok(await publicationRevisionPage(await requireUser(req),z.uuid().parse(params.id),input.after));
});
