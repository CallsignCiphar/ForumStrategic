import type {ShareCardKind} from '@psf/contracts';
import {publicationShareResponse,pageShareResponse} from '@/lib/share-response';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{kind:string;slug:string}>}){
 const {kind,slug}=await params;if(kind==='page')return pageShareResponse(slug);if(!['article','report','research','newsroom','author','gallery','photographer'].includes(kind)||slug.length>250)return new Response('Preview unavailable.',{status:404});
 return publicationShareResponse(kind as ShareCardKind,slug);
}
