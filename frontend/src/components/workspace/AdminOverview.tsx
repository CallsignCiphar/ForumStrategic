"use client";
import {useEffect,useRef,useState} from 'react';
import clsx from 'clsx';
import { AlarmClock, ArrowRight, CalendarClock, ClipboardList, Eye, FileClock, Globe2, GraduationCap,
 Inbox, Images, MousePointerClick, Radio, RefreshCw, ScrollText, Star, Timer, UserMinus, UserPlus, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type {AdminOverview as Overview,OverviewTraffic,OverviewExportSection} from '@psf/contracts';
import {accountApi} from '@/lib/auth-client';
import {workspaceDate,workspaceFullDate,STATUS_LABEL} from '@/lib/workspace';
import { formatDateRange, formatShortDate } from '@/lib/format';
import { BarList, Card, PageHead, Stat, Status } from './WorkspaceKit';
import { AreaChart } from './WorkspaceAreaChart';
import { OverviewChoropleth } from './OverviewChoropleth';
import './admin-overview.css';
const number=(n:number)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(n);
const day=(d=new Date())=>new Date(d.getTime()+5*3600000).toISOString().slice(0,10);
const country=(code:string)=>code==='ZZ'?'Unknown':new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code;
const duration=(value:number)=>{
 const seconds=Math.max(0,Math.round(value)),hours=Math.floor(seconds/3600),minutes=Math.floor((seconds%3600)/60);
 return (hours?hours+'h ':'')+minutes+'m '+String(seconds%60).padStart(2,'0')+'s';
};
const family=(f:string)=>f==='research'?'Research':f==='reports'?'Reports':'Articles';
export function AdminOverview({initial,canExport=false,canViewIp=false}:{initial:Overview;canExport?:boolean;canViewIp?:boolean}){
 const [data,setData]=useState<Overview|null>(initial),[from,setFrom]=useState(initial.from),[to,setTo]=useState(initial.to),[busy,setBusy]=useState(false),[error,setError]=useState(''),[customDates,setCustomDates]=useState(false);const request=useRef<AbortController|null>(null),errorRef=useRef<HTMLParagraphElement>(null);
 const [exporting,setExporting]=useState(''),[exportError,setExportError]=useState('');const exportRequest=useRef<AbortController|null>(null),exportFeedback=useRef<HTMLParagraphElement>(null);
 const dateForm=useRef<HTMLFormElement>(null),customTrigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>()=>{request.current?.abort();exportRequest.current?.abort();},[]);useEffect(()=>{if(error)errorRef.current?.focus();},[error]);useEffect(()=>{if(exportError)exportFeedback.current?.focus();},[exportError]);
 useEffect(()=>{
  if(!customDates)return;
  const outside=(event:PointerEvent)=>{if(!dateForm.current?.contains(event.target as Node))setCustomDates(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setCustomDates(false);customTrigger.current?.focus();}};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[customDates]);
 async function download(id:OverviewExportSection,format:'csv'|'png'){
  if(!canExport||!data||busy||exportRequest.current)return;
  const controller=new AbortController();exportRequest.current=controller;setExporting(id+format);setExportError('');const timeout=window.setTimeout(()=>controller.abort(new DOMException('The export took too long. Try again.','TimeoutError')),60000);
  try{const query=new URLSearchParams({from:data.from,to:data.to,section:id,format}),response=await fetch('/api/v1/admin/overview/export?'+query.toString(),{credentials:'same-origin',cache:'no-store',signal:controller.signal});if(!response.ok){const result=await response.json().catch(()=>null);throw Error(result?.error?.message||'The export could not be prepared.');}const blob=await response.blob();if(controller.signal.aborted)return;const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1]||'PSF-overview-'+id+'.'+format;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),60000);}
  catch(e){const timedOut=controller.signal.reason?.name==='TimeoutError';if((e as Error).name!=='AbortError'||timedOut)setExportError(timedOut?'The export took too long. Try again.':(e as Error).message);}
  finally{window.clearTimeout(timeout);if(exportRequest.current===controller){exportRequest.current=null;setExporting('');}}
 }
 const exports=(id:OverviewExportSection,label:string,chart=false)=>canExport?<div className="overview-exports" role="group" aria-label={label+' downloads'}>{(['csv',...(chart?['png']:[])] as ('csv'|'png')[]).map(format=><button key={format} type="button" className="btn btn-outline" aria-label={'Export '+label+' as '+format.toUpperCase()} disabled={busy||!!exporting} onClick={()=>void download(id,format)}>{exporting===id+format?'Preparing…':format.toUpperCase()}</button>)}</div>:null;
 async function load(a=from,b=to){request.current?.abort();const c=new AbortController();request.current=c;setBusy(true);setError('');try{const result=await accountApi<Overview>('/admin/overview?'+new URLSearchParams({from:a,to:b}),'GET',undefined,c.signal);if(!c.signal.aborted){setData(result);setFrom(a);setTo(b);}}catch(e){if(!c.signal.aborted){setData(null);setError((e as Error).message);}}finally{if(!c.signal.aborted)setBusy(false);}}
 const snapshotDate = new Date(data?.asOf || initial.asOf);
 const snapshotDay = day(snapshotDate);
 const presets = [[1, 'Today'], [7, '7d'], [30, 'Last 30 days']] as const;
 const actions = <div className="flex flex-wrap items-start gap-2">
  {initial.traffic && <form ref={dateForm} className="relative max-w-full" onSubmit={event => { event.preventDefault(); setCustomDates(false); void load(); }}>
   <div className="overview-period" role="group" aria-label="Traffic period">
    {presets.map(([days, label]) => <button key={days} type="button" aria-pressed={data?.to === snapshotDay && data?.from === day(new Date(snapshotDate.getTime() - (days - 1) * 86400000))}
     disabled={busy} onClick={() => { setCustomDates(false); void load(day(new Date(Date.now() - (days - 1) * 86400000)), day()); }}>{label}</button>)}
    <button ref={customTrigger} type="button" aria-expanded={customDates} aria-controls="overview-custom-dates" onClick={() => setCustomDates(value => !value)}>Custom</button>
   </div>
   <div id="overview-custom-dates" className="overview-custom-fields auth-form" hidden={!customDates}>
    <label>From (PKT)<input type="date" disabled={busy} value={from} max={to || snapshotDay} min="2020-01-01" required onInput={event => setFrom(event.currentTarget.value)} onChange={event => setFrom(event.target.value)} /></label>
    <label>To (PKT)<input type="date" disabled={busy} value={to} min={from} max={snapshotDay} required onInput={event => setTo(event.currentTarget.value)} onChange={event => setTo(event.target.value)} /></label>
    <button className="btn btn-primary" disabled={busy}>Apply dates</button>
    <button type="button" className="btn btn-outline" disabled={busy} onClick={()=>{
     setCustomDates(false);
     void load(day(new Date(Date.now()-89*86400000)),day());
    }}>Last 90 days</button>
    <p>Dates apply to the visitors chart and geography. Other blocks show their labelled periods.</p>
   </div>
  </form>}
  <button type="button" className="btn btn-outline overview-refresh" aria-label="Refresh overview" title="Refresh overview" disabled={busy} onClick={() => void load()}>
   <RefreshCw size={16} aria-hidden /><span className="sr-only">{busy ? 'Refreshing…' : 'Refresh overview'}</span>
  </button>
 </div>;

 const traffic = data?.traffic;
 const publishing = data && (data.content.length > 0 || data.contributors !== null);

 return <div className="admin-overview">
  <PageHead title="Overview" desc={workspaceFullDate(snapshotDate) + ' · all times PKT'} actions={actions} />
  {error && <Card><p role="alert" tabIndex={-1} ref={errorRef} className="auth-error">{error}</p><button className="btn btn-outline" onClick={() => void load()}>Try again</button></Card>}
  {exportError && <div className="auth-error mb-5 flex flex-wrap items-center gap-2"><p ref={exportFeedback} role="alert" tabIndex={-1}>{exportError}</p><button type="button" className="btn btn-ghost" onClick={()=>setExportError('')}>Dismiss</button></div>}
  {data && <div aria-busy={busy}>
   <ActionCentre actions={data.actions} asOf={snapshotDate.getTime()} />
   {traffic && <>
    <OverviewStats traffic={traffic} />
    <div className="mt-5 grid gap-5 xl:grid-cols-3">
     <TrafficChart traffic={traffic} exports={exports('traffic', 'Visitors and page views', true)} />
     <LiveNow key={data.asOf} initial={traffic.live} initialAsOf={traffic.asOf} exports={exports('live', 'Live now')} />
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-5">
     <Card className="xl:col-span-3" title="Geography" desc={formatDateRange(traffic.from, traffic.to) + ' · Daily unique visitors'} action={exports('country-map', 'Visitors by country', true)}>
      <OverviewChoropleth countries={traffic.countries} />
     </Card>
     <Card className="xl:col-span-2" title="Top countries and cities">
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1">
       <div>
        <BarList rows={traffic.countries.slice(0, 10).map(({ code, visitors }) => [country(code), visitors])} />
        {!traffic.countries.length && <p className="text-[13px] text-ink-500">No country data in this period.</p>}
        <div className="mt-2">{exports('countries', 'Top countries')}</div>
       </div>
       <div>
        <BarList rows={traffic.cities.map(entry => [[entry.city, entry.region, country(entry.country)].filter(Boolean).join(', '), entry.visitors])} />
        {!traffic.cities.length && <p className="text-[13px] text-ink-500">No city data in this period.</p>}
        <div className="mt-2">{exports('cities', 'Top cities')}</div>
       </div>
      </div>
     </Card>
    </div>
   </>}
   {(traffic || publishing) && <div className="mt-5 grid gap-5 xl:grid-cols-5">
    {traffic && <Heatmap hours={traffic.hours} exports={exports('heatmap', 'Visitors by hour and day', true)} />}
    {publishing && <Publishing data={data} />}
   </div>}
   {(traffic || data.content.length > 0) && <div className="mt-5 grid gap-5 xl:grid-cols-2">
    {traffic && <Card title="Top content, last 7 days" action={<div className="flex flex-wrap items-center gap-2">
     <Link href="/admin/analytics" className="text-sm font-semibold text-brand-700">Analytics</Link>{exports('top-content', 'Top content')}
    </div>} pad={false}>
     {traffic.top.length ? <ul className="px-3 pt-1 pb-3">{traffic.top.map((item, index) => (
      <li key={item.id}><Link href={item.href} className="flex items-center gap-4 rounded-2xl px-3 py-3 hover:bg-canvas">
       <span className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-[13px] font-bold text-ink-500 tabular-nums">{index + 1}</span>
       <span className="min-w-0 flex-1"><span className="block truncate text-[14.5px] font-semibold">{item.title}</span><span className="block text-[12.5px] text-ink-500">{item.author} · {item.type}</span></span>
       <span className="font-semibold tabular-nums" aria-label={number(item.reads) + ' reads'}>{number(item.reads)}</span>
      </Link></li>
     ))}</ul> : <p className="p-6 text-[13px] text-ink-500">No measured reads in this period.</p>}
    </Card>}
    {data.content.length > 0 && <Card title="Recent submissions" desc="Latest 10 · areas available to your role" action={<div className="flex flex-wrap items-center gap-2">
     <Link href={'/admin/'+data.content[0].family+'?status='} className="text-sm font-semibold text-brand-700" aria-label={'View all '+family(data.content[0].family).toLowerCase()+' submissions'}>View all <ArrowRight className="inline size-4" aria-hidden/></Link>
     {exports('recent-submissions', 'Recent submissions')}
    </div>} pad={false}>
     {data.recent.length ? <ul className="px-3 pt-1 pb-3">{data.recent.map(item => (
      <li key={item.id}><Link href={item.href} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-3 hover:bg-canvas">
       <FileClock className="size-5 shrink-0 text-brand-600" aria-hidden />
       <span className="min-w-0 flex-1"><span className="block truncate text-[14.5px] font-semibold">{item.title}</span><span className="block text-[12px] text-ink-500">
        {item.code} · {item.type} · {workspaceDate(item.submittedAt)}{canViewIp && <> · {item.country ? country(item.country) : 'Unknown'}</>}
       </span></span><Status s={STATUS_LABEL[item.status] || item.status} />
      </Link></li>
     ))}</ul> : <p className="p-6 text-[13px] text-ink-500">No submissions yet in your sections.</p>}
    </Card>}
   </div>}
   {traffic && <details className="mt-6 text-[13px] text-ink-500"><summary className="cursor-pointer font-semibold">About these measurements</summary>
    <p className="mt-2">Updated {workspaceDate(data.asOf)}</p>
    {traffic.notes.map(note => <p key={note} className="mt-2">{note}</p>)}
   </details>}
  </div>}
 </div>;
}

const actionIcons: Record<string, LucideIcon> = {
 'deletion-requests': UserMinus, applications: UserPlus, articles: ClipboardList, reports: ScrollText, 'research-new': GraduationCap,
 'research-decisions': GraduationCap, 'research-approval': GraduationCap, gallery: Images, overdue: AlarmClock, inbox: Inbox, featured: Star,
 campaigns: CalendarClock, globe: Globe2,
};
const actionOrder = ['applications', 'articles', 'reports', 'research-new', 'research-decisions', 'research-approval', 'gallery', 'overdue', 'inbox', 'featured', 'campaigns', 'globe'];
const primaryActions = new Set(actionOrder);
function ActionCentre({ actions, asOf }: { actions: Overview['actions']; asOf: number }) {
 const waitLabel=(value:string)=>{
  const hours=Math.floor(Math.max(0,asOf-Date.parse(value))/3600000);
  const days=Math.floor(hours/24);
  return days?days+(days===1?' day':' days'):hours?hours+(hours===1?' hour':' hours'):'less than an hour';
 };
 const primary = actionOrder.flatMap(key => actions.filter(action => action.key === key));
 const other = actions.filter(action => !primaryActions.has(action.key));
 const tiles = (items: Overview['actions']) => <ul className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3 2xl:grid-cols-4">
  {items.map(action => {
   const Icon = actionIcons[action.key] ?? FileClock;
   const urgent = ['overdue', 'featured', 'globe'].includes(action.key) && action.count > 0;
   return <li key={action.key}><Link prefetch={false} href={action.href} className="group flex h-full flex-col items-start gap-2.5 rounded-2xl bg-white/6 p-3 ring-1 ring-white/10 transition hover:bg-white/12 sm:flex-row sm:items-center sm:gap-3">
    <span className={clsx("grid size-11 shrink-0 place-items-center rounded-xl font-serif text-[20px] font-semibold tabular-nums", urgent ? "bg-danger-700 text-white" : "bg-white text-brand-900")}>{number(action.count)}</span>
    <span className="min-w-0 flex-1"><span className="block text-[13px] leading-snug font-semibold sm:text-[14px]">{action.label}</span>
     {action.oldestAt && action.count > 0 && <time className="block text-[12px] text-white/65" dateTime={action.oldestAt} title={workspaceDate(action.oldestAt)}>Oldest waiting {waitLabel(action.oldestAt)}</time>}
    </span><Icon className="hidden size-4 shrink-0 text-white/45 group-hover:text-mint-300 sm:block" aria-hidden />
   </Link></li>;
  })}
 </ul>;
 return <section className="rounded-[28px] bg-brand-900 p-5 text-white sm:p-6" aria-labelledby="overview-action-title">
  <h2 className="flex items-center gap-2 text-[17px] font-semibold" id="overview-action-title">Action centre
   <span className="grid h-6 place-items-center rounded-full bg-mint-500 px-2 text-[12px] font-bold text-brand-950">{number(actions.reduce((total, action) => total + action.count, 0))}</span>
  </h2>
  {primary.length > 0 && tiles(primary)}
  {other.length > 0 && (!primary.length ? tiles(other) : <details className="mt-3 text-[13px]"><summary className="cursor-pointer rounded-lg font-semibold text-mint-300">More queues · {number(other.reduce((total, action) => total + action.count, 0))} need attention</summary>{tiles(other)}</details>)}
  {!actions.length && <div className="mt-4 rounded-2xl bg-white/6 p-4"><p>No editorial queues are included in your current permissions.</p><Link className="text-mint-300 underline" href="/admin/account">Open your account</Link></div>}
 </section>;
}

function OverviewStats({ traffic }: { traffic: OverviewTraffic }) {
 const metrics = [['visitors', 'Visitors', Users], ['views', 'Page views', Eye], ['reads', 'Reads', MousePointerClick], ['averageTime', 'Avg. time on page', Timer]] as const;
 return <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Today's traffic">
  {metrics.map(([key, label, icon]) => {
   const value = traffic.today[key], previous = traffic.previous[key];
   const delta = previous ? (value >= previous ? '+' : '−') + number(Math.abs((value - previous) / previous * 100)) + '%' : undefined;
   return <Stat key={key} label={label} value={key === 'averageTime' ? duration(value) : number(value)} icon={icon} delta={delta}
    sub={delta ? 'vs same time last week' : 'No previous baseline'} />;
  })}
 </div>;
}

function TrafficChart({ traffic, exports }: { traffic: OverviewTraffic; exports: React.ReactNode }) {
 const series = traffic.series;
 return <Card className="xl:col-span-2" title="Visitors and page views" desc={formatDateRange(traffic.from, traffic.to) + ' · PKT'}
  action={<div className="flex flex-wrap items-center gap-2"><Link href="/admin/analytics" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">Analytics<ArrowRight className="size-4" aria-hidden /></Link>{exports}</div>}>
  <AreaChart labels={series.map(row => formatShortDate(row.day + 'T12:00:00Z').split(' ').slice(0, 2).join(' '))}
   series={[{ name: 'Page views', values: series.map(row => row.views) }, { name: 'Visitors', values: series.map(row => row.visitors) }]} />
  <p className="mt-2 text-[12px] text-ink-500">Source: Pakistan Strategic Forum first-party analytics</p>
  <details className="mt-3 text-[13px]"><summary className="cursor-pointer">View exact daily values</summary>
   <div className="workspace-table-wrap mt-2" tabIndex={0} role="region" aria-label="Exact daily traffic values"><table className="workspace-table"><thead><tr><th>Day · PKT</th><th>Visitors</th><th>Page views</th></tr></thead>
    <tbody>{series.map(row => <tr key={row.day}><th scope="row">{row.day}</th><td>{number(row.visitors)}</td><td>{number(row.views)}</td></tr>)}</tbody>
   </table></div>
  </details>
 </Card>;
}

function Heatmap({ hours, exports }: { hours: OverviewTraffic['hours']; exports: React.ReactNode }) {
 const peak = Math.max(1, ...hours.map(hour => hour.visitors));
 const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
 const ramp = ['#f0f8f3', '#dff1e6', '#bfe3cc', '#86cba1', '#3fa96a', '#10703a', '#04411f'];
 const [hover, setHover] = useState('');
 return <Card className="xl:col-span-3" title="Visitors by hour and day" desc="Last 4 weeks · PKT" action={exports}>
  <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Hourly visitor heatmap">
   <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-[2px]">
    <caption className="sr-only">Measured daily unique visitors by hour and day of week. Zero means no recorded visits.</caption>
    <thead className="sr-only"><tr><th scope="col">Day</th>{Array.from({ length: 24 }, (_, hour) => <th key={hour} scope="col">{String(hour).padStart(2, '0')}:00</th>)}</tr></thead>
    <tbody>{days.map((name, index) => <tr key={name}>
     <th scope="row" className="w-10 text-left text-[12px] font-normal text-ink-500">{name}</th>
     {hours.filter(hour => hour.weekday === index + 1).map(hour => {
      const label = name + ' ' + String(hour.hour).padStart(2, '0') + ':00 · ' + number(hour.visitors) + ' visitors';
      return <td key={hour.hour} onPointerEnter={() => setHover(label)} onPointerLeave={() => setHover('')}
       className="h-6 rounded-[4px]" style={{ background: ramp[Math.min(6, Math.floor(hour.visitors / peak * 6.99))] }}><span className="sr-only">{number(hour.visitors)}</span></td>;
     })}
    </tr>)}</tbody>
    <tfoot aria-hidden="true"><tr><td />{['00', '06', '12', '18'].map(hour => <td key={hour} colSpan={6} className="text-[11px] text-ink-500">{hour}</td>)}</tr></tfoot>
   </table>
  </div>
  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-500">
   <span>{hover || 'Hover a cell for the count'}</span>
   <span className="flex items-center gap-1.5">Fewer{ramp.map(color => <span key={color} className="size-3 rounded-[3px]" style={{ background: color }} />)}More</span>
  </div>
  {!hours.some(hour => hour.visitors) && <p className="mt-2 text-[13px] text-ink-500">No measured visits in the last four weeks.</p>}
 </Card>;
}

function Publishing({ data }: { data: Overview }) {
 const total = (key: 'published' | 'live' | 'submitted' | 'approved' | 'decided') => data.content.reduce((sum, item) => sum + item[key], 0);
 const metrics = [
  ...(data.content.length ? [['Total live items', number(total('live'))]] : []),
  ...(data.contributors !== null ? [['Active contributors', number(data.contributors)]] : []),
  ...(data.content.length ? [['Approval rate', total('decided') ? number(total('approved') / total('decided') * 100) + '%' : 'None'], ['Submissions this month', number(total('submitted'))]] : []),
 ];
 return <Card className="xl:col-span-2" title="Publishing">
  <dl className="grid grid-cols-2 gap-3">
   {data.content.length > 0 && <div className="col-span-2 rounded-2xl bg-mint-100 p-4">
    <dt className="text-[13px] text-ink-600">Published this month</dt><dd className="font-serif text-[34px] leading-tight font-semibold tabular-nums">{number(total('published'))}</dd>
    <dd className="text-[12.5px] text-ink-600">{data.content.map(item => number(item.published) + ' ' + family(item.family).toLowerCase()).join(' · ')}</dd>
   </div>}
   {metrics.map(([label, value]) => <div key={label} className="rounded-2xl bg-canvas p-4"><dt className="text-[12.5px] text-ink-500">{label}</dt><dd className="font-serif text-[24px] font-semibold tabular-nums">{value}</dd></div>)}
  </dl>
  <p className="mt-3 text-[12px] text-ink-500">Publication totals cover the sections available to your role. Dates use PKT.</p>
 </Card>;
}

function LiveNow({ initial, initialAsOf, exports }: { initial: OverviewTraffic['live']; initialAsOf: string; exports: React.ReactNode }) {
 const [data, setData] = useState(initial);
 const [error, setError] = useState('');
 const [at, setAt] = useState(initialAsOf);
 const request = useRef<AbortController | null>(null);
 async function refresh() {
  if (document.hidden) return;
  request.current?.abort();
  const controller = new AbortController();
  request.current = controller;
  try {
   const result = await accountApi<{live: OverviewTraffic['live']; asOf: string}>('/admin/overview/live', 'GET', undefined, controller.signal);
   if (!controller.signal.aborted) { setData(result.live); setAt(result.asOf); setError(''); }
  } catch (cause) {
   if (!controller.signal.aborted) setError((cause as Error).message);
  }
 }
 useEffect(() => {
  const timer = window.setInterval(refresh, 30000);
  window.addEventListener('focus', refresh);
  return () => { clearInterval(timer); request.current?.abort(); window.removeEventListener('focus', refresh); };
 }, []);
 return <Card title="Live now" desc="Visitors in the last 5 minutes" action={<div className="flex flex-wrap items-center gap-2">
  {!error && <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-700"><span className="size-2 animate-pulse-dot rounded-full bg-mint-500" />Live</span>}
  {exports}
 </div>}>
  {error ? <><p role="alert">{error}</p><button className="btn btn-outline mt-3" onClick={() => void refresh()}>Try again</button></> : <>
   <p className="font-serif text-[48px] leading-none font-semibold tabular-nums">{number(data.visitors)}</p>
   {data.pages.length ? <ul className="mt-5 space-y-2.5" aria-label="Currently active pages">
    {data.pages.map(page => <li key={page.path} className="flex items-center gap-3 text-[13.5px]">
     <Radio className="size-4 shrink-0 text-brand-500" aria-hidden /><Link href={page.path} className="flex-1 truncate font-mono text-[12.5px] text-ink-700" title={page.path}>{page.path}</Link>
     <span className="font-semibold tabular-nums">{number(page.visitors)}</span>
    </li>)}
   </ul> : <p className="mt-5 text-[13px] text-ink-500">No measured active pages.</p>}
   <p className="mt-4 text-[12px] text-ink-500">Updated {workspaceDate(at)} · refreshes every 30 seconds</p>
  </>}
 </Card>;
}
