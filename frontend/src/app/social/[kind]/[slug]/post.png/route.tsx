import {api,ApiRequestError} from '@/lib/api';
import {renderSocialPost} from '@/lib/social-post-image';
export const dynamic='force-dynamic';
/** The social post image of one live article or report. Built only from approved public data, so it is safe to share. Add ?download=1 to save it. */
export async function GET(request:Request,{params}:{params:Promise<{kind:string;slug:string}>}){
 const {kind,slug}=await params;
 if(!['article','report'].includes(kind)||!/^[A-Za-z0-9._~%-]{3,160}$/.test(slug))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 try{
  const image=await renderSocialPost(await api.share(kind as 'article'|'report',slug));
  const download=new URL(request.url).searchParams.get('download')==='1';
  image.headers.set('Cache-Control','public, max-age=120, s-maxage=120, stale-while-revalidate=60');
  image.headers.set('Content-Disposition',`${download?'attachment':'inline'}; filename="psf-${kind}-${slug.replace(/[^A-Za-z0-9-]/g,'-').slice(0,80)}.png"`);
  return image;
 }catch(error){
  if(error instanceof ApiRequestError&&[404,410].includes(error.status))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  return new Response('The social image could not be made. Try again shortly.',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'5'}});
 }
}
