import type {ReactNode} from 'react';
import {PolicyToc} from './PolicyToc';
import './policy.css';
type ContentsItem={id:string;label:string};
/** The supplied policy/review reading frame: one reading column and a right contents rail. */
export function DocumentPage({title,eyebrow,accent,updated,effective,items,children}:{title:string;eyebrow?:string;accent?:string;updated?:string;effective?:string;items:ContentsItem[];children:ReactNode}){
 const date=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value.length===10?value+'T00:00:00Z':value));
 return <div className="container pol-document">
  <header className="pol-header">{eyebrow&&<p className="pol-eyebrow">{eyebrow}</p>}<h1>{title}{accent&&<> {accent}</>}</h1>{updated&&<p>Last updated <time dateTime={updated}>{date(updated)}</time></p>}{effective&&<p className="pol-effective">Effective <time dateTime={effective}>{date(effective)}</time></p>}</header>
  <aside className="pol-side" aria-label="On this page"><PolicyToc items={items}/></aside>
  <article className="pol-body">{children}</article>
 </div>;
}
