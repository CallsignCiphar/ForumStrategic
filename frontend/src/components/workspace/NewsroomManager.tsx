"use client";
import {RowActionsMenu} from './RowActionsMenu';
import {WorkspaceDialog} from './WorkspaceDialog';
import {WorkspaceTabs} from './WorkspaceTabs';
import {TableSelection,TableRowSelect,TableSelectAll} from "@/components/workspace/TableSelection";
import {TableViewControls} from './TableViewControls';
import {TableFilters,TableViewFields} from './TableFilters';
import Link from 'next/link';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {NEWSROOM_TYPES} from '../../../../shared/newsroom-types';
import type {Topic} from '@psf/contracts';
import {NewsroomEditor,type NewsroomAdminData,type NewsroomRecord,type LocationOption} from './NewsroomEditor';
import { Plus } from 'lucide-react';
import { PageHead, Tag } from './WorkspaceKit';
import { btn } from '@/components/ui';
import {StatusBadge} from './StatusBadge';
import {workspaceDate} from '@/lib/workspace';
import {coverageRegions} from '@/lib/coverage';
import {accountApi} from '@/lib/auth-client';
export function NewsroomManager({data,topics,locations,dateErrors=[]}:{data:NewsroomAdminData;topics:Topic[];locations:LocationOption[];dateErrors?:string[]}){
 const sp=useSearchParams(),viewQuery=sp.toString(),router=useRouter(),[choice,setChoice]=useState<{item?:NewsroomRecord;focusPin?:boolean}|null>(null),[archiveChoice,setArchiveChoice]=useState<NewsroomRecord|null>(null),[loading,setLoading]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState(''),[pending,startTransition]=useTransition(),[ready,setReady]=useState(false);const trigger=useRef<HTMLElement|null>(null),notice=useRef<HTMLParagraphElement>(null),errorRef=useRef<HTMLParagraphElement>(null),abort=useRef<AbortController|null>(null);
 useEffect(()=>{setReady(true);return()=>abort.current?.abort();},[]);useEffect(()=>{if(error)errorRef.current?.focus();},[error]);useEffect(()=>{if(message&&!pending)notice.current?.focus();},[message,pending]);
 const createButton=useRef<HTMLButtonElement>(null);
 const createRequested=sp.get('new')==='1';
 useEffect(()=>{
  if(!createRequested)return;
  trigger.current=createButton.current;
  setChoice({});
  const url=new URL(window.location.href);
  url.searchParams.delete('new');
  window.history.replaceState(null,'',url);
 },[createRequested]);
 async function open(element:HTMLElement,item?:NewsroomRecord,action:'edit'|'duplicate'|'pin'='edit'){trigger.current=element;setError('');if(!item){setChoice({});return;}const duplicate=action==='duplicate';if(item.status==='deleted'){router.push('/admin/newsroom/'+item.id);return;}setLoading(item.id);abort.current?.abort();const c=new AbortController();abort.current=c;try{const result=await accountApi<{item:NewsroomRecord}>('/admin/newsroom/'+item.id+(duplicate?'/duplicate':''),duplicate?'POST':'GET',duplicate?{version:item.version}:undefined,c.signal);if(!c.signal.aborted){setChoice({item:result.item,focusPin:action==='pin'});if(duplicate)startTransition(()=>router.refresh());}}catch(e){if(!c.signal.aborted)setError((e as Error).message);}finally{if(!c.signal.aborted)setLoading('');}}
 const query=(page:number)=>{const q=new URLSearchParams(viewQuery);q.delete('new');for(const [k,v] of Object.entries(data.filters))if(v)q.set(k,String(v));q.set('pageSize',String(data.pageSize));q.set('page',String(page));return '/admin/newsroom?'+q;};
 return <><PageHead title="Newsroom" desc="Press releases, events and announcements"
  actions={<button ref={createButton} type="button" className={btn('primary','md','rounded-full')} disabled={!ready||!!loading||pending} onClick={event=>void open(event.currentTarget)}><Plus className="size-4" aria-hidden/>New post</button>} />{error&&<p className="auth-error" ref={errorRef} role="alert" tabIndex={-1}>{error}</p>}{message&&<p className="auth-success" ref={notice} role="status" tabIndex={-1}>{message}</p>}
 {dateErrors.length>0&&<p className="auth-error" role="alert">{dateErrors.join(" ")} Correct the dates to apply this filter.</p>}
 <WorkspaceTabs label="Newsroom states" active={data.filters.status}>{[['','All'],['published','Live'],['scheduled','Scheduled'],['draft','Drafts'],['inactive','Inactive'],['expired','Expired'],['archived','Archived'],['deleted','Deleted']].map(([status,label])=><Link key={status} href={'/admin/newsroom'+(status?'?status='+status:'')} aria-current={data.filters.status===status?'page':undefined}>{label}</Link>)}</WorkspaceTabs>
 <TableFilters module="newsroom" query={viewQuery} quick={{search:"Search posts",limit:120,selects:[{name:"type",label:"Type",options:NEWSROOM_TYPES.map(type=>[type,type])}],sorts:[["newest","Newest"],["most_viewed","Most viewed"]]}}><form className="workspace-filters newsroom-admin-filters" key={JSON.stringify(data.filters)}><TableViewFields query={viewQuery}/><label className="newsroom-search">Search posts<input type="search" name="q" defaultValue={data.filters.q} maxLength={120} placeholder="Headline or web address"/></label><label>Status<select name="status" defaultValue={data.filters.status}><option value="">All active records</option>{['draft','published','scheduled','expired','archived','inactive','deleted'].map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label><label>Type<select name="type" defaultValue={data.filters.type}><option value="">All post types</option>{NEWSROOM_TYPES.map(type=><option key={type}>{type}</option>)}</select></label><label>Sort by<select name="sort" defaultValue={data.filters.sort}><option value="newest">Newest first</option><option value="most_viewed">Most viewed</option></select></label><label>Region<select name="region" defaultValue={data.filters.region}><option value="">All regions</option>{coverageRegions.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>Country<select name="country" defaultValue={data.filters.country}><option value="">All countries</option>{locations.map(l=><option key={l.id} value={l.countryCode||''}>{l.name}</option>)}</select></label><label>Topic<select name="topic" defaultValue={data.filters.topic}><option value="">All topics</option>{topics.map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label><label>Published from (PKT)<input type="date" name="from" defaultValue={data.filters.from}/></label><label>Published through (PKT)<input type="date" name="to" defaultValue={data.filters.to}/></label><label className="auth-check"><input name="breaking" type="checkbox" value="true" defaultChecked={data.filters.breaking}/>Breaking now</label><label className="auth-check"><input name="pinned" type="checkbox" value="true" defaultChecked={data.filters.pinned}/>Pinned posts</label><div className="newsroom-filter-actions"><button className="btn btn-outline">Apply filters</button><Link className="btn btn-outline" href="/admin/newsroom">Reset filters</Link></div></form></TableFilters>
 <TableViewControls module="newsroom" query={viewQuery}><TableSelection module="newsroom" query={viewQuery} records={data.items.map(i=>({key:i.id,label:i.headline}))} total={data.total} ><p className="coverage-health-count">{data.total} {data.total===1?'post':'posts'}{loading?' · Loading post…':''}</p>{data.items.length?<><div className="workspace-table-wrap newsroom-admin-table" role="region" aria-label="Newsroom posts" tabIndex={0}><table className="workspace-table"><thead><tr><th scope="col" className="table-select-cell"><TableSelectAll/></th><th data-column="headline" scope="col">Title</th><th data-column="labels" scope="col">Type</th><th data-column="status" scope="col">Status</th><th data-column="published" scope="col">Publish date</th><th data-column="location" scope="col">Location / Topic</th><th data-column="author" scope="col">Author</th><th data-column="reads" scope="col">Views</th><th data-column="action" scope="col">Actions</th></tr></thead><tbody>{data.items.map(i=><tr key={i.id}><td className="table-select-cell"><TableRowSelect recordKey={i.id} label={i.headline}/></td><th data-column="headline" scope="row"><Link className="font-semibold" href={'/admin/newsroom/'+i.id}>{i.headline}</Link></th><td data-column="labels" data-label="Type"><Tag>{i.type}</Tag>{i.breakingUntil&&new Date(i.breakingUntil)>new Date()&&i.status==='published'&&<span>Breaking until {workspaceDate(i.breakingUntil)}</span>}{i.pinned&&<span>Pinned{i.pinnedUntil?' until '+workspaceDate(i.pinnedUntil):''}</span>}</td><td data-column="status" data-label="Status"><StatusBadge status={i.effectiveStatus} label={i.effectiveStatus==='archived'?'Archived':undefined}/>{i.restricted&&<span className="newsroom-restricted">Read-only</span>}</td><td data-column="published" data-label="Publication">{workspaceDate(i.publishedAt||i.scheduledAt)}</td><td data-column="location" data-label="Location and topic">{i.location?[...new Set([coverageRegions.find(r=>r.id===i.location!.region)?.name,i.location.countryName,i.location.name].filter(Boolean))].join(' › '):'No location'}<small>{topics.find(t=>t.slug===i.topicSlug)?.name||'No topic'}</small></td><td data-column="author" data-label="Author">{i.creatorName}</td><td data-column="reads" data-label="Reads">{i.reads.toLocaleString("en-GB")}</td><td data-column="action"><RowActionsMenu disabled={!ready||!!loading||pending} name={i.headline} actions={[{label:'View post',href:'/admin/newsroom/'+i.id},...i.status!=='deleted'?[{label:i.restricted?'Read post':'Edit post',run:(trigger:HTMLButtonElement)=>void open(trigger,i)}]:[],...!i.restricted&&i.status!=='deleted'?[{label:'Duplicate as draft',run:(trigger:HTMLButtonElement)=>void open(trigger,i,'duplicate')}]:[],...i.active&&!i.restricted&&i.effectiveStatus==='published'?[{label:i.pinned?'Unpin post':'Pin post',run:(trigger:HTMLButtonElement)=>void open(trigger,i,'pin')}]:[],...i.status==='published'&&i.active&&!i.restricted?[{label:i.archivedAt?'Return to feed':'Archive post',run:(element:HTMLButtonElement)=>{trigger.current=element;setArchiveChoice(i);}}]:[],...i.availability.canDeactivate||i.availability.canReactivate?[{label:i.active===false?'Reactivate post':'Deactivate post',href:'/admin/newsroom/'+i.id+'#publication-availability'}]:[],...i.deletion.canDelete?[{label:'Delete post',href:'/admin/newsroom/'+i.id+'?action=delete',danger:true}]:[],...i.deletion.canRestore?[{label:'Restore post',href:'/admin/newsroom/'+i.id+'?action=restore'}]:[],...i.deletion.canHardDelete?[{label:'Delete permanently',href:'/admin/newsroom/'+i.id+'?action=hard_delete',danger:true}]:[]]} publicPath={i.status==='published'&&i.active!==false?'/newsroom/'+i.slug:null}/></td></tr>)}</tbody></table></div>{data.pageCount>1&&<nav className="workspace-pagination" aria-label="Newsroom pages">{data.page>1&&<Link className="btn btn-outline" href={query(data.page-1)}>Previous</Link>}<span>Page {data.page} of {data.pageCount}</span>{data.page<data.pageCount&&<Link className="btn btn-outline" href={query(data.page+1)}>Next</Link>}</nav>}</>:<section className="workspace-panel workspace-empty"><h2>No newsroom posts in this view</h2><p>Create a draft or adjust the filters.</p></section>}
 </TableSelection></TableViewControls>
 {archiveChoice&&<NewsroomArchiveDialog item={archiveChoice} trigger={trigger.current} onClose={()=>setArchiveChoice(null)} onSaved={()=>{
  setMessage(archiveChoice.archivedAt?'Archive status cleared. The scheduled expiry still applies.':'Post archived. Its published link remains available.');
  setArchiveChoice(null);startTransition(()=>router.refresh());
 }}/>}
 {choice&&<NewsroomEditor item={choice.item} focusPin={choice.focusPin} locations={locations} topics={topics} trigger={trigger.current} onClose={()=>setChoice(null)} onSaved={item=>{setChoice(null);setMessage(item.status==='deleted'?'Newsroom post moved to Deleted and retained for authorised recovery.':item.status==='scheduled'?'Newsroom post scheduled.':item.status==='published'?'Newsroom update published.':'Newsroom draft saved.');startTransition(()=>router.refresh());}}/>}</>;
}

function NewsroomArchiveDialog({item,trigger,onClose,onSaved}:{item:NewsroomRecord;trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>void}){
 const [reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const archived=!item.archivedAt,title=archived?'Archive post':'Return to feed';
 return <WorkspaceDialog title={title} trigger={trigger} onClose={()=>{if(!busy)onClose();}}>
  <form method="post" className="workspace-modal-form" onSubmit={async event=>{
   event.preventDefault();
   if(busy||reason.trim().length<10)return;
   setBusy(true);setError('');
   try{
    await accountApi('/admin/newsroom/'+item.id+'/archive','POST',{archived,reason,version:item.version});
    onSaved();
   }catch(cause){setError((cause as Error).message);}
   finally{setBusy(false);}
  }}>
   <div className="workspace-modal-body auth-form">
    <p><strong>{item.headline}</strong></p>
    <p>{archived?'This removes the post from active feeds and Global Watch. Its published link and story stay available.':'This clears its archive status. Any scheduled expiry still applies.'}</p>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <label>Reason<textarea rows={3} minLength={10} maxLength={1000} required disabled={busy} value={reason} onChange={event=>setReason(event.target.value)}/><small>Enter at least 10 characters.</small></label>
   </div>
   <footer className="workspace-modal-actions"><div className="btn-row">
    <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button>
    <button className="btn btn-primary" disabled={busy||reason.trim().length<10}>{busy?'Saving…':title}</button>
   </div></footer>
  </form>
 </WorkspaceDialog>;
}
