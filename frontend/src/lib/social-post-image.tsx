import QRCode from 'qrcode';
import {ImageResponse} from 'next/og';
import type {PublicShareCard} from '@psf/contracts';
import {assets,icons,inline,excerpt} from './fact-check-image';
import {siteUrl} from './site';

/** The social post for one published article or report: card picture, headline, PSF branding, QR code. Portrait 4:5 suits Instagram, Facebook, LinkedIn and X. */
export const SOCIAL_POST_SIZE={width:1080,height:1350};
const GREEN='#022C15',MID='#0b4a26',PALE='#cfe8da';
const titleSize=(title:string)=>title.length>110?54:title.length>80?60:title.length>55?68:76;
const dateText=(value?:string)=>value?new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'}):'';

export async function renderSocialPost(card:PublicShareCard){
 const kindLabel=card.kind==='report'?'REPORT':'ARTICLE',url=siteUrl(card.canonicalPath),host=new URL(siteUrl('/')).host.replace(/^www\./,'');
 const [[serif,sans,emblem],social,picture,qr]=await Promise.all([assets,icons,inline(card.image?{...card.image,width:card.image.width||1200,height:card.image.height||800} as never:null),QRCode.toDataURL(url,{margin:0,width:320,errorCorrectionLevel:'M',color:{dark:GREEN,light:'#ffffff'}})]);
 const emblemSrc='data:image/png;base64,'+emblem.toString('base64'),by=card.authors.filter(Boolean).slice(0,2).join(', '),meta=[by,dateText(card.publishedAt)].filter(Boolean).join('  ·  ');
 return new ImageResponse(<div style={{display:'flex',flexDirection:'column',width:1080,height:1350,position:'relative',background:GREEN,fontFamily:'Inter',color:'#fff'}}>
  {picture?<img src={picture.src} width={1080} height={1130} style={{position:'absolute',left:0,top:0,width:1080,height:1130,objectFit:'cover'}}/>:<div style={{display:'flex',position:'absolute',left:0,top:0,width:1080,height:1130,background:`linear-gradient(160deg,${MID},${GREEN})`}}/>}
  <div style={{display:'flex',position:'absolute',left:0,top:0,width:1080,height:300,backgroundImage:'linear-gradient(rgba(2,31,16,0.78),rgba(2,31,16,0))'}}/>
  <div style={{display:'flex',position:'absolute',left:0,top:380,width:1080,height:750,backgroundImage:'linear-gradient(rgba(2,31,16,0),rgba(2,31,16,0.94))'}}/>
  <div style={{display:'flex',position:'absolute',left:0,top:0,width:1080,height:130,alignItems:'center',justifyContent:'space-between',padding:'0 48px'}}>
   <div style={{display:'flex',alignItems:'center',gap:18}}><img src={emblemSrc} width={68} height={68} style={{width:68,height:68}}/><div style={{display:'flex',fontFamily:'Source Serif',fontSize:34,textShadow:'0 2px 10px rgba(0,0,0,0.6)'}}>Pakistan Strategic Forum</div></div>
   <div style={{display:'flex',padding:'8px 20px',borderRadius:999,background:'#198348',fontSize:22,letterSpacing:4}}>{kindLabel}</div>
  </div>
  <div style={{display:'flex',position:'absolute',left:0,top:560,width:1080,height:570,flexDirection:'column',justifyContent:'flex-end',padding:'0 56px 48px'}}>
   {card.kicker&&<div style={{display:'flex',fontSize:26,letterSpacing:3,color:PALE,textShadow:'0 2px 8px rgba(0,0,0,0.7)'}}>{excerpt(card.kicker.toUpperCase(),60)}</div>}
   <div style={{display:'flex',marginTop:18,fontFamily:'Source Serif',fontSize:titleSize(card.title),lineHeight:1.14,letterSpacing:-1,textShadow:'0 4px 22px rgba(0,0,0,0.75), 0 1px 3px rgba(0,0,0,0.8)'}}>{excerpt(card.title,150)}</div>
   {meta&&<div style={{display:'flex',marginTop:24,fontSize:28,color:PALE,textShadow:'0 2px 8px rgba(0,0,0,0.7)'}}>{excerpt(meta,90)}</div>}
  </div>
  <div style={{display:'flex',position:'absolute',left:0,top:1130,width:1080,height:220,background:GREEN,borderTop:'6px solid #198348',padding:'22px 48px',justifyContent:'space-between'}}>
   <div style={{display:'flex',flexDirection:'column',justifyContent:'center',gap:20}}>
    <div style={{display:'flex',fontFamily:'Source Serif',fontSize:34}}>{card.kind==='report'?'Read the full report':'Read the full article'}</div>
    <div style={{display:'flex',fontSize:30,color:'#9fd9b6'}}>{host}</div>
    <div style={{display:'flex',gap:18}}>{social.map((src,i)=><img key={i} src={src} width={36} height={36} style={{width:36,height:36}}/>)}</div>
   </div>
   <div style={{display:'flex',alignItems:'flex-start',gap:20}}>
    <div style={{display:'flex',width:150,marginTop:8,fontSize:20,lineHeight:1.3,color:PALE,textAlign:'right',justifyContent:'flex-end'}}>Scan to read in full</div>
    <div style={{display:'flex',padding:9,background:'#fff',borderRadius:14}}><img src={qr} width={152} height={152} style={{width:152,height:152}}/></div>
   </div>
  </div>
 </div>,{...SOCIAL_POST_SIZE,fonts:[{name:'Source Serif',data:serif,weight:600,style:'normal'},{name:'Inter',data:sans,weight:600,style:'normal'}]});
}
