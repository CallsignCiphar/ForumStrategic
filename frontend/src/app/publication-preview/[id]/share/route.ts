import {cookies,headers} from "next/headers";
import type {EditorialPreview} from "@psf/contracts";
import {privateApi} from "@/lib/account-server";
import {renderOg,boundedImage} from "@/lib/og";
import {formatDate} from "@/lib/format";
export const dynamic="force-dynamic";
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params,revision=new URL(req.url).searchParams.get('revision')||'';
 const secure={"Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow, noarchive","X-Content-Type-Options":"nosniff"};
 if(!/^[0-9a-f-]{36}$/.test(id)||!/^\d{1,10}$/.test(revision))return new Response('Unavailable preview',{status:400,headers:secure});
 const path=(new URL(req.url).searchParams.get('kind')==='publication'?'/admin/publications/':'/submissions/')+id+'/preview?revision='+revision,p=await privateApi<EditorialPreview>(path),a=p.article;
 let imageData:string|null=null;const image=p.shareImage?.url||a.image?.url;
 if(image?.startsWith('/api/v1/me/media/')){
  const jar=await cookies(),cookie=jar.getAll().filter(c=>['psf_session','__Secure-psf_session','__Host-psf_session'].includes(c.name)).map(c=>c.name+'='+c.value).join('; ');
  const incoming=await headers(),forward=new Headers({cookie});for(const key of ['x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=incoming.get(key);if(value)forward.set(key,value);}
  const r=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+image.slice(4),{headers:forward,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
  const type=r.headers.get('content-type'),bytes=await boundedImage(r);if(bytes&&type)imageData='data:'+type+';base64,'+bytes.toString('base64');
 }
 if(p.shareImage&&image?.startsWith('/api/')&&!imageData)throw Error('The selected share image is temporarily unavailable.');
 const rendered=await renderOg({title:a.title,kicker:`${a.topic.subtopic?`${a.topic.name} · ${a.topic.subtopic.name}`:a.topic.name} | ${a.format}`,meta:`By ${a.publication?.authors.map(x=>x.name).join(', ')||a.author.name} · ${p.published?formatDate(a.publishedAt):'Publication date to be assigned'}`,imageData:p.shareImage?null:imageData,overrideData:p.shareImage?imageData:null,overrideUrl:p.shareImage&&!image?.startsWith('/api/')?image:null,imageUrl:p.shareImage||image?.startsWith('/api/')?null:image});
 const bytes=await rendered.arrayBuffer();await privateApi<EditorialPreview>(path);
 return new Response(bytes,{headers:{...secure,'Content-Type':'image/jpeg'}});
}
