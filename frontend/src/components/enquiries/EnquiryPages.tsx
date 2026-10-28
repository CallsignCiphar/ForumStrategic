import {Breadcrumbs} from '@/components/PageParts';
import {sitePage,pageImage} from '@/lib/page-content';
import {PublicNumbers} from '@/components/info/InstitutionalPages';
import {pageValues,type CopySection} from '@/lib/page-values';
import {PageCopy} from '@/components/PageCopy';
import {PublicationDate} from '@/components/PublicationSettings';
import Link from "next/link";
import type {FormOptions,CorrectionsLog} from "@psf/contracts";
import {EnquiryForm} from "./EnquiryForm";
import {PolicyView} from "@/components/policy/PolicyView";
import {getPolicy} from "@/lib/policies";
import {formatDate} from "@/lib/format";
import "./forms.css";
function creativeSize(size:string){return /^\d+\s*[×x]\s*\d+$/.test(size)?size+"px":size;}
function PlacementSketch({size}:{size:string}){
 const [width,height]=size.split(/\s*[×x]\s*/).map(Number);
 const dimensions=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0?{width:width/5,aspectRatio:`${width} / ${height}`}:undefined;
 return <div className="ad-slot-sketch" aria-hidden><span style={dimensions}>AD</span></div>;
}
export async function ContactPage({options,reason=""}:{options:FormOptions;reason?:string}){
 const v=pageValues(await sitePage('contact'));
 return <><header className="enquiry-hero enquiry-hero-contact"><div className="container"><Breadcrumbs items={[{name:"Home",href:"/"},{name:"Contact",href:"/contact"}]} dark/>{v.text('eyebrow')&&<p className="eyebrow">{v.text('eyebrow')}</p>}<h1>{v.text('title')}{v.text('accent')&&<> {v.text('accent')}</>}</h1><p>{v.text('lede')}</p></div></header><div className="container enquiry-content"><section aria-labelledby="routing-title"><h2 id="routing-title">{v.text('routingTitle')}</h2><div className="enquiry-routing">{v.rows<{title:string;body:string;action:{label:string;href:string}}>('routes').map((r,i)=><article key={i}><h3>{r.title}</h3><p>{r.body}</p><Link href={r.action.href}>{r.action.label} →</Link></article>)}</div></section><div className="contact-form-group"><EnquiryForm key={reason} source="contact" options={options} reason={reason}/>{v.text('responseNote')&&<p className="enquiry-response-note">{v.text('responseNote')}</p>}</div></div></>;
}
export function CorrectionsPage({options,log,itemUrl=""}:{options:FormOptions;log:CorrectionsLog;itemUrl?:string}){
 return <PolicyView policy={getPolicy("corrections")!} additional={[{id:"message",label:"Request a correction",content:<EnquiryForm source="corrections" options={options} itemUrl={itemUrl}/>},{id:"corrections-log",label:"Corrections log",content:<section id="corrections-log" aria-labelledby="corrections-log-title" className="enquiry-section"><h2 id="corrections-log-title">Corrections log</h2>{log.items.length?<ol className="enquiry-log">{log.items.map(n=><li key={n.id}><Link href={n.url+"#corrections"}>{n.title}</Link><small><time dateTime={n.at}><PublicationDate value={n.at}/></time> · {n.kind[0].toUpperCase()+n.kind.slice(1)}</small><p>{n.text}</p></li>)}</ol>:<p className="enquiry-empty">No corrections have been published yet.</p>}{log.pageCount>1&&<nav className="enquiry-log-pages" aria-label="Corrections pages"><span>Page {log.page} of {log.pageCount}</span><div>{log.page>1&&<Link className="btn btn-outline" href={"/corrections?page="+(log.page-1)+"#corrections-log"}>Previous</Link>}{log.page<log.pageCount&&<Link className="btn btn-outline" href={"/corrections?page="+(log.page+1)+"#corrections-log"}>Next</Link>}</div></nav>}</section>}]}/>;
}
export function CopyrightPage({options,itemUrl=""}:{options:FormOptions;itemUrl?:string}){return <PolicyView policy={getPolicy("copyright")!} additional={[{id:"message",label:"Takedown request",content:<EnquiryForm source="copyright" options={options} itemUrl={itemUrl}/>} ]}/>;}
export async function AdvertisePage({options}:{options:FormOptions}){
 const page=await sitePage('advertise'),v=pageValues(page),enquire=v.link('enquire'),hero=pageImage(page,'heroImage');
 return <><header className="enquiry-hero"><div className="container"><Breadcrumbs items={[{name:"Home",href:"/"},{name:"Advertise",href:"/advertise"}]} dark/>{v.text('eyebrow')&&<p className="eyebrow">{v.text('eyebrow')}</p>}<h1>{v.text('title')}{v.text('accent')&&<> {v.text('accent')}</>}</h1><p>{v.text('lede')}</p><Link className="btn btn-primary" href={enquire.href}>{enquire.label}</Link>{hero&&<img className="advertise-hero-image" src={hero.url} alt={hero.alt} width={hero.width||800} height={hero.height||600}/>}</div></header><div className="container enquiry-content">
 {v.flag('showStatistics')&&<PublicNumbers statistics={page.statistics} title={v.text('statisticsTitle')}/>}
 {v.flag('showAudience')&&<section><h2>{v.text('audienceTitle')}</h2><div className="ad-audience">{v.rows<CopySection>('audience').map((a,i)=><article key={i}><h3>{a.title}</h3><p>{a.body}</p></article>)}</div></section>}
 <section><h2>{v.text('placementsTitle')}</h2>{options.placements.length?<div className="ad-placements">{options.placements.map(s=><article key={s.key}><PlacementSketch size={s.desktop}/><h3>{s.name}</h3><p className="ad-slot-sizes"><strong>Desktop: {creativeSize(s.desktop)}</strong><span>Mobile: {creativeSize(s.mobile)}</span></p><p>{s.location}</p></article>)}</div>:<p className="enquiry-empty">No placements are currently open for enquiries. <Link href="/contact">Contact PSF</Link> for more information.</p>}</section>
 <section className="ad-policy"><h2>{v.text('formatsTitle')}</h2><PageCopy text={v.text('formatsBody')}/><aside><h3>{v.text('independenceTitle')}</h3><PageCopy text={v.text('independenceBody')}/></aside></section>
 <section><h2>{v.text('processTitle')}</h2><ol className="ad-process">{v.rows<CopySection>('steps').map((s,i)=><li key={i}><h3>{s.title}</h3><p>{s.body}</p></li>)}</ol></section><EnquiryForm source="advertise" options={options}/>
 {v.flag('showFaqs')&&<section className="enquiry-faq"><h2>{v.text('faqTitle')}</h2>{v.rows<CopySection>('faqs').map((f,i)=><details key={i}><summary>{f.title}</summary><PageCopy text={f.body}/></details>)}</section>}</div></>;
}
