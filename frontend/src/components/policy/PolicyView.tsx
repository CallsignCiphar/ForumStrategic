import {sectionImage} from '@/lib/cms-public';
import {currentPolicy} from "@/lib/page-content";
import { CookieSettingsButton } from "@/components/CookieConsent";
import Link from "next/link";
import {Printer} from "lucide-react";
import { Fragment,type ReactNode } from "react";
import { DocumentPage } from "./DocumentPage";
import { JsonLd } from "@/components/JsonLd";
import { type Policy, type PolicyBlock } from "@/lib/policies";
import { breadcrumbSchema, graph } from "@/lib/schema";
import { siteUrl } from "@/lib/site";
import {btn} from '@/components/ui';
import "./policy.css";

/** Inline markup: **bold** and [text](href). Content is our own, but nothing is injected as raw HTML. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const b = p.match(/^\*\*([^*]+)\*\*$/);
        if (b) return <strong key={i}>{b[1]}</strong>;
        const l = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (l) return l[2].startsWith("/") ? <Link key={i} href={l[2]}>{l[1]}</Link> : <a key={i} href={l[2]}>{l[1]}</a>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

export function PolicyBlockView({ b,labelledBy }: { b: PolicyBlock;labelledBy?:string }) {
  if (typeof b === "string") return <p><Inline text={b} /></p>;
  if ("list" in b) return <ul className="pol-list">{b.list.map((x) => <li key={x}><Inline text={x} /></li>)}</ul>;
  if ("note" in b) return <p className="pol-note"><Inline text={b.note} /></p>;
  return (
    <div className="pol-table" data-columns={b.table.head.length} role="region" aria-labelledby={labelledBy} aria-label={labelledBy?undefined:"Policy table"} tabIndex={0}>
      <table aria-labelledby={labelledBy}>
        <thead><tr>{b.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{b.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row"><Inline text={c} /></th> : <td key={j}><span className="pol-cell-label" aria-hidden="true">{b.table.head[j]}</span><Inline text={c} /></td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export async function PolicyView({policy:baseline,additional=[],path}:{policy:Policy;path?:string;additional?:{id:string;label:string;content:ReactNode}[]}){
 const [p,heroImage]=await Promise.all([currentPolicy(baseline.slug),sectionImage('policies.hero')]),currentPath=path||`/${p.slug}`,crumbs=[{name:'Home',href:'/'},{name:p.title,href:currentPath}];
 return <>
  <DocumentPage backgroundImage={heroImage} currentHref={currentPath} title={p.title} summary={p.summary} updated={p.updated} effective={p.effective} actions={p.slug==='cookies'&&<CookieSettingsButton label="Change cookie settings" className={btn(heroImage?'light':'primary','md','rounded-full')}/>} items={[...p.sections.map((s,i)=>({id:s.id,label:`${i+1}. ${s.title}`})),...additional.map(s=>({id:s.id,label:s.label}))]}>
   <section className="pol-short" aria-labelledby="pol-short-h"><h2 id="pol-short-h">In short</h2><ul>{p.inShort.map(x=><li key={x}><Inline text={x}/></li>)}</ul></section>
   {p.sections.map((s,i)=><section key={s.id} id={s.id} className="pol-sec" aria-labelledby={`${s.id}-h`}><h2 id={`${s.id}-h`}><span className="pol-num">{i+1}.</span> {s.title}</h2>{s.body.map((b,j)=><PolicyBlockView key={j} b={b} labelledBy={`${s.id}-h`}/>)}{p.slug==='cookies'&&s.id==='control'&&<CookieSettingsButton label="Change cookie settings" className="btn btn-outline"/>}</section>)}
   {additional.map(s=><div key={s.id} className="pol-extra">{s.content}</div>)}
   <aside className="pol-contact" aria-label="Questions"><h2>Questions about this policy?</h2><p>Use the contact form to reach the team.</p><ul><li><span>Privacy and your data</span><Link href="/contact?reason=General+enquiry#message">Contact PSF</Link></li><li><span>Corrections</span><Link href="/corrections#message">Request a correction</Link></li><li><span>Editorial and everything else</span><Link href="/contact?reason=Editorial#message">Editorial enquiry</Link></li></ul><p className="pol-print-note"><Printer size={16} aria-hidden/>Use your browser to print or save as PDF</p></aside>
  </DocumentPage>
  <JsonLd data={graph({'@type':'WebPage','@id':siteUrl(currentPath),url:siteUrl(currentPath),name:p.title,description:p.summary,...p.kicker?{genre:p.kicker}:{},datePublished:p.effective,dateModified:p.updated,inLanguage:'en-GB'},breadcrumbSchema(crumbs))}/>
 </>;
}
