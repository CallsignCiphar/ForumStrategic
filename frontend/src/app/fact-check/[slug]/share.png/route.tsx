import {api,ApiRequestError} from '@/lib/api';
import {renderFactCheckShare} from '@/lib/fact-check-image';
export const dynamic='force-dynamic';
/** The single share image for one fact check: Myth and Truth together, with a QR code to the page. */
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 if(!/^[a-z0-9-]{3,120}$/.test(slug))return new Response('Not found',{status:404});
 try{
  const image=await renderFactCheckShare(await api.factCheck(slug));
  image.headers.set('Cache-Control','public, max-age=300, s-maxage=300, stale-while-revalidate=60');
  image.headers.set('Content-Disposition','inline; filename="psf-fact-check-'+slug+'.png"');
  return image;
 }catch(error){
  if(error instanceof ApiRequestError&&error.status===404)return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  return new Response('The share image could not be made. Try again shortly.',{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
