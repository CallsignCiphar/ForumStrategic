import {api} from '@/server/route';import {ok,notFound} from '@/server/http';import {publicAuthor} from '@/server/public-profiles';
export const GET=api<{slug:string}>(async(req,{params})=>{if(params.slug.length>150)throw notFound();return ok(await publicAuthor(params.slug,new URL(req.url).searchParams),{headers:{'Cache-Control':'no-store'}});});
