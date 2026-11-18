import type {ReactNode} from 'react';
import {headers} from 'next/headers';
import {ChevronDown,FileText} from 'lucide-react';
import {Breadcrumbs} from '@/components/PageParts';
import {publicPlatformConfig} from '@/lib/platform-config';
import {PolicyToc} from './PolicyToc';
import './policy.css';
type ContentsItem={id:string;label:string};
const policies=[{label:'Editorial policy',href:'/editorial-policy'},{label:'Contributor agreement',href:'/contributor-agreement'},{label:'Privacy policy',href:'/privacy'},{label:'Terms of use',href:'/terms'},{label:'Disclaimer',href:'/disclaimer'},{label:'Copyright and takedown',href:'/copyright'},{label:'How peer review works',href:'/research/peer-review'},{label:'Cookie policy',href:'/cookies'}];
/** Supplied document layout; complete current wording, dates and legal versions remain authoritative. */
export async function DocumentPage({backgroundImage,title,eyebrow,accent,summary,currentHref,updated,effective,items,actions,children}:{backgroundImage?:{url:string;width:number;height:number}|null;title:string;eyebrow?:string;accent?:string;summary?:string;currentHref?:string;updated?:string;effective?:string;items:ContentsItem[];actions?:ReactNode;children:ReactNode}){
 const date=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value.length===10?value+'T00:00:00Z':value));
 const configuration=await publicPlatformConfig(await headers()).catch(()=>null);
 const related=policies.filter(p=>p.href!==currentHref&&p.label.toLowerCase()!==title.toLowerCase()&&(configuration?.modules.research.enabled===true||!p.href.startsWith('/research/')));
 return <div className="container-site pol-document">
  <header className={'pol-header'+(backgroundImage?' pol-header-art':'')}>
   {backgroundImage&&<div className="pol-hero-art" aria-hidden="true"><img src={backgroundImage.url} width={backgroundImage.width} height={backgroundImage.height} alt=""/></div>}
   <div className="pol-header-content">
    <div className="pol-breadcrumbs"><Breadcrumbs dark={!!backgroundImage} items={[{name:'Home',href:'/'},{name:title,href:currentHref||'#main'}]}/></div>
    {(eyebrow||updated)&&<div className="pol-metadata">{eyebrow&&<p className="pol-eyebrow">{eyebrow}</p>}{updated&&<p className="pol-eyebrow"><FileText size={16} strokeWidth={1.5} aria-hidden/>Last updated <time dateTime={updated}>{date(updated)}</time></p>}</div>}
    <h1>{title}{accent&&<> {accent}</>}</h1>{summary&&<p className="pol-summary">{summary}</p>}{effective&&<p className="pol-effective">Effective <time dateTime={effective}>{date(effective)}</time></p>}
    {actions&&<div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
   </div>
  </header>
  <aside className="pol-side" aria-label="On this page"><PolicyToc items={items} otherPolicies={related} toggleIcon={<ChevronDown size={16} aria-hidden/>}/></aside>
  <article className="pol-body">{children}</article>
 </div>;
}
