import {workspaceDate} from '@/lib/workspace';
import {ExternalLink,Link2,GraduationCap} from 'lucide-react';
import {SocialIcon} from '../SocialLinks';
import {PROFILE_PLATFORMS,type ProfilePlatform} from '../../../../shared/profile-links';
const labels:Record<string,string>={socialLinks:'Social links',declarations:'Transparency declarations',declarationAcceptedAt:'Declarations accepted (PKT)',affiliationType:'Affiliation',firstName:'First name',lastName:'Last name',email:'Email',institution:'Institution',designation:'Designation',expertise:'Expertise',statement:'Writing background',publications:'Previous publications',profileUrl:'Professional profile',department:'Department',programme:'Programme / degree',graduationStatus:'Graduation status',graduationYear:'Graduation year',registrationNumber:'Registration / roll number',orcid:'ORCID',profileUrls:'Professional profiles',interests:'Research interests',purpose:'Why PSF'};
function Value({value}:{value:unknown}){
 if(Array.isArray(value))return value.length?<ul>{value.map((v,i)=><li key={i}><Value value={v}/></li>)}</ul>:<>Not provided</>;
 if(value&&typeof value==='object')return <dl>{Object.entries(value).map(([key,item])=><div key={key}><dt>{({platform:'Platform',url:'Profile',ownWork:'Original work and rights',noSensitiveContent:'No sensitive operational content',licenceToPublish:'Publication, framing and personal downloads',contributorAgreement:'Contributor Agreement'} as Record<string,string>)[key]||key}</dt><dd>{typeof item==='boolean'?item?'Confirmed':'Not confirmed':typeof item==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(item)&&Number.isFinite(Date.parse(item))?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'}).format(new Date(item)):<Value value={item}/>}</dd></div>)}</dl>;
 if(typeof value!=='string'&&typeof value!=='number')return <>Not provided</>;
 const text=String(value);
 return /^https?:\/\//i.test(text)?<a className="application-profile-link" href={text} target="_blank" rel="noopener noreferrer nofollow">{text}<span className="sr-only"> (opens in a new tab)</span></a>:<>{text||'Not provided'}</>;
}
/** Display actual stored fields; review data is never rendered as an editable-looking form. */
export function ApplicationFields({data}:{data:Record<string,unknown>}){
 return <dl className="workspace-record application-display-fields">{Object.keys(labels).filter(key=>key in data).map(key=><div key={key} data-application-field={key}><dt>{labels[key]}</dt><dd><Value value={key==='graduationStatus'?({enrolled:'Currently enrolled',graduated:'Graduated',professional:'Not applicable (faculty / professional)'} as Record<string,string>)[String(data[key])]||data[key]:data[key]}/></dd></div>)}</dl>;
}
export function ApplicationSocialLinks({value}:{value:unknown}){
 const links=Array.isArray(value)?value.filter((v):v is {platform:string;url:string}=>!!v&&typeof v==='object'&&typeof v.platform==='string'&&typeof v.url==='string'):[];
 if(!links.length)return <p>No social profiles supplied.</p>;
 return <ul className="application-social-links" role="list">{links.map((link,index)=>{
  const platform=Object.hasOwn(PROFILE_PLATFORMS,link.platform)?link.platform as ProfilePlatform:'other';let safe=false,display=link.url;
  try{const url=new URL(link.url);safe=['http:','https:'].includes(url.protocol)&&!url.username&&!url.password;display=url.hostname+url.pathname+url.search+url.hash;}catch{/* Historical malformed values remain visible as text, never an unsafe navigation. */}
  const content=<><span className="application-social-icon">{['instagram','facebook','x','youtube','linkedin'].includes(platform)?<SocialIcon platform={platform as 'instagram'|'facebook'|'x'|'youtube'|'linkedin'}/>:platform==='google_scholar'?<GraduationCap size={20} aria-hidden/>:<Link2 size={20} aria-hidden/>}</span><span className="application-social-copy"><strong>{PROFILE_PLATFORMS[platform]}</strong><span>{display}</span></span>{safe&&<><ExternalLink size={16} aria-hidden/><span className="sr-only">Opens in a new tab</span></>}</>;
  return <li key={index}>{safe?<a href={link.url} target="_blank" rel="noopener noreferrer nofollow">{content}</a>:<div>{content}</div>}</li>;
 })}</ul>;
}

const declarationLabels={ownWork:'Original work and rights',noSensitiveContent:'No sensitive operational content',licenceToPublish:'Publication, framing and personal downloads',contributorAgreement:'Contributor Agreement'};
export function ApplicationDeclarations({declarations,acceptedAt}:{declarations:unknown;acceptedAt:unknown}){
 const values=declarations&&typeof declarations==='object'&&!Array.isArray(declarations)?declarations as Record<string,unknown>:{},dates=acceptedAt&&typeof acceptedAt==='object'&&!Array.isArray(acceptedAt)?acceptedAt as Record<string,unknown>:{};
 return <dl className="application-declaration-list">{Object.entries(declarationLabels).map(([key,label])=>{const date=dates[key],valid=typeof date==='string'&&Number.isFinite(Date.parse(date));return <div key={key}><dt>{label}</dt><dd><strong data-confirmed={values[key]===true}>{values[key]===true?'Confirmed':values[key]===false?'Not confirmed':'Not recorded'}</strong>{valid?<time dateTime={date as string}>{workspaceDate(date as string)}</time>:typeof date==='string'?<span>{date}</span>:null}</dd></div>;})}</dl>;
}
