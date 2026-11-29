import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {ImageResponse} from 'next/og';
import {stagingMediaPath} from '../../../shared/image-sources';

export const OG_SIZE={width:1200,height:630};
const green='#022C15',pale='#DCE5E0',accent='#198348';
const assets=Promise.all([
 readFile(join(process.cwd(),'src/assets/fonts/SourceSerif4-Semibold.ttf')),
 readFile(join(process.cwd(),'src/assets/fonts/Inter-SemiBold.otf')),
 readFile(join(process.cwd(),'public/brand/psf-emblem-300.png')),
]);
const maxSourceBytes=20*1024*1024,maxOutputBytes=300_000;
/** Only configured PSF media paths are fetched. A submitted source URL can never become an SSRF request. */
export function shareAssetUrl(raw:string):URL|null{
 try{
  const api=new URL(process.env.API_URL||'http://localhost:4000');
  const site=new URL(process.env.SITE_URL||'http://localhost:3001');
  const gallery=new URL(raw,site);
  if(!gallery.username&&!gallery.password&&!gallery.hash&&gallery.origin===site.origin&&/^\/api\/v1\/gallery\/media\/[0-9a-f-]{36}\/(?:display_2048|thumb_1200|thumb_800|thumb_400)\.(?:jpg|webp)(?:\?v=[0-9a-f]{16})?$/.test(gallery.pathname+gallery.search))return new URL(gallery.pathname.slice(4)+gallery.search,api);

  if(/^\/api\/v1\/profile-photos\/[0-9a-f-]{36}(?:\?v=[0-9]+)?$/.test(raw))return new URL(raw.slice(4),api);
  const allowed=[api,process.env.NEXT_PUBLIC_API_URL?new URL(process.env.NEXT_PUBLIC_API_URL):api];
  const url=new URL(raw);
  if(url.username||url.password||url.hash||!['http:','https:'].includes(url.protocol))return null;
  const stagingPath=stagingMediaPath(url);
  if(stagingPath&&/^\/media\/(?:uploads|posts|catalog|publications)\//.test(stagingPath))return new URL(stagingPath+url.search,api);
  if(!allowed.some(a=>a.origin===url.origin)||!/^\/(?:media\/(?:uploads|posts|articles|images|publications)\/|v1\/profile-photos\/)/.test(url.pathname))return null;
  return url;
 }catch{return null;}
}
export async function boundedImage(response:Response):Promise<Buffer|null>{
 if(!response.ok||!response.body||Number(response.headers.get('content-length')||0)>maxSourceBytes||!/^image\/(jpeg|png|webp|gif|svg\+xml)(?:;|$)/.test(response.headers.get('content-type')||''))return null;
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>maxSourceBytes){await reader.cancel();return null;}chunks.push(part.value);}return Buffer.concat(chunks);}finally{reader.releaseLock();}
}
async function inlineImage(raw?:string|null){
 const url=raw&&shareAssetUrl(raw);if(!url)return null;
 try{const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)}),bytes=await boundedImage(response);if(!bytes)return null;
 const image=await sharp(bytes,{limitInputPixels:40_000_000}).rotate().resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).png().toBuffer();return 'data:image/png;base64,'+image.toString('base64');}catch{return null;}
}
async function jpeg(bytes:Buffer){
 for(const quality of [88,78,66,52,40,28]){const out=await sharp(bytes,{limitInputPixels:40_000_000}).rotate().resize(1200,630,{fit:'cover'}).flatten({background:green}).jpeg({quality,mozjpeg:true}).toBuffer();if(out.length<maxOutputBytes)return out;}
 throw Error('Share image could not meet the output size limit.');
}
export type OgInput={kicker:string;title:string;meta:string;imageUrl?:string|null;imageData?:string|null;overrideUrl?:string|null;overrideData?:string|null;badge?:string;kind?:'article'|'report'|'research'|'newsroom'|'author'|'photographer'|'gallery'|'page'|'static';brandName?:string;logoUrl?:string|null;revision?:string};
// Local cache holds rendered bytes only. Route callers recheck public availability even on a hit.
const rendered=new Map<string,Buffer>();
export async function renderOg(input:OgInput):Promise<Response>{
 const key=createHash('sha256').update(JSON.stringify(input)).digest('hex'),cached=rendered.get(key);
 if(cached){rendered.delete(key);rendered.set(key,cached);return imageResponse(cached);}
 const [{kicker,title,meta,kind='article',brandName='Pakistan Strategic Forum',badge},[serif,sans,emblem],image,override,logo]=await Promise.all([
  Promise.resolve(input),assets,input.imageData??inlineImage(input.imageUrl),input.overrideData??inlineImage(input.overrideUrl),inlineImage(input.logoUrl),
 ]);
 if(input.overrideUrl&&!override)throw Error('Approved share artwork is temporarily unavailable.');
 let bytes:Buffer;
 if(kind==='gallery'){
  if(!image)throw Error('Photograph preview is temporarily unavailable.');
  const logoSrc=logo||'data:image/png;base64,'+emblem.toString('base64');
  const card=new ImageResponse(<div style={{display:'flex',width:1200,height:630,background:green,color:'#fff',fontFamily:'Inter',position:'relative'}}>
   <img src={image} alt="" width={1200} height={534} style={{objectFit:'cover'}}/>
   <div style={{display:'flex',position:'absolute',left:0,bottom:96,width:1200,height:140,padding:'24px 40px',alignItems:'flex-end',backgroundImage:'linear-gradient(transparent,rgba(2,31,16,.8))'}}><span style={{fontFamily:'Source Serif',fontWeight:600,fontSize:36,lineHeight:1.1,maxWidth:1080,display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:2,overflow:'hidden'}}>{title}</span></div>
   <div style={{display:'flex',position:'absolute',left:0,bottom:0,width:1200,height:96,padding:'16px 32px',gap:18,alignItems:'center'}}><img src={logoSrc} alt="" width={58} height={58}/><div style={{display:'flex',flexDirection:'column',gap:6,maxWidth:800}}><span style={{fontFamily:'Source Serif',fontSize:26,fontWeight:600}}>{brandName}</span><span style={{fontSize:20,color:pale}}>{'© '+meta}</span></div><span style={{fontSize:18,color:'#9fe3bd',marginLeft:'auto'}}>forumstrategic.com</span></div>
  </div>,{...OG_SIZE,fonts:[{name:'Source Serif',data:serif,weight:600,style:'normal'},{name:'Inter',data:sans,weight:600,style:'normal'}]});
  bytes=await jpeg(Buffer.from(await card.arrayBuffer()));
 }
 else if(override)bytes=await jpeg(Buffer.from(override.split(',')[1],'base64'));
 else{
 const emblemSrc=logo||'data:image/png;base64,'+emblem.toString('base64'),portrait=kind==='author'||kind==='photographer',staticCard=kind==='static';
 const card=new ImageResponse(<div style={{display:'flex',width:1200,height:630,position:'relative',background:green,color:'#fff',fontFamily:'Inter',overflow:'hidden'}}>
  {image&&!portrait&&<div style={{display:'flex',position:'absolute',right:0,top:0,width:660,height:630}}><img src={image} alt="" width={660} height={630} style={{objectFit:'cover'}}/><div style={{display:'flex',position:'absolute',top:0,left:0,width:660,height:630,backgroundImage:'linear-gradient(90deg, #022C15 0%, rgba(2,44,21,.76) 25%, rgba(2,44,21,0) 78%)'}}/></div>}
  {portrait&&image&&<img src={image} alt="" width={280} height={280} style={{position:'absolute',right:64,top:184,borderRadius:140,objectFit:'cover',border:'4px solid '+accent}}/>}
  <div style={{display:'flex',position:'relative',flexDirection:'column',width:1200,height:630,padding:'44px 56px 36px',justifyContent:staticCard?'center':'space-between'}}>
   <div style={{display:'flex',alignItems:'center',gap:16,...staticCard?{flexDirection:'column',gap:28}: {}}}>
    <img src={emblemSrc} alt="" width={staticCard?150:64} height={staticCard?150:64} style={{objectFit:'contain'}}/>
    <span style={{fontFamily:'Source Serif',fontSize:staticCard?54:30,fontWeight:600,maxWidth:staticCard?1088:740,lineHeight:1.15}}>{brandName}</span>
   </div>
   {!staticCard&&<div style={{display:'flex',flexDirection:'column',gap:18,width:image?portrait?690:790:1088}}>
    <div style={{display:'flex',alignItems:'center',gap:14}}><span style={{fontSize:18,color:pale,letterSpacing:1.3,maxWidth:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{kicker}</span>{badge&&<span style={{fontSize:14,background:pale,color:green,borderRadius:4,padding:'8px 12px'}}>{badge}</span>}</div>
    <div style={{fontFamily:'Source Serif',fontWeight:600,fontSize:56,lineHeight:1.1,letterSpacing:-.5,display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:3,overflow:'hidden',textOverflow:'ellipsis'}}>{title}</div>
    <div style={{fontSize:24,color:'rgba(255,255,255,.8)',lineHeight:1.35,display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:2,overflow:'hidden',textOverflow:'ellipsis'}}>{meta}</div>
   </div>}
   {!staticCard&&<span style={{fontSize:18,color:pale,alignSelf:'flex-end'}}>forumstrategic.com</span>}
   {staticCard&&<span style={{fontSize:24,color:pale,alignSelf:'center',marginTop:28}}>forumstrategic.com</span>}
  </div><div style={{display:'flex',position:'absolute',left:0,bottom:0,width:1200,height:4,background:accent}}/>
 </div>,{...OG_SIZE,fonts:[{name:'Source Serif',data:serif,weight:600,style:'normal'},{name:'Inter',data:sans,weight:600,style:'normal'}]});
 bytes=await jpeg(Buffer.from(await card.arrayBuffer()));
 }
 if(!input.imageUrl||image){if(rendered.size>=48)rendered.delete(rendered.keys().next().value!);rendered.set(key,bytes);}
 return imageResponse(bytes);
}
function imageResponse(bytes:Buffer){return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/jpeg','Content-Length':String(bytes.length),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
