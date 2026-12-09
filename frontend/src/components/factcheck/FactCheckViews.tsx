import Link from 'next/link';
import {ArrowRight,ExternalLink} from 'lucide-react';
import {VERDICT_TONE,type FactCheckCard,type FactImage,type FactSource,type FactStamp} from '../../../../shared/fact-check';
import '@/styles/fact-check.css';

const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'});
export const factDate=(iso:string)=>date.format(new Date(iso));
export const factHref=(slug:string)=>'/fact-check/'+slug;

export function VerdictPill({verdict}:{verdict:FactCheckCard['verdict']}){
 const tone=VERDICT_TONE[verdict];
 return <span className="fc-pill" style={{background:tone.bg,color:tone.fg}}>{verdict}</span>;
}
/** The whole image is always shown; the stamp sits where the editor placed it. */
export function StampedImage({image,kind,stamp,priority=false}:{image:FactImage;kind:'myth'|'truth';stamp:FactStamp;priority?:boolean}){
 return <div className="fc-public-frame" style={{aspectRatio:image.width+'/'+image.height}}>
  <img src={image.url} alt={image.alt} width={image.width} height={image.height} loading={priority?'eager':'lazy'} decoding="async"/>
  <span className={'fc-stamp fc-stamp-'+kind} aria-hidden style={{left:stamp.x+'%',top:stamp.y+'%',width:stamp.scale+'%'}}>{kind==='myth'?'MYTH':'TRUTH'}</span>
 </div>;
}
function Thumb({image,kind}:{image:FactImage|null;kind:'myth'|'truth'}){
 return <span className={'fc-thumb fc-thumb-'+kind}>{image&&<img src={image.url} alt="" width={image.width} height={image.height} loading="lazy" decoding="async"/>}<span className="fc-thumb-label">{kind==='myth'?'Myth':'Truth'}</span></span>;
}
export function FactCheckCardView({item}:{item:FactCheckCard}){
 return <article className="card card-hover fc-card">
  <Link href={factHref(item.slug)} className="fc-card-link" aria-label={item.title}>
   <span className="fc-pair"><Thumb image={item.mythImage} kind="myth"/><Thumb image={item.truthImage} kind="truth"/></span>
   <span className="fc-card-body">
    <span className="fc-card-meta"><VerdictPill verdict={item.verdict}/><time dateTime={item.publishedAt}>{factDate(item.publishedAt)}</time>{item.topic&&<span>{item.topic.name}</span>}</span>
    <span className="fc-card-title">{item.title}</span>
    {item.summary&&<span className="fc-card-summary">{item.summary}</span>}
    <span className="fc-card-more">Read the fact check<ArrowRight className="size-4" aria-hidden/></span>
   </span>
  </Link>
 </article>;
}
export function SourceLine({source}:{source:FactSource}){
 if(!source.label&&!source.url)return null;
 return <p className="fc-source"><span>Source</span>{source.url?<a href={source.url} target="_blank" rel="noopener noreferrer nofollow">{source.label||new URL(source.url).hostname}<ExternalLink className="size-3.5" aria-hidden/></a>:<strong>{source.label}</strong>}</p>;
}
