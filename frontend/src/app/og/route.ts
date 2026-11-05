import type {ShareCardKind} from '@psf/contracts';
import {publicationShareResponse,pageShareResponse} from '@/lib/share-response';
export const dynamic='force-dynamic';
/** Compatibility image endpoint. Published records remain authoritative; free-form branded text is never rendered. */
export async function GET(req:Request){
 const p=new URL(req.url).searchParams,kind=p.get('kind'),slug=p.get('slug');
 const invalid=[...p.keys()].some(key=>!['kind','slug','v'].includes(key))||p.getAll('kind').length!==1||p.getAll('slug').length!==1||p.getAll('v').length>1;
 if(invalid||!kind||!slug||slug.length>250||!['article','report','research','newsroom','author','gallery','photographer','page'].includes(kind))return new Response('Preview unavailable.',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
 return kind==='page'?pageShareResponse(slug):publicationShareResponse(kind as ShareCardKind,slug);
}
