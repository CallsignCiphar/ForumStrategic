import {NextResponse,type NextRequest} from 'next/server';
import {publicImageSource} from '../../../shared/image-sources';
/** Image cache hits still cross the current public-visibility boundary. No cookies are sent. */
export async function optimizedImageResponse(req:NextRequest){
 const values=req.nextUrl.searchParams.getAll('url'),value=values[0]||'';
 const unavailable=(status:number)=>new NextResponse('Image unavailable',{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
 if(!['GET','HEAD'].includes(req.method)||values.length!==1||value.length>1200)return unavailable(400);
 // Immutable bundled artwork is independent of publication or account visibility.
 if(/^\/(?:brand|images|_next\/static\/media)\/[\w./-]+$/.test(value)&&!value.split('/').includes('..'))return NextResponse.next();
 const source=publicImageSource(value);if(!source)return unavailable(400);
 const query=new URLSearchParams({path:source.path,...source.version?{v:source.version}:{}});
 try{
  const check=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/public-media/availability?'+query,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)});
  await check.body?.cancel();
  if(check.status!==204)return unavailable(check.status===404?404:503);
  return NextResponse.next();
 }catch{return unavailable(503);}
}
