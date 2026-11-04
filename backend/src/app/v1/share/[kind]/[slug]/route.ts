import {z} from 'zod';
import {api} from '@/server/route';
import {ok,notFound} from '@/server/http';
import {publicShareCard} from '@/server/public-share';
export const dynamic='force-dynamic';
export const GET=api<{kind:string;slug:string}>(async(req,{params})=>{
 const kind=z.enum(['article','report','research','newsroom','author','gallery','photographer']).safeParse(params.kind);
 if(!kind.success||params.slug.length>250)throw notFound();
 return ok(await publicShareCard(kind.data,params.slug),{headers:{'Cache-Control':'no-store'}});
});
