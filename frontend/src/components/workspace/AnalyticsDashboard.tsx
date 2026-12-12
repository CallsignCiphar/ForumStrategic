'use client';
import {ReportChart} from './ReportChart';
import { AnalyticsOverview } from './AnalyticsOverview';
import { PageHead } from './WorkspaceKit';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import {WorkspaceDialog} from './WorkspaceDialog';
import {useActiveTabVisibility} from './WorkspaceTabs';
import {useEffect,useRef,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import type {AnalyticsSection,AnalyticsTab,AnalyticsKpi,ReaderAnalytics,VisitorLog} from '@psf/contracts';
import {adDate} from '@/lib/advertising';
import {formatDateRange as rangeLabel} from '@/lib/format';
import {accountApi} from '@/lib/auth-client';
import {FilterBar,type FilterState} from '@/components/proto/FilterBar';
import '@/styles/analytics.css';
import './admin-overview.css';
const tabs:AnalyticsTab[]=['Audience','Content','Acquisition','Geography','Contributors','Engagement'];
const number=(v:number)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shifted=(date:string,days:number)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
const filterKeys=['from','to','compare','type','topic','subtopic','country','device'];
const initialFilters=(params:URLSearchParams,anchor:string)=>Object.fromEntries(filterKeys.map(k=>[k,params.get(k)||(k==='from'?shifted(anchor,-29):k==='to'?anchor:k==='compare'?'true':'')]));
export function AnalyticsDashboard({canExport,canViewIp,initialDay,topics=[]}:{canExport:boolean;canViewIp:boolean;initialDay:string;topics?:import('@psf/contracts').Topic[]}){
 const params=useSearchParams(),router=useRouter(),query=params.toString(),[data,setData]=useState<ReaderAnalytics|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0),[busy,setBusy]=useState(''),[exportError,setExportError]=useState(''),[filtersOpen,setFiltersOpen]=useState(false);
 const panelRef=useRef<HTMLDivElement>(null),recoverFocus=useRef(false);
 const [visitorFilters,setVisitorFilters]=useState({ip:'',applied:'',size:25});
 const [exportOpen,setExportOpen]=useState(false),[exportSelection,setExportSelection]=useState('summary'),[exportFormat,setExportFormat]=useState<'csv'|'png'>('csv'),exportTrigger=useRef<HTMLButtonElement>(null),exportRequest=useRef<AbortController|null>(null);
 const tabStrip=useRef<HTMLDivElement>(null),reportsButton=useRef<HTMLButtonElement>(null),reportFocus=useRef(false),errorRef=useRef<HTMLParagraphElement>(null),exportRef=useRef<HTMLParagraphElement>(null),currentTab=params.get('tab'),tab=tabs.includes(currentTab as AnalyticsTab)?currentTab as AnalyticsTab:currentTab==='visitors'&&canViewIp?'Visitors log':'Overview';
 const reportParams=new URLSearchParams();for(const k of filterKeys){const v=params.get(k);if(v)reportParams.set(k,v);}if(!reportParams.has('compare'))reportParams.set('compare','true');const reportQuery=reportParams.toString();

 useActiveTabVisibility(tabStrip,tab,'[role="tab"][aria-selected="true"]');
 useEffect(() => {
  if (!reportFocus.current) return;
  reportFocus.current = false;
  if (tab === 'Overview') reportsButton.current?.focus();
  else tabStrip.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
 }, [tab]);
 useEffect(()=>{exportRequest.current?.abort();setExportOpen(false);},[reportQuery,tab]);
 useEffect(()=>{const abort=new AbortController();setLoading(true);setError('');setData(null);accountApi<ReaderAnalytics>('/admin/analytics?'+reportQuery,'GET',undefined,abort.signal).then(d=>{setData(d);setLoading(false);}).catch(e=>{if(!abort.signal.aborted){setError(e.message);setLoading(false);}});return()=>abort.abort();},[reportQuery,retry]);
 useEffect(()=>{if(data&&!loading&&recoverFocus.current){recoverFocus.current=false;panelRef.current?.focus({preventScroll:true});panelRef.current?.scrollIntoView({block:'start',behavior:'instant'});}},[data,loading]);
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);useEffect(()=>{if(exportError)exportRef.current?.focus();},[exportError]);
 function changeTab(value:string){const q=new URLSearchParams(query);if(value==='Overview')q.delete('tab');else q.set('tab',value);router.replace('/admin/analytics?'+q.toString(),{scroll:false});}
 useEffect(()=>()=>exportRequest.current?.abort(),[]);
 async function download(id:string,format:'csv'|'png',override?:URLSearchParams){if(!canExport||busy||exportRequest.current)return false;const controller=new AbortController();exportRequest.current=controller;setBusy(id+format);setExportError('');try{const q=new URLSearchParams(override||reportQuery);q.set('section',id);q.set('format',format);const r=await fetch('/api/v1/admin/analytics/export?'+q.toString(),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])});if(!r.ok){const body=await r.json().catch(()=>null);throw Error(body?.error?.message||'The export could not be prepared.');}const blob=await r.blob();if(controller.signal.aborted)return false;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='PSF-'+id+'.'+format;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),60000);return true;}catch(e){if(!controller.signal.aborted)setExportError((e as Error).name==='TimeoutError'?'The export took too long. Narrow the date range or try again.':(e as Error).message);return false;}finally{if(exportRequest.current===controller){exportRequest.current=null;setBusy('');}}}

 const exportButtons=(s:AnalyticsSection)=><div className="btn-row analytics-exports">{canExport?<><button type="button" className="btn btn-outline" disabled={!!busy||loading} onClick={()=>download(s.id,'csv')}>{busy===s.id+'csv'?'Preparing…':'Export CSV'}</button>{s.chart&&showsChart(s)&&<button type="button" className="btn btn-outline" disabled={!!busy||loading} onClick={()=>download(s.id,'png')}>{busy===s.id+'png'?'Preparing…':'Export PNG'}</button>}</>:null}</div>;
 const applied=initialFilters(new URLSearchParams(query),initialDay);
 const primary=data?.sections.find(s=>s.tab===tab&&s.chart?.kind==='line'),partner=data?.sections.find(s=>s.id===({Audience:'visitor-type',Content:'type',Acquisition:'acquisition',Geography:'region',Contributors:'review-summary',Engagement:'shares'} as Record<string,string>)[tab]);
 const subtopics=applied.topic?topics.find(topic=>topic.slug===applied.topic)?.subtopics||[]:topics.flatMap(topic=>topic.subtopics);
 const filterLabel=(key:string,value:string)=>{
  if(value==='ZZ')return 'Unknown';
  if(key==='topic')return topics.find(topic=>topic.slug===value)?.name||value.replaceAll('-',' ');
  if(key==='subtopic')return subtopics.find(topic=>topic.slug===value)?.name||value.replaceAll('-',' ');
  if(key==='country')return new Intl.DisplayNames(['en'],{type:'region'}).of(value)||value;
  return value.replaceAll('-',' ').replace(/^./,char=>char.toUpperCase());
 };
 const choices: [string, string, string[]][] = [
  ['type', 'Content type', data?.options.types || ['article', 'report', 'research', 'newsroom']],
  ['topic', 'Topic', [...topics.map(topic => topic.slug), ...(data?.options.topics || [])]],
  ['subtopic', 'Subtopic', [...subtopics.map(topic => topic.slug), ...(!applied.topic ? data?.options.subtopics || [] : [])]],
  ['country', 'Country', data?.options.countries || []],
  ['device', 'Device', ['desktop', 'mobile', 'tablet']],
 ];
 const bar = choices.map(([key, label, values]) => {
  const options = new Map<string, string>();
  for (const value of [...values, ...(applied[key] ? [applied[key]] : [])]) {
   const name = filterLabel(key, value);
   if (![...options.values()].includes(value)) options.set(options.has(name) ? name + ' (' + value + ')' : name, value);
  }
  return {key, label, options};
 });
 // The quick periods sit beside the title, so only a custom range counts as an applied date filter.
 const quick = applied.to === initialDay && [0, 6, 29, 89].some(days => applied.from === shifted(initialDay, -days));
 const barState: FilterState = {q: '', seg: '', sort: '', from: quick ? undefined : applied.from, to: quick ? undefined : applied.to, tog: {hideCompare: applied.compare !== 'true'},
  sel: Object.fromEntries(bar.map(item => [item.key, [...item.options].filter(([, value]) => value === applied[item.key]).map(([name]) => name)]))};
 function filterTo(next: FilterState) {
  const q = new URLSearchParams(query), keep = quick && !next.from && !next.to;
  const end = keep ? applied.to : next.to || today(), start = keep ? applied.from : next.from || shifted(end, -29);
  q.set('from', start < '2020-01-01' ? '2020-01-01' : start);
  q.set('to', end);
  q.set('compare', String(!next.tog.hideCompare));
  for (const item of bar) {
   const value = item.options.get(next.sel[item.key]?.[0] || '');
   if (value) q.set(item.key, value); else q.delete(item.key);
  }
  if ((q.get('topic') || '') !== applied.topic) q.delete('subtopic');
  router.replace('/admin/analytics?' + q.toString(), {scroll: false});
 }
 const dateRange = data ? rangeLabel(data.from, data.to) : rangeLabel(applied.from, applied.to);
 const setRange = (days: number) => {
  const end = today(), next = new URLSearchParams(query);
  next.set('from', shifted(end, 1 - days));
  next.set('to', end);
  router.replace('/admin/analytics?' + next.toString(), { scroll: false });
 };
 return <div className="analytics-workspace">
 <PageHead title="Analytics" desc={dateRange + ' · PKT' + ((data?.compare ?? applied.compare === 'true') ? ' · Compared with the previous period' : '')}
  actions={<div className="flex flex-wrap items-center gap-2">
   <div className="overview-period" role="group" aria-label="Date range">
    {[[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']].map(([days, label]) => <button type="button" key={days}
     aria-pressed={applied.to === initialDay && applied.from === shifted(initialDay, 1 - Number(days))} disabled={loading} onClick={() => setRange(Number(days))}>{label}</button>)}
    <button type="button" aria-expanded={filtersOpen} aria-controls="analytics-filter-bar" onClick={() => setFiltersOpen(value => !value)}>Custom</button>
   </div>
   {canExport && tab === 'Overview' && <button type="button" className="btn btn-outline" disabled={loading || !!busy} onClick={() => void download('summary', 'csv')}>
    <Download size={16} aria-hidden />{busy === 'summarycsv' ? 'Preparing…' : 'Export CSV'}
   </button>}
   {canExport && tab !== 'Overview' && tab !== 'Visitors log' && <button type="button" ref={exportTrigger} className="btn btn-outline" disabled={loading || !!busy} aria-haspopup="dialog"
    onClick={() => {setExportSelection('summary');setExportFormat('csv');setExportError('');setExportOpen(true);}}><Download size={16} aria-hidden />Export report</button>}
   <button type="button" className="btn btn-outline overview-refresh" aria-label="Refresh data" title="Refresh data" disabled={loading} onClick={() => setRetry(n => n + 1)}><RefreshCw size={16} aria-hidden /></button>
   {tab === 'Overview' && <button ref={reportsButton} type="button" className="btn btn-outline overview-refresh" aria-label="Detailed reports" title="Detailed reports" onClick={() => { reportFocus.current = true; changeTab('Audience'); }}><BarChart3 size={16} aria-hidden /></button>}
  </div>} />
 {tab !== 'Overview' && <div className="analytics-tabs" ref={tabStrip} role="tablist" aria-label="Analytics sections">{['Overview',...tabs,...canViewIp?['Visitors log']:[]].map(t=><button type="button" role="tab" key={t} id={'analytics-tab-'+t.replaceAll(' ','-')} aria-selected={tab===t} aria-controls="analytics-panel" tabIndex={tab===t?0:-1} onClick={()=>{if(t==='Overview')reportFocus.current=true;changeTab(t==='Visitors log'?'visitors':t);}} onKeyDown={e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const buttons=Array.from(e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('button')),index=buttons.indexOf(e.currentTarget),next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;buttons[next].click();buttons[next].focus();}}>{t}</button>)}</div>}
 {(tab !== 'Overview' || filtersOpen) && <div id="analytics-filter-bar" role="group" aria-label="Analytics filters" className="mb-5">
  <FilterBar state={barState} setState={filterTo} dates={{today: today()}}
   selects={bar.map(item => ({key: item.key, label: item.label, options: [...item.options.keys()]}))}
   toggles={[{key: 'hideCompare', label: 'Hide comparison'}]} />
 </div>}

 {!exportOpen&&exportError&&<p role="alert" tabIndex={-1} ref={exportRef} className="auth-error">{exportError}</p>}
 <div ref={panelRef} tabIndex={-1} role={tab==='Overview'?undefined:'tabpanel'} id="analytics-panel" aria-labelledby={tab==='Overview'?undefined:'analytics-tab-'+tab.replaceAll(' ','-')} aria-busy={loading}>
 {loading?<div className="workspace-panel analytics-loading" role="status"><h2>Loading analytics…</h2><p>Preparing the selected period and filters.</p></div>:error?<section className="workspace-panel"><p role="alert" tabIndex={-1} ref={errorRef} className="auth-error">{error}</p><button className="btn btn-primary" onClick={()=>{recoverFocus.current=true;setRetry(n=>n+1);}}>Try again</button></section>:data&&<>
 {tab !== 'Overview' && <p className="analytics-period">{rangeLabel(data.from,data.to)} · PKT · Updated {adDate(data.asOf)} PKT</p>}
 {tab==='Overview'?<AnalyticsOverview report={data}/>:tab==='Visitors log'?<Visitors state={visitorFilters} updateState={setVisitorFilters} canExport={canExport} busy={!!busy} from={data.from} to={data.to} country={applied.country} download={download}/>:<>
 <dl className="analytics-kpis">{(data.kpis||[]).filter(k=>k.tab===tab).map(k=><div key={k.id} className={k.format==='text'?'analytics-kpi-ratio':undefined}><dt>{k.label}</dt><dd>{kpiValue(k)}{k.note&&<small className={k.note==='Selected period · PKT'?'analytics-kpi-period':undefined}>{k.note==='Selected period · PKT'?rangeLabel(data.from,data.to)+' · PKT':k.note}</small>}{data.compare&&k.previous!==undefined&&<small>{typeof k.value==='number'&&typeof k.previous==='number'&&k.previous>0?<>{number((k.value-k.previous)/k.previous*100)}% vs previous · </>:null}Previous: {kpiValue({...k,value:k.previous})}</small>}</dd></div>)}</dl>
 <div className="analytics-top-panels">{primary&&<ReportSection period={rangeLabel(data.from,data.to)+" · PKT"} key={primary.id} section={primary} exports={exportButtons(primary)}/>}{partner&&<ReportSection period={rangeLabel(data.from,data.to)+" · PKT"} key={partner.id} section={partner} exports={exportButtons(partner)}/>}</div>
 <div className="analytics-sections">{data.sections.filter(s=>s.tab===tab&&s!==primary&&s!==partner).map(s=><ReportSection period={rangeLabel(data.from,data.to)+" · PKT"} key={s.id} section={s} exports={exportButtons(s)}/>)}</div>
 </>}
 <details className="analytics-method" open={tab!=='Overview'||undefined}><summary className="cursor-pointer font-semibold">About these measurements</summary><p className="mt-2">Updated {adDate(data.asOf)} PKT</p><ul>{data.notes.map(note=><li key={note}>{note}</li>)}</ul>{!canExport&&<p>Your role can view analytics. Export permission is required to download reports.</p>}</details>
 </>}
 </div>{exportOpen&&<WorkspaceDialog title="Export analytics" trigger={exportTrigger.current} onClose={()=>{exportRequest.current?.abort();setExportOpen(false);}}><div className="workspace-modal-body auth-form"><p>Download the current PKT date range and filters. The summary includes all six analytics sections; each metric states its scope.</p><label>Report<select value={exportSelection} disabled={!!busy} onChange={e=>{setExportSelection(e.target.value);if(e.target.value!=='traffic'&&!data?.sections.some(section=>section.id===e.target.value&&section.chart&&showsChart(section)))setExportFormat('csv');}}><option value="summary">Summary · all sections</option>{data?.sections.filter(s=>s.tab===tab).map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><label>File format<select value={exportFormat} disabled={!!busy} onChange={e=>setExportFormat(e.target.value as 'csv'|'png')}><option value="csv">CSV · data table</option>{(exportSelection==='traffic'||data?.sections.some(section=>section.id===exportSelection&&section.chart&&showsChart(section)))&&<option value="png">PNG · chart</option>}</select></label>{exportError&&<p role="alert" tabIndex={-1} ref={exportRef} className="auth-error">{exportError}</p>}</div><footer className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={()=>{exportRequest.current?.abort();setExportOpen(false);}}>Cancel</button><button type="button" className="btn btn-primary" disabled={!!busy} onClick={async()=>{if(await download(exportSelection,exportFormat))setExportOpen(false);}}>{busy?'Preparing…':'Download report'}</button></footer></WorkspaceDialog>}</div>;
}
function kpiValue(k:AnalyticsKpi){if(k.value===null)return 'None';if(typeof k.value==='string')return k.value;if(k.format==='seconds'){const seconds=Math.max(0,Math.round(k.value)),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60,rest=String(seconds%60).padStart(2,'0');return hours?hours+':'+String(minutes).padStart(2,'0')+':'+rest:String(Math.floor(seconds/60)).padStart(2,'0')+':'+rest;}return number(k.value)+(k.format==='percent'?'%':k.format==='days'?' days':'');}
function showsChart(s:AnalyticsSection){return !!s.chart&&(!!s.chart.kind||['visitor-type','device','hour','weekday','country'].includes(s.id));}
function ReportSection({section:s,exports,period,tablePagination=true}:{section:AnalyticsSection;exports:React.ReactNode;period?:string;tablePagination?:boolean}){
 const [page,setPage]=useState(1),[size,setSize]=useState(25),tableRef=useRef<HTMLDivElement>(null),chartVisible=showsChart(s)&&s.rows.length>0,tableRows=s.id==='traffic'?[...s.rows].reverse():s.rows,pages=Math.max(1,Math.ceil(tableRows.length/size)),currentPage=Math.min(page,pages),start=(currentPage-1)*size;
 function changePage(next:number,nextSize=size){setPage(next);setSize(nextSize);requestAnimationFrame(()=>{tableRef.current?.focus({preventScroll:true});tableRef.current?.scrollIntoView({block:'start',behavior:'instant'});});}
 const table=<><div ref={tableRef} className="workspace-table-wrap" tabIndex={0} role="region" aria-label={s.title+' data table'}><table className="workspace-table"><thead><tr>{s.columns.map(c=><th scope="col" key={c.key}>{c.label}</th>)}</tr></thead><tbody>{(tablePagination?tableRows.slice(start,start+size):tableRows).map((r,i)=><tr key={i}>{s.columns.map((c,j)=>{const v=r[c.key],text=v==null?'None':c.format==='number'?number(Number(v)):c.format==='seconds'?number(Number(v))+'s':c.format==='percent'?number(Number(v))+'%':c.format==='date'?adDate(String(v)):String(v);return j===0?<th scope="row" key={c.key}>{text}</th>:<td key={c.key}>{text}</td>;})}</tr>)}</tbody></table></div>{!s.rows.length&&<div className="analytics-empty"><h3>No data in this period</h3><p>Try a wider date range or fewer filters. Measurements appear when readers allow Analytics.</p></div>}{tablePagination&&s.rows.length>0&&<div className="analytics-table-pagination"><p role="status">Showing {start+1}–{Math.min(start+size,tableRows.length)} of {tableRows.length}</p><label>Rows per page<select value={size} onChange={e=>changePage(1,Number(e.target.value))}>{[25,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label><div className="btn-row"><button type="button" className="btn btn-outline" aria-label={'Previous page of '+s.title} disabled={currentPage<=1} onClick={()=>changePage(currentPage-1)}>Previous</button><span>Page {currentPage} of {pages}</span><button type="button" className="btn btn-outline" aria-label={'Next page of '+s.title} disabled={currentPage>=pages} onClick={()=>changePage(currentPage+1)}>Next</button></div></div>}</>;
 return <section className="workspace-panel analytics-section" aria-labelledby={'report-'+s.id} data-primary={s.chart?.kind==='line'||undefined}>
  <div className="analytics-section-head"><h2 id={'report-'+s.id}>{s.title}</h2>{exports}</div>
  {chartVisible&&period&&<p className="analytics-chart-period">{period}</p>}{s.description&&<p>{s.description}</p>}
  {s.comparison&&<p className="analytics-comparison-note">Previous: {s.comparison.from} – {s.comparison.to} · PKT. Comparison values are included in CSV.</p>}
  {chartVisible&&<><ReportChart section={s}/><p className="analytics-source">Source: PSF first-party measurement</p></>}
  {chartVisible?<details className="analytics-data-disclosure"><summary>View data table</summary>{table}</details>:table}
 </section>;
}
function Visitors({state,updateState,canExport,busy,from,to,country,download}:{state:{ip:string;applied:string;size:number};updateState:React.Dispatch<React.SetStateAction<{ip:string;applied:string;size:number}>>;canExport:boolean;busy:boolean;from:string;to:string;country:string;download:(id:string,f:'csv'|'png',p:URLSearchParams)=>void}){
 const {ip,applied,size}=state,setIp=(ip:string)=>updateState(s=>({...s,ip})),setApplied=(applied:string)=>updateState(s=>({...s,applied})),setSize=(size:number)=>updateState(s=>({...s,size}));
 const [page,setPage]=useState(1),tableArea=useRef<HTMLDivElement>(null),pageChanged=useRef(false),[data,setData]=useState<VisitorLog|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0),ref=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{setPage(1);},[from,to,country,applied,size]);useEffect(()=>{const abort=new AbortController();setLoading(true);setError('');setData(null);accountApi<VisitorLog>('/admin/analytics/visitors?'+new URLSearchParams({from,to,country,ip:applied,page:String(page),pageSize:String(size)}),'GET',undefined,abort.signal).then(d=>{setData(d);setLoading(false);}).catch(e=>{if(!abort.signal.aborted){setError(e.message);setLoading(false);}});return()=>abort.abort();},[from,to,country,applied,page,size,retry]);useEffect(()=>{if(error)ref.current?.focus();},[error]);
 useEffect(()=>{if(data&&pageChanged.current){pageChanged.current=false;const region=tableArea.current?.querySelector<HTMLElement>('[role="region"]');region?.focus({preventScroll:true});region?.scrollIntoView({block:'start',behavior:'instant'});}},[data]);
 const s:AnalyticsSection={id:'visitors',tab:'Audience',title:'Visitors log',columns:[{key:'at',label:'Session start · PKT',format:'date'},{key:'ip',label:'IP address'},{key:'country',label:'Country'},{key:'city',label:'City'},{key:'device',label:'Device'},{key:'browser',label:'Browser'},{key:'landing',label:'Landing page'},{key:'pages',label:'Pages viewed',format:'number'},{key:'referrer',label:'Referrer'}],rows:data?.items||[]};
 return <><p className="analytics-footnote">For authorised abuse investigation. IP addresses are masked after 90 days. Date, country and IP filters apply; content and device filters are not applied to this session log.</p><form className="analytics-ip-filter" onSubmit={e=>{e.preventDefault();setApplied(ip.trim());setPage(1);}}><label>IP address<input value={ip} maxLength={64} placeholder="IPv4 or IPv6" onChange={e=>setIp(e.target.value)}/></label><button className="btn btn-primary" type="submit">Filter IP</button></form>{loading?<p role="status">Loading visitor sessions…</p>:error?<div className="workspace-panel"><p role="alert" ref={ref} tabIndex={-1}>{error}</p><button className="btn btn-outline" onClick={()=>{pageChanged.current=true;setRetry(n=>n+1);}}>Try again</button></div>:<div ref={tableArea}><ReportSection section={s} tablePagination={false} exports={canExport?<button className="btn btn-outline" disabled={busy} onClick={()=>download('visitors','csv',new URLSearchParams({from,to,country,ip:applied}))}>Export filtered log</button>:null}/></div>}<div className="analytics-table-pagination analytics-pagination"><label>Rows per page<select value={size} disabled={loading} onChange={e=>{pageChanged.current=true;setSize(Number(e.target.value));setPage(1);}}>{[25,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label><div className="btn-row"><button className="btn btn-outline" disabled={page<=1||loading} onClick={()=>{pageChanged.current=true;setPage(n=>n-1);}}>Previous</button><span role="status">Page {page}</span><button className="btn btn-outline" disabled={!data?.hasMore||loading} onClick={()=>{pageChanged.current=true;setPage(n=>n+1);}}>Next</button></div></div></>;
}
