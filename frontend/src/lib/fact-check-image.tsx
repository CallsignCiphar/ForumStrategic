import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {ImageResponse} from 'next/og';
import {VERDICT_TONE,type FactCheckDetail,type FactImage} from '../../../shared/fact-check';
import {boundedImage,shareAssetUrl} from './og';
import {siteUrl} from './site';

/** One image carrying both sides of a fact check, sized for a social post (4:5). */
export const FACT_SHARE_SIZE={width:1080,height:1350};
const GREEN='#022C15',MID='#0b4a26',PALE='#E8EFEA',MYTH='#b42318',TRUTH='#0b6b3a';
const FRAME_H=372,IMG_W=500,IMG_H=324;
export const assets=Promise.all([
 readFile(join(process.cwd(),'src/assets/fonts/SourceSerif4-Semibold.ttf')),
 readFile(join(process.cwd(),'src/assets/fonts/Inter-SemiBold.otf')),
 readFile(join(process.cwd(),'public/brand/psf-emblem-300.png')),
]);
const PLATFORMS=['x','facebook','instagram','youtube'] as const;
export const icons=Promise.all(PLATFORMS.map(async p=>{
 const raw=await readFile(join(process.cwd(),'public/brand/social',p+'.svg'),'utf8');
 // Most icons are filled shapes; LinkedIn is drawn with strokes, so it keeps fill none and takes a white stroke.
 const svg=/fill="none"/.test(raw)?raw.replace(/currentColor/g,'#ffffff'):raw.replace('<svg ','<svg fill="#ffffff" width="48" height="48" ').replace(/<path /g,'<path fill="#ffffff" ');
 return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
}));
export async function inline(image:FactImage|null){
 const url=image&&shareAssetUrl(image.url);if(!url)return null;
 try{
  const bytes=await boundedImage(await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)}));if(!bytes)return null;
  const out=await sharp(bytes,{limitInputPixels:40_000_000}).rotate().resize({width:1200,height:1200,fit:'inside',withoutEnlargement:true}).png().toBuffer(),meta=await sharp(out).metadata();
  return {src:'data:image/png;base64,'+out.toString('base64'),width:meta.width||image.width,height:meta.height||image.height};
 }catch{return null;}
}
export const excerpt=(text:string,max:number)=>{const clean=text.replace(/\s+/g,' ').trim();if(clean.length<=max)return clean;const cut=clean.slice(0,max).replace(/\s+\S*$/,'');return cut.replace(/[,;:.\-–]+$/,'')+'…';};
const titleSize=(title:string)=>title.length>95?44:title.length>70?50:56;

function Side({kind,text,picture,stamp}:{kind:'myth'|'truth';text:string;picture:Awaited<ReturnType<typeof inline>>;stamp:{x:number;y:number;scale:number}}){
 const myth=kind==='myth',colour=myth?MYTH:TRUTH,label=myth?'MYTH':'TRUTH';
 const fit=picture?Math.min(IMG_W/picture.width,IMG_H/picture.height):1,w=picture?Math.round(picture.width*fit):IMG_W,h=picture?Math.round(picture.height*fit):IMG_H;
 return <div style={{display:'flex',width:1080,height:FRAME_H,background:myth?'#FFFFFF':PALE,alignItems:'center',padding:'0 40px',gap:36,borderTop:'1px solid #d4ddd7'}}>
  <div style={{display:'flex',width:IMG_W,height:IMG_H,alignItems:'center',justifyContent:'center',background:myth?PALE:'#FFFFFF',borderRadius:18,overflow:'hidden'}}>
   <div style={{display:'flex',position:'relative',width:w,height:h}}>
    {picture&&<img src={picture.src} width={w} height={h} style={{width:w,height:h}}/>}
    <div style={{display:'flex',position:'absolute',left:stamp.x+'%',top:stamp.y+'%',width:Math.round(w*stamp.scale/100),height:Math.round(w*stamp.scale/100/3.2),alignItems:'center',justifyContent:'center',border:`4px solid ${colour}`,borderRadius:8,background:'rgba(255,255,255,0.9)',color:colour,fontFamily:'Inter',fontSize:Math.max(14,Math.round(w*stamp.scale/100/6)),letterSpacing:3,transform:'rotate(-8deg)'}}>{label}</div>
   </div>
  </div>
  <div style={{display:'flex',flexDirection:'column',flex:1,minWidth:0}}>
   <div style={{display:'flex',alignSelf:'flex-start',padding:'6px 16px',borderRadius:4,background:colour,color:'#fff',fontFamily:'Inter',fontSize:22,letterSpacing:3}}>{label}</div>
   <div style={{display:'flex',marginTop:18,fontFamily:'Source Serif',fontSize:30,lineHeight:1.35,color:'#14211a'}}>{excerpt(text,myth?170:190)}</div>
  </div>
 </div>;
}

/** Returns null when the fact check has no public page. */
export async function renderFactCheckShare(item:FactCheckDetail){
 const url=siteUrl('/fact-check/'+item.slug),host=new URL(siteUrl('/')).host.replace(/^www\./,'');
 const [[serif,sans,emblem],social,myth,truth,qr]=await Promise.all([assets,icons,inline(item.mythImage),inline(item.truthImage),QRCode.toDataURL(url,{margin:0,width:320,errorCorrectionLevel:'M',color:{dark:GREEN,light:'#FFFFFF'}})]);
 const tone=VERDICT_TONE[item.verdict];
 const emblemSrc='data:image/png;base64,'+emblem.toString('base64');
 return new ImageResponse(<div style={{display:'flex',flexDirection:'column',width:1080,height:1350,background:'#fff',fontFamily:'Inter'}}>
  <div style={{display:'flex',height:96,alignItems:'center',justifyContent:'space-between',padding:'0 40px',background:MID,color:'#fff'}}>
   <div style={{display:'flex',alignItems:'center',gap:16}}><img src={emblemSrc} width={52} height={52} style={{width:52,height:52}}/><div style={{display:'flex',fontFamily:'Source Serif',fontSize:30}}>Pakistan Strategic Forum</div></div>
   <div style={{display:'flex',fontSize:22,letterSpacing:4}}>FACT CHECK</div>
  </div>
  <div style={{display:'flex',flexDirection:'column',height:262,padding:'28px 40px 0',background:GREEN,color:'#fff'}}>
   <div style={{display:'flex',alignSelf:'flex-start',padding:'6px 18px',borderRadius:4,borderLeft:'8px solid '+tone.fg,background:tone.bg,color:tone.fg,fontSize:22,letterSpacing:3}}>{item.verdict}</div>
   <div style={{display:'flex',marginTop:16,fontFamily:'Source Serif',fontSize:titleSize(item.title),lineHeight:1.18,textShadow:'0 2px 10px rgba(0,0,0,0.55)'}}>{excerpt(item.title,120)}</div>
  </div>
  <Side kind="myth" text={item.mythText} picture={myth} stamp={item.mythStamp}/>
  <Side kind="truth" text={item.truthText} picture={truth} stamp={item.truthStamp}/>
  <div style={{display:'flex',flex:1,alignItems:'center',justifyContent:'space-between',padding:'0 40px',background:GREEN,color:'#fff'}}>
   <div style={{display:'flex',flexDirection:'column',gap:18}}>
    <div style={{display:'flex',fontFamily:'Source Serif',fontSize:34}}>Read the full fact check</div>
    <div style={{display:'flex',fontSize:28,color:'#9fd9b6'}}>{host}/fact-check</div>
    <div style={{display:'flex',gap:16}}>{social.map((src,i)=><img key={i} src={src} width={32} height={32} style={{width:32,height:32}}/>)}</div>
   </div>
   <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:8}}>
    <div style={{display:'flex',padding:10,background:'#fff',borderRadius:14}}><img src={qr} width={150} height={150} style={{width:150,height:150}}/></div>
    <div style={{display:'flex',fontSize:18,color:'#cfe8da'}}>Scan to read the full fact check</div>
   </div>
  </div>
 </div>,{...FACT_SHARE_SIZE,fonts:[{name:'Source Serif',data:serif,weight:600,style:'normal'},{name:'Inter',data:sans,weight:600,style:'normal'}]});
}
