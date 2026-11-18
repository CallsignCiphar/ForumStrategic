'use client';
import Link from 'next/link';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {BookOpenCheck,CheckCircle2,FilePenLine,Globe2,MessageSquareText} from 'lucide-react';
import {AreaChart} from './WorkspaceAreaChart';
import {BarList,Card,Stat} from './WorkspaceKit';
import {accountApi} from '@/lib/auth-client';
import {contentHref} from '@/lib/site';
import type {ContributorReadership} from '@psf/contracts';
export type ContributorReadershipData=ContributorReadership;
type StatusCounts={published:number;review:number;drafts:number;changes:number;rejected:number};
const count=(value:number)=>value.toLocaleString('en-GB');
const day=(value:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(value.includes('T')?value:value+'T12:00:00+05:00'));
export function ContributorReadership({data:initial,counts,publishedLinks=[],pipeline,actions}:{data:ContributorReadershipData;counts:StatusCounts;publishedLinks?:{label:string;href:string}[];pipeline?:ReactNode;actions?:ReactNode}){
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const controller=useRef<AbortController|null>(null),requested=useRef<30|90>(initial.range),feedback=useRef<HTMLParagraphElement>(null),recoveryHeading=useRef<HTMLSpanElement>(null);
 useEffect(()=>{setData(initial);requested.current=initial.range;},[initial]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 async function load(range:30|90){const recover=!!error;controller.current?.abort();const request=new AbortController();controller.current=request;requested.current=range;setBusy(true);setError('');try{const report=await accountApi<ContributorReadershipData>('/portal/readership?range='+range,'GET',undefined,request.signal);if(!request.signal.aborted){setData(report);if(recover)requestAnimationFrame(()=>recoveryHeading.current?.focus({preventScroll:true}));}}catch(e){if(!request.signal.aborted)setError((e as Error).message);}finally{if(!request.signal.aborted)setBusy(false);}}
 const period=day(data.from)+' – '+day(data.to)+' · PKT',top=[...data.items].sort((a,b)=>b.periodReads-a.periodReads||b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id)).slice(0,5);
 const delta = data.changePercent === null ? "No reads in the previous 30 days" : (data.changePercent > 0 ? "+" : "") + data.changePercent + "% vs previous 30 days";
 const rangeControl = <div className="inline-flex rounded-full bg-canvas p-1" role="group" aria-label="Readership period">
  {([30,90] as const).map(range => <button type="button" key={range} aria-pressed={data.range === range} disabled={busy} onClick={() => void load(range)} className={'min-h-10 rounded-full px-2 sm:px-3 text-[13px] font-semibold whitespace-nowrap '+(data.range === range ? 'bg-white shadow-soft text-brand-800' : 'text-ink-600')}>{range} days</button>)}
 </div>;
 const stats = [
  {label:'Published',value:count(counts.published),note:'Current published items',icon:CheckCircle2},
  {label:'In review',value:count(counts.review),note:'Current submissions',icon:BookOpenCheck},
  {label:'Drafts',value:count(counts.drafts),note:'Saved, not submitted',icon:FilePenLine},
  {label:'Changes requested / Rejected',value:count(counts.changes)+' / '+count(counts.rejected),note:'Current submissions',icon:MessageSquareText},
 ];
 const graphDate = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'Asia/Karachi'});
 return <div className="space-y-5">
  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">{stats.map(stat => <Stat key={stat.label} label={stat.label} value={stat.value} sub={stat.note} icon={stat.icon} />)}</div>
  <div className="grid xl:grid-cols-3 gap-5" aria-busy={busy}>
   <div className="xl:col-span-2 space-y-5 min-w-0">
    <Card title={<span ref={recoveryHeading} tabIndex={-1}>Reads</span>} desc={period} action={rangeControl}>
     <p className="sr-only" role="status">{busy ? 'Loading readership…' : 'Showing '+data.range+' days of readership.'}</p>
     {error && <div className="mb-4 space-y-3"><p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="btn btn-outline" disabled={busy} onClick={() => void load(requested.current)}>Try again</button></div>}
     <div className="flex flex-wrap items-end gap-x-6 gap-y-2 mb-4">
      <div><p className="text-[13px] text-ink-600">Total reads</p><p className="font-serif text-[34px] font-semibold tabular-nums leading-none mt-1">{count(data.totalReads)}</p></div>
      <p className="text-[14px] text-ink-600 pb-1"><span className="font-semibold text-ink-900">{count(data.readsLast30)}</span> last 30 days <span className="inline-block rounded-full bg-mint-100 px-2 py-1 text-[12.5px] font-semibold text-brand-800">{delta}</span></p>
     </div>
     <AreaChart key={data.range} labels={data.series.map(row => graphDate.format(new Date(row.day + 'T12:00:00+05:00')))} series={[{name:'Daily reads',values:data.series.map(row => row.reads)}]} />
     <p className="mt-2 text-[12px] text-ink-600">{data.measurement} Only your current published work and recorded bylines are included.</p>
     <details className="ad-report-data"><summary>View daily readership values</summary><div className="workspace-table-wrap" tabIndex={0} role="region" aria-label="Your daily readership"><table className="workspace-table"><thead><tr><th>Date (PKT)</th><th>Reads</th><th>Shares</th><th>Downloads</th></tr></thead><tbody>{data.series.map(d => <tr key={d.day}><th scope="row">{day(d.day)}</th><td>{count(d.reads)}</td><td>{count(d.shares)}</td><td>{count(d.downloads)}</td></tr>)}</tbody></table></div></details>
    </Card>
    {pipeline}
   </div>
   <aside aria-label="Your tasks and activity" className="min-w-0">{actions}</aside>
  </div>
  <div className="grid lg:grid-cols-5 gap-5">
   <Card className="lg:col-span-3" title="Top content" desc={'By reads · Last '+data.range+' days'} pad={false}>
    {top.length ? <ol className="px-2 sm:px-3 pb-3 pt-2">{top.map((item,index) => <li key={item.id}>
     <Link prefetch={false} href={contentHref({slug:item.slug,publicationKind:item.kind})} className="flex items-center gap-4 px-3 py-3 rounded-2xl hover:bg-canvas">
      <span className="size-8 rounded-full bg-canvas text-ink-600 grid place-items-center text-[13px] font-bold tabular-nums shrink-0" aria-hidden>{index+1}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold text-[14.5px] wrap-anywhere">{item.title}</span><span className="block text-[12.5px] text-ink-600">{item.kind === 'research' ? 'Research' : item.kind === 'report' ? 'Report' : 'Article'} · {day(item.publishedAt)}</span></span>
      <span className="font-semibold tabular-nums">{count(item.periodReads)}<span className="sr-only"> reads</span></span>
     </Link>
    </li>)}</ol> : <p className="p-5 sm:px-6 text-sm text-ink-600">Published work and measured reads will appear here.</p>}
    {publishedLinks.length > 0 && <div className="px-5 sm:px-6 pb-5 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-brand-700">{publishedLinks.map(link => <Link prefetch={false} className="hover:underline" key={link.href} href={link.href}>{link.label} →</Link>)}</div>}
   </Card>
   <Card className="lg:col-span-2" title="Where your readers are" desc={'Top five countries · Last '+data.range+' days'} action={<Globe2 className="size-5 text-brand-600" aria-hidden />}>
    {data.countries.length ? <><BarList rows={data.countries.map(country => [country.name,country.reads])} /><p className="mt-4 text-sm text-ink-600">{count(data.countryReads)} total measured reads in this period.</p></> : <p className="text-sm text-ink-600">Country estimates will appear when consented reads are measured.</p>}
    <p className="mt-3 text-[12px] text-ink-600">{period}. Country counts are estimates from retained read events. Unknown locations remain explicit. Raw IP addresses are not shown in the Portal.</p>
   </Card>
  </div>
  <p className="text-[12px] leading-relaxed text-ink-600">Source: your content and PSF first-party measurement · As of {new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'}).format(new Date(data.generatedAt))} PKT. The comparison uses {day(data.comparison.from)} – {day(data.comparison.to)}.</p>
 </div>;
}
