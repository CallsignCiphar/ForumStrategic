'use client';
import Link from 'next/link';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ReportChart} from './ReportChart';
import {accountApi} from '@/lib/auth-client';
import {contentHref} from '@/lib/site';
import type {AnalyticsSection,ContributorReadership} from '@psf/contracts';
export type ContributorReadershipData=ContributorReadership;
type StatusCounts={published:number;review:number;drafts:number;changes:number;rejected:number};
const count=(value:number)=>value.toLocaleString('en-GB');
const day=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value.includes('T')?value:value+'T12:00:00+05:00'));
export function ContributorReadership({data:initial,counts,publishedLinks=[],pipeline,actions,activity}:{data:ContributorReadershipData;counts:StatusCounts;publishedLinks?:{label:string;href:string}[];pipeline?:ReactNode;actions?:ReactNode;activity?:ReactNode}){
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const controller=useRef<AbortController|null>(null),requested=useRef<30|90>(initial.range),feedback=useRef<HTMLParagraphElement>(null),recoveryHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{setData(initial);requested.current=initial.range;},[initial]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 async function load(range:30|90){const recover=!!error;controller.current?.abort();const request=new AbortController();controller.current=request;requested.current=range;setBusy(true);setError('');try{const report=await accountApi<ContributorReadershipData>('/portal/readership?range='+range,'GET',undefined,request.signal);if(!request.signal.aborted){setData(report);if(recover)requestAnimationFrame(()=>recoveryHeading.current?.focus({preventScroll:true}));}}catch(e){if(!request.signal.aborted)setError((e as Error).message);}finally{if(!request.signal.aborted)setBusy(false);}}
 const period=day(data.from)+' – '+day(data.to)+' · PKT',top=[...data.items].sort((a,b)=>b.periodReads-a.periodReads||b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id)).slice(0,5);
 const section:AnalyticsSection={id:'traffic',tab:'Audience',title:'Daily reads',columns:[{key:'day',label:'Day (PKT)'},{key:'reads',label:'Reads'}],rows:data.series,chart:{kind:'line',label:'day',value:'reads'}};
 const delta=data.changePercent===null?'No reads in the previous 30 days':(data.changePercent>0?'+':'')+data.changePercent+'% vs previous 30 days';
 return <div className="contributor-readership">
  <dl className="workspace-stats contributor-kpis">{[
   ['Published',count(counts.published),'Current published items'],['In review',count(counts.review),'Current submissions'],['Drafts',count(counts.drafts),'Saved, not submitted'],['Changes requested / Rejected',count(counts.changes)+' / '+count(counts.rejected),'Current submissions'],
  ].map(([label,value,note])=><div key={label}><dt>{label}</dt><dd>{value}</dd><small>{note}</small></div>)}</dl>
  <p className="contributor-data-note">Source: your content and PSF first-party measurement · As of {new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'}).format(new Date(data.generatedAt))} PKT. The comparison uses {day(data.comparison.from)} – {day(data.comparison.to)}.</p>
  <div className="contributor-dashboard-grid" aria-busy={busy}><div className="contributor-daily-column">
   <section className="workspace-panel analytics-section contributor-daily" aria-labelledby="my-readership"><div className="analytics-section-head"><h2 ref={recoveryHeading} tabIndex={-1} id="my-readership">Reads</h2><span>{count(data.series.reduce((sum,row)=>sum+row.reads,0))} reads</span></div><div className="contributor-range" role="group" aria-label="Readership period">{([30,90] as const).map(range=><button type="button" key={range} aria-pressed={data.range===range} disabled={busy} onClick={()=>void load(range)}>{range} days</button>)}</div>
    <p className="contributor-period">{period} · Your published items</p>
    <p className="sr-only" role="status">{busy?'Loading readership…':'Showing '+data.range+' days of readership.'}</p>
    {error&&<div className="contributor-reader-error"><p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>void load(requested.current)}>Try again</button></div>}
    <div className="contributor-read-totals"><div><span>Total reads</span><strong>{count(data.totalReads)}</strong></div><div><strong>{count(data.readsLast30)}</strong><span>last 30 days</span><small>{delta}</small></div></div>
    <ReportChart section={section}/>
    <details className="ad-report-data"><summary>View daily readership values</summary><div className="workspace-table-wrap" tabIndex={0} role="region" aria-label="Your daily readership"><table className="workspace-table"><thead><tr><th>Date (PKT)</th><th>Reads</th><th>Shares</th><th>Downloads</th></tr></thead><tbody>{data.series.map(d=><tr key={d.day}><th scope="row">{day(d.day)}</th><td>{count(d.reads)}</td><td>{count(d.shares)}</td><td>{count(d.downloads)}</td></tr>)}</tbody></table></div></details>
   </section>
   {pipeline}
  </div><aside className="contributor-action-column" aria-label="Your tasks and activity">{actions}{activity}</aside></div>
  <div className="contributor-summary-grid">
   <section className="workspace-panel contributor-top-content" aria-labelledby="my-top-content"><div className="analytics-section-head"><h2 id="my-top-content">Top content</h2><span>By reads · Last {data.range} days</span></div>{top.length?<div className="workspace-table-wrap" tabIndex={0} role="region" aria-label="Your top content"><table className="workspace-table"><thead><tr><th>Title / Type</th><th>Published</th><th>Reads</th></tr></thead><tbody>{top.map(item=><tr key={item.id}><td><Link href={contentHref({slug:item.slug,publicationKind:item.kind})}>{item.title}</Link><small>{item.kind==='research'?'Research':item.kind==='report'?'Report':'Article'}</small></td><td>{day(item.publishedAt)}</td><td>{count(item.periodReads)}</td></tr>)}</tbody></table></div>:<p className="contributor-empty">Published work and measured reads will appear here.</p>}<div className="contributor-published-links">{publishedLinks.map(link=><Link className="text-link" key={link.href} href={link.href}>{link.label} →</Link>)}</div></section>
  <section className="workspace-panel contributor-geography" aria-labelledby="my-readers-location"><div className="analytics-section-head"><h2 id="my-readers-location">Where your readers are</h2><span>Measured reads · Last {data.range} days</span></div>{data.countries.length?<div className="contributor-geo-content"><ul>{data.countries.map(country=><li key={country.code}><div><span>{country.name}</span><strong>{count(country.reads)} {country.reads===1?'read':'reads'}</strong></div><meter min={0} max={Math.max(1,data.countryReads)} value={country.reads} aria-label={country.name+' measured reads'}/></li>)}</ul><div className="contributor-geo-total"><strong>{count(data.countryReads)}</strong><p>Total measured reads in this period.</p><p className="analytics-footnote">IP-based country estimates. No raw addresses are shown.</p></div></div>:<p className="contributor-empty">Country estimates will appear when consented reads are measured.</p>}<p className="analytics-footnote">{period}. Top five country estimates from retained read events; unknown locations remain explicit. Raw IP addresses are not shown in the Portal.</p></section>
  </div>
  <p className="analytics-footnote">{data.measurement} Only your current published work and accepted bylines are included.</p>
 </div>;
}
