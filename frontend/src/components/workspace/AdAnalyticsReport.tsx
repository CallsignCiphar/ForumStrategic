"use client";
import Link from 'next/link';
import { Download, Pause, Pencil } from 'lucide-react';
import { AreaChart } from './WorkspaceAreaChart';
import { Card, PageHead, Stat, Status } from './WorkspaceKit';
import { btn } from '@/components/ui';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import type {AdAnalytics,AdMetric} from '@psf/contracts';
import {adBookedProgress,adCampaignStateLabel,adCtr,adDate,adDay} from '@/lib/advertising';
const number=(v:number)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(v);
const country=(key:string)=>key==='ZZ'?'Unknown country':new Intl.DisplayNames(['en'],{type:'region'}).of(key)||key;
export function AdAnalyticsReport({report,canExport,canManage,canPause}:{report:AdAnalytics;canExport:boolean;canManage:boolean;canPause:boolean}){
 const [now,setNow]=useState(new Date(report.asOf).getTime()),[busy,setBusy]=useState(''),[error,setError]=useState(''),feedback=useRef<HTMLParagraphElement>(null),router=useRouter();
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 async function download(format:'csv'|'pdf'){
  if(busy||!canExport)return;setBusy(format);setError('');try{const response=await fetch(`/api/v1/admin/ads/campaigns/${report.campaign.id}/report?format=${format}`,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(45000)});if(!response.ok){const body=await response.json().catch(()=>null);throw Error(body?.error?.message||'The report could not be prepared. Try again.');}const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=report.campaign.number+'-results.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){setError((e as Error).name==='TimeoutError'?'The report took too long to prepare. Try again.':(e as Error).message);}finally{setBusy('');}
 }
 const remains=report.period.endsAt?new Date(report.period.endsAt).getTime()-now:0,countdown=remains>0?`Ends in ${Math.floor(remains/86400000)} days ${Math.floor(remains%86400000/3600000)} hours`:'Booked window ended';
 const bookedProgress = ['archived','deleted'].includes(report.campaign.status) ? null : adBookedProgress(report.placements, now);
 const goal=report.campaign.impressionGoal;
 const goalDue=goal&&bookedProgress!==null?Math.floor(goal*bookedProgress/100):null;
 const {unattributedImpressions,unattributedClicks}=report.pages;
 const unattributed=[
  unattributedImpressions>0&&`${number(unattributedImpressions)} viewable ${unattributedImpressions===1?'impression':'impressions'}`,
  unattributedClicks>0&&`${number(unattributedClicks)} ${unattributedClicks===1?'click':'clicks'}`,
 ].filter(Boolean).join(' and ');
 return <>
 <PageHead title={report.campaign.name} crumbs={[{label:'Campaigns',href:'/admin/ads'},{label:report.campaign.name}]}
  badge={<Status s={adCampaignStateLabel(report.campaign.status)}/>}
  desc={[report.campaign.brand,adDay(report.period.from)+' – '+adDay(report.period.to)+' PKT',report.campaign.status==='live'?countdown:null].filter(Boolean).join(' · ')}
  actions={<>{canExport&&<button className={btn('secondary','md','rounded-full')} type="button" disabled={!!busy} onClick={()=>download('pdf')}><Download className="size-4" aria-hidden/>{busy==='pdf'?'Preparing PDF…':'Export report'}</button>}
   {canPause&&['live','scheduled'].includes(report.campaign.status)&&<Link className={btn('secondary','md','rounded-full')} href={'/admin/ads/campaigns/'+report.campaign.id+'?action=pause'}><Pause className="size-4" aria-hidden/>Pause</Link>}
   {canManage&&!['archived','deleted'].includes(report.campaign.status)&&<Link className={btn('primary','md','rounded-full')} href={'/admin/ads/campaigns/'+report.campaign.id}><Pencil className="size-4" aria-hidden/>Edit</Link>}
  </>}/>
 <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
   <Stat label="Impressions" value={number(report.totals.impressions)} tone="brand"/><Stat label="Clicks" value={number(report.totals.clicks)}/><Stat label="CTR" value={adCtr(report.totals.impressions,report.totals.ctr)}/><Stat label="Daily unique viewers" value={number(report.totals.uniqueViewers)}/><Stat label="Pacing" value={bookedProgress===null?'None':number(bookedProgress)+'%'} tone="mint" sub="Booked time elapsed"/>
 </div>
 <Card title="Impressions per day" className="mt-5 mb-5" desc={adDay(report.daily[0]?.day||report.period.from)+' – '+adDay(report.daily.at(-1)?.day||report.period.to)+' · PKT'}>
  <AreaChart labels={report.daily.map(day=>adDay(day.day))} series={[{name:'Impressions',values:report.daily.map(day=>day.impressions)},{name:'Clicks',values:report.daily.map(day=>day.clicks)}]}/>
  {report.dailyTruncated&&<p className="ad-warning">The daily chart and CSV show the most recent ten years. Summary totals include all retained daily aggregates.</p>}
<details className="ad-report-data"><summary>View daily values ({report.daily.length} {report.daily.length===1?"day":"days"})</summary><div className="workspace-table-wrap" tabIndex={0}><table className="workspace-table"><thead><tr><th>Date (PKT)</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Daily unique viewers</th></tr></thead><tbody>{report.daily.map(d=><tr key={d.day}><th scope="row">{adDay(d.day)}</th><td>{number(d.impressions)}</td><td>{number(d.clicks)}</td><td>{adCtr(d.impressions,d.ctr)}</td><td>{number(d.uniqueViewers)}</td></tr>)}</tbody></table></div></details><p className="ad-chart-source">Source: PSF first-party measurement · Updated {adDate(report.asOf)} PKT</p></Card>
 <div className="mt-5 grid min-w-0 items-start gap-5 lg:grid-cols-2"><section className="workspace-panel ad-report-panel"><h2>By slot</h2><div className="workspace-table-wrap" tabIndex={0}><table className="workspace-table"><thead><tr><th>Slot / window (PKT)</th><th>Impressions</th><th>Clicks</th><th>CTR</th></tr></thead><tbody>{report.placements.map(p=><tr key={p.id}><th scope="row">{p.slot}{p.removed&&<small>Removed from current booking</small>}<small>{adDate(p.startsAt)} – {adDate(p.endsAt)}</small></th><td>{number(p.impressions)}</td><td>{number(p.clicks)}</td><td>{adCtr(p.impressions,p.ctr)}</td></tr>)}</tbody></table></div>{!report.placements.length&&<p className="workspace-empty">No placements in this campaign.</p>}</section>

 <section className="workspace-panel ad-report-panel">
  <h2>Top pages</h2>
  {report.pages.items.length ? <div className="workspace-table-wrap ad-top-pages-table" role="region" aria-label="Top advertising pages">
   <table className="workspace-table"><thead><tr><th scope="col">Page</th><th scope="col">Viewable impressions</th><th scope="col">Clicks</th></tr></thead>
    <tbody>{report.pages.items.map(page=><tr key={page.path}><th scope="row" className="break-all">{page.path}</th><td>{number(page.impressions)}</td><td>{number(page.clicks)}</td></tr>)}</tbody>
   </table>
  </div> : <div className="ad-chart-empty">No measured visits with a page available</div>}
  <p className="ad-help">Up to 10 public pages, ranked by viewable impressions. Older measurements and visits without page information remain in campaign totals.</p>
  {unattributed&&<p className="ad-help">Page unavailable for {unattributed}.</p>}
 </section>
 </div>
 <div className="my-5 grid grid-cols-2 gap-3"><Stat label="Days live" value={number(report.totals.daysLive)}/><Stat label="Avg. daily impressions" value={number(report.totals.averageDailyImpressions)}/></div>
 <p className="mt-3 text-[13px] text-ink-500">{report.measurement} A viewable impression requires at least half the creative to be visible for one second. Days live is active delivery time rounded up to whole days, including periods with no recorded traffic. The daily average uses those days.</p>
 {bookedProgress !== null && <Card title="Schedule pacing" className="mt-5" desc="Share of booked time elapsed across current placements, excluding gaps and counting overlap once.">
   <div className="flex items-center gap-3"><progress className="ad-progress min-w-0 flex-1" aria-label="Booked time elapsed" max={100} value={bookedProgress} /><strong>{number(bookedProgress)}%</strong></div>
 </Card>}
 <Card title="Viewable impression goal" className="mt-5">
  {goal ? <>
   <p className="mb-3"><strong>{number(report.totals.impressions)}</strong> of {number(goal)} viewable impressions</p>
   <progress className="ad-progress w-full" aria-label="Viewable impression goal progress" max={goal} value={Math.min(goal,report.totals.impressions)} />
   {goalDue!==null&&<p className="ad-help mt-2">{number(goalDue)} due by now at an even rate across the booked schedule.</p>}
  </> : <p className="ad-help">No viewable impression goal is set for this campaign.</p>}
 </Card>
 <div className="ad-report-breakdowns"><Breakdown title="By device" rows={report.devices.map(d=>({...d,label:d.key==='mobile'?'Mobile and tablet':'Desktop'}))}/><Breakdown title="Top 10 countries" rows={report.countries.map(d=>({...d,label:country(d.key)}))}/></div>
 <section className="workspace-panel ad-report-panel"><h2>Impressions by hour</h2><p>All recorded days combined · PKT</p><AdChart rows={report.hours.map(h=>({label:h.key.padStart(2,'0')+':00',impressions:h.impressions,clicks:h.clicks}))} title="Traffic by hour in Pakistan Standard Time"/><details className="ad-report-data"><summary>View hourly values</summary><div className="workspace-table-wrap" tabIndex={0}><table className="workspace-table"><thead><tr><th>Hour (PKT)</th><th>Impressions</th><th>Clicks</th></tr></thead><tbody>{report.hours.map(h=><tr key={h.key}><th scope="row">{h.key.padStart(2,'0')}:00</th><td>{number(h.impressions)}</td><td>{number(h.clicks)}</td></tr>)}</tbody></table></div></details></section>
 <section id="download-results" className="workspace-panel ad-report-panel scroll-mt-24"><div className="flex flex-wrap items-center justify-between gap-3"><h2>Download results</h2><button type="button" className={btn("secondary","sm","rounded-full")} onClick={()=>router.refresh()}>Refresh results</button></div><p>The PDF includes campaign details, results, the daily chart and placement, device and country tables. The CSV contains daily values.</p>{error&&<p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p>}{canExport?<div className="btn-row"><button className="btn btn-primary" disabled={!!busy} onClick={()=>download('pdf')}>{busy==='pdf'?'Preparing PDF…':'Download PDF report'}</button><button className="btn btn-outline" disabled={!!busy} onClick={()=>download('csv')}>{busy==='csv'?'Preparing CSV…':'Download daily CSV'}</button></div>:<p className="ad-help">Your role can view these results. Export permission is required to download them.</p>}</section>
 </>;
}
function Breakdown({title,rows}:{title:string;rows:(AdMetric&{label:string})[]}){return <section className="workspace-panel ad-report-panel"><h2>{title}</h2>{rows.some(r=>r.impressions||r.clicks)?<div className="workspace-table-wrap" tabIndex={0}><table className="workspace-table"><thead><tr><th>{title==='By device'?'Device':'Country'}</th><th>Impressions</th><th>Clicks</th><th>CTR</th></tr></thead><tbody>{rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th><td>{number(r.impressions)}</td><td>{number(r.clicks)}</td><td>{adCtr(r.impressions,r.ctr)}</td></tr>)}</tbody></table></div>:<div className="ad-chart-empty">No data for this period</div>}</section>;}
function AdChart({rows,title}:{rows:{label:string;impressions:number;clicks:number}[];title:string}){
 const hasData=rows.some(r=>r.impressions||r.clicks),host=useRef<HTMLElement>(null),[width,setWidth]=useState(780);
 useEffect(()=>{const el=host.current;if(!el)return;const observer=new ResizeObserver(()=>setWidth(Math.max(220,el.getBoundingClientRect().width)));observer.observe(el);return()=>observer.disconnect();},[hasData]);
 if(!hasData)return <div className="ad-chart-empty">No data for this period</div>;
 const max=Math.max(4,Math.ceil(Math.max(1,...rows.flatMap(r=>[r.impressions,r.clicks]))/4)*4),x=(i:number)=>rows.length===1?width/2:54+i/Math.max(1,rows.length-1)*(width-78),y=(n:number)=>210-n/max*180;
 return <figure ref={host} className="ad-chart"><svg viewBox={`0 0 ${width} 260`} role="img" aria-label={title+'. Exact values are available in the table below.'}>{Array.from({length:5},(_,i)=><g key={i}><line x1="54" x2={width-24} y1={y(max*i/4)} y2={y(max*i/4)} className="ad-chart-grid"/><text x="44" y={y(max*i/4)+4} textAnchor="end">{new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(max*i/4)}</text></g>)}{(['impressions','clicks'] as const).map(key=><g key={key} className={'ad-chart-'+key}><polyline points={rows.map((r,i)=>`${x(i)},${y(r[key])}`).join(' ')} fill="none" strokeWidth="2"/>{rows.map((r,i)=><circle key={r.label} cx={x(i)} cy={y(r[key])} r={rows.length>100?1.4:3}><title>{r.label} · {number(r[key])} {key}</title></circle>)}</g>)}<text x={rows.length===1?width/2:54} y="242" textAnchor={rows.length===1?"middle":"start"}>{rows[0].label}</text>{rows.length>1&&<text x={width-24} y="242" textAnchor="end">{rows.at(-1)!.label}</text>}</svg><figcaption><span className="ad-legend-impressions">Impressions</span><span className="ad-legend-clicks">Clicks</span></figcaption></figure>;
}
