import type {ReactNode} from 'react';
import {Breadcrumbs} from '@/components/PageParts';
import {PolicyToc} from './PolicyToc';
import './policy.css';
type ContentsItem={id:string;label:string};
const policies=[{label:'Editorial policy',href:'/editorial-policy'},{label:'Contributor agreement',href:'/contributor-agreement'},{label:'Privacy policy',href:'/privacy'},{label:'Terms of use',href:'/terms'},{label:'Disclaimer',href:'/disclaimer'},{label:'Copyright and takedown',href:'/copyright'},{label:'How peer review works',href:'/research/peer-review'},{label:'Cookie policy',href:'/cookies'}];
/** V2 document frame; the complete current policy and its versions remain authoritative. */
export function DocumentPage({title,eyebrow,accent,summary,currentHref,updated,effective,items,children}:{title:string;eyebrow?:string;accent?:string;summary?:string;currentHref?:string;updated?:string;effective?:string;items:ContentsItem[];children:ReactNode}){
 const date=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value.length===10?value+'T00:00:00Z':value));
 return <div className="container pol-document">
  <header className="pol-header"><Breadcrumbs items={[{name:'Home',href:'/'},{name:title,href:currentHref||'#main'}]}/>{(eyebrow||updated)&&<div className="pol-metadata">{eyebrow&&<p className="pol-eyebrow">{eyebrow}</p>}{updated&&<p className="pol-eyebrow">Last updated <time dateTime={updated}>{date(updated)}</time></p>}</div>}<h1>{title}{accent&&<> {accent}</>}</h1>{summary&&<p className="pol-summary">{summary}</p>}{effective&&<p className="pol-effective">Effective <time dateTime={effective}>{date(effective)}</time></p>}</header>
  <aside className="pol-side" aria-label="On this page"><PolicyToc items={items} otherPolicies={policies.filter(p=>p.href!==currentHref&&p.label.toLowerCase()!==title.toLowerCase())}/></aside>
  <article className="pol-body">{children}</article>
 </div>;
}
