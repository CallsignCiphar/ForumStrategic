"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowDown,ArrowUp,ExternalLink,Pencil,RefreshCw} from 'lucide-react';
import {btn} from '@/components/ui';
import {formatShortDate} from '@/lib/format';
import {ListFilters,type FilterSelect,type FilterChoice} from '@/components/proto/ListFilters';
import {DataTable} from '@/components/proto/DataTable';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu} from '@/components/proto/RowMenu';
import {ExportButton} from '@/components/proto/ExportButton';
import {Card,PageHead,Status} from './WorkspaceKit';
import type {PublicVideo} from '@psf/contracts';
import {accountApi,AccountError} from '@/lib/auth-client';
import {workspaceDate} from '@/lib/workspace';
import {WorkspaceDialog} from './WorkspaceDialog';
import './platform-settings.css';
import './video-management.css';
type Video=PublicVideo&{hidden:boolean;available:boolean;pinRank:number|null;version:number;fetchedAt:string};
export type VideoAdminData={items:Video[];page:number;pageSize:number;pageCount:number;total:number;pinned:{id:string;title:string;version:number;available:boolean}[];configured:boolean;channelId:string;channelUrl:string|null;sync:{status:string;attemptedAt?:string;succeededAt?:string;error?:string;videoCount:number}|null};
export function VideoManagement({initial,query,canPublish}:{initial:VideoAdminData;query:string;canPublish:boolean}){const router=useRouter(),p=new URLSearchParams(query),q=p.get('q')||'';useEffect(()=>{setData(initial);},[initial]);const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[syncing,setSyncing]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[editing,setEditing]=useState<Video|null>(null);const message=useRef<HTMLParagraphElement>(null),request=useRef<AbortController|null>(null),trigger=useRef<HTMLElement|null>(null);useEffect(()=>()=>request.current?.abort(),[]);useEffect(()=>{if(error||notice){message.current?.focus({preventScroll:true});message.current?.scrollIntoView({block:'center'});}},[error,notice]);async function load(page=1){request.current?.abort();const c=new AbortController();request.current=c;setBusy(true);setError('');try{setData(await accountApi<VideoAdminData>('/admin/cms/videos?'+new URLSearchParams({...Object.fromEntries(p),page:String(page)}),'GET',undefined,c.signal));}catch(e){if(!c.signal.aborted)setError((e as Error).message);}finally{if(!c.signal.aborted)setBusy(false);}}
 async function sync(){setSyncing(true);setError('');setNotice('');try{const response=await fetch('/api/v1/admin/cms/videos/sync',{method:'POST',credentials:'same-origin',signal:AbortSignal.timeout(120000)}),result=await response.json();if(!response.ok)throw Error(result.error?.message||'Synchronization could not start.');setNotice(result.status==='success'?`${result.count} videos synchronized.`:result.status==='running'?'A synchronization is already running. Refresh the list shortly.':result.status==='unconfigured'?'Set the official channel and server API key before synchronizing.':result.message||'Synchronization did not finish.');await load(data.page);}catch(e){setError((e as Error).message);}finally{setSyncing(false);}}
 async function move(index:number,delta:number){if(busy)return;setBusy(true);setError('');setNotice('');const ordered=[...data.pinned];[ordered[index],ordered[index+delta]]=[ordered[index+delta],ordered[index]];try{await accountApi('/admin/cms/videos/order','POST',{items:ordered.map(({id,version})=>({id,version})),reason:'Reordered featured videos in the CMS.'});await load(data.page);router.refresh();setNotice('Featured video order saved.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const filtered=!!(q||p.get('status')||p.get('featured'));
 const rows=data.items.map(v=>{
  const visibility=!v.available?'Unavailable on YouTube':v.hidden?'Hidden':'Shown';
  return {id:v.id,label:v.title,cells:{
   title:<a href={v.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{v.title}</a>,
   published:<span className="text-ink-600 whitespace-nowrap">{day(v.publishedAt)}</span>,
   status:<Status s={visibility}/>,
   featured:<span className="text-ink-600 whitespace-nowrap">{v.pinRank?'Position '+v.pinRank:'None'}</span>,
   synced:<span className="text-ink-600">{workspaceDate(v.fetchedAt)}</span>,
   actions:<RowMenu title={v.title} items={[{label:'Watch on YouTube',icon:ExternalLink,run:()=>{window.open(v.url,'_blank','noopener,noreferrer');}},...canPublish?[{label:'Edit visibility',icon:Pencil,run:(button:HTMLButtonElement)=>{trigger.current=button;setEditing(v);}}]:[]]}/>,
  }};
 });
 return <>
  <PageHead title="Videos" desc="Manage PSF’s YouTube catalogue and featured videos." actions={<><Link className={btn('secondary','md','rounded-full')} href="/videos"><ExternalLink className="size-4" aria-hidden/>View public page</Link><ExportButton module="videos" query={query} disabled={!data.total}/>{canPublish&&<button type="button" className={btn('primary','md','rounded-full')} disabled={syncing||!data.configured} aria-busy={syncing} onClick={sync}><RefreshCw className="size-4" aria-hidden/>{syncing?'Synchronizing…':'Sync now'}</button>}</>}/>
  <Card title="YouTube synchronization" className="mb-5"><div className="video-sync-lines">
   <p>{data.channelId?'Official channel: '+data.channelId:'No official YouTube channel is configured.'}</p>
   <p>{data.sync?.succeededAt?'Last successful sync: '+workspaceDate(data.sync.succeededAt):'The catalogue has not been synchronized.'}</p>
   {data.sync?.error&&<p role="status">{data.sync.error}</p>}
   {!data.configured&&<p>Synchronization is not active. Ask a site administrator to finish connecting the YouTube integration.</p>}
   <p>Available channel videos and playlists refresh every six hours. Featured order and hidden videos are retained.</p>
  </div></Card>
  {(error||notice)&&<p tabIndex={-1} ref={message} role={error?'alert':'status'} className={error?'auth-error':'auth-success'}>{error||notice}</p>}
  {data.pinned.length>0&&<Card title="Featured order" className="mb-5 video-featured-admin"><ol>{data.pinned.map((v,i)=><li key={v.id}><span>{v.title}{!v.available&&<small>Unavailable on YouTube</small>}</span>{canPublish&&<div><button type="button" className="icon-btn" aria-label={'Move '+v.title+' up'} disabled={busy||i===0} onClick={()=>move(i,-1)}><ArrowUp size={18}/></button><button type="button" className="icon-btn" aria-label={'Move '+v.title+' down'} disabled={busy||i===data.pinned.length-1} onClick={()=>move(i,1)}><ArrowDown size={18}/></button></div>}</li>)}</ol></Card>}
  <ListFilters search={{placeholder:'Search videos',maxLength:200}} selects={SELECTS} sorts={SORTS} count={data.total} noun={data.total===1?'video':'videos'}/>
  <DataTable noun="videos" label="Videos" rows={rows} mobile={{title:'title',meta:['status','published','featured'],end:'actions'}}
   empty={<p className="m-0 p-10 text-center text-ink-500">{filtered?'No videos match these filters.':'Published videos will appear after the official channel is configured and synchronized.'}</p>}
   cols={[{key:'title',label:'Video'},{key:'published',label:'Published'},{key:'status',label:'Visibility'},{key:'featured',label:'Featured',className:'hidden lg:table-cell'},{key:'synced',label:'Last synchronized',className:'hidden xl:table-cell'},{key:'actions',label:'',className:'w-16 text-right'}]}/>
  <Pagination path="/admin/cms/videos" query={query} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  {editing&&<VideoEdit video={editing} trigger={trigger.current} onClose={()=>setEditing(null)} onReload={()=>{setEditing(null);void load(data.page);}} onSaved={async()=>{setEditing(null);await load(data.page);router.refresh();setNotice('Video visibility saved.');}}/>}
 </>;
}
const SELECTS:FilterSelect[]=[
 {key:'status',label:'Visibility',options:[{label:'Visible',params:{status:'visible'}},{label:'Hidden',params:{status:'hidden'}},{label:'Unavailable',params:{status:'unavailable'}}]},
 {key:'featured',label:'Featured',options:[{label:'Featured',params:{featured:'yes'}},{label:'Not featured',params:{featured:'no'}}]},
];
const SORTS:FilterChoice[]=[{label:'Newest published',params:{}},{label:'Title',params:{sort:'title'}}];
const day=(value:string)=>formatShortDate(value).replace(/\bSept\b/,'Sep');
function VideoEdit({video,trigger,onClose,onSaved,onReload}:{video:Video;trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>Promise<void>;onReload:()=>void}){
 const [hidden,setHidden]=useState(video.hidden),[pin,setPin]=useState(video.pinRank?.toString()||''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false),[discard,setDiscard]=useState(false);
 const message=useRef<HTMLParagraphElement>(null),keep=useRef<HTMLButtonElement>(null),dirty=hidden!==video.hidden||pin!==(video.pinRank?.toString()||'')||!!reason;
 useEffect(()=>{if(error)message.current?.focus();},[error]);
 useEffect(()=>{if(discard)keep.current?.focus();},[discard]);
 function close(){if(busy)return;if(discard){setDiscard(false);return;}if(dirty)setDiscard(true);else onClose();}
 async function save(e:React.FormEvent){e.preventDefault();if(busy||stale)return;setBusy(true);setError('');try{await accountApi('/admin/cms/videos/'+video.id,'PATCH',{version:video.version,hidden,pinRank:hidden||!pin?null:Number(pin),reason});await onSaved();}catch(e){setError((e as Error).message);if(e instanceof AccountError&&e.code==='conflict')setStale(true);setBusy(false);}}
 return <WorkspaceDialog title={discard?'Discard unsaved changes?':'Video visibility'} trigger={trigger} onClose={close}>{discard?<><div className="workspace-modal-body"><p>Your visibility changes have not been saved.</p></div><div className="workspace-modal-actions btn-row"><button ref={keep} className="btn btn-outline" data-dialog-cancel onClick={()=>setDiscard(false)}>Keep editing</button><button className="btn btn-primary" onClick={onClose}>Discard changes</button></div></>:<form onSubmit={save} className="workspace-modal-form auth-form"><div className="workspace-modal-body video-edit-fields"><p>{video.title}</p><label className="video-admin-toggle"><input type="checkbox" checked={hidden} disabled={busy||stale} onChange={e=>{setHidden(e.target.checked);if(e.target.checked)setPin('');}}/>Hide from public pages</label><label>Featured position<input type="number" min={1} max={100} value={pin} disabled={busy||stale||hidden||!video.available} onChange={e=>setPin(e.target.value)}/><small>Leave empty for the regular catalogue. The first featured video is shown above the gallery.</small></label><label>Reason<textarea required minLength={5} maxLength={1000} value={reason} disabled={busy||stale} onChange={e=>setReason(e.target.value)}/></label>{error&&<p ref={message} role="alert" tabIndex={-1} className="auth-error">{error}</p>}{stale&&<button type="button" className="btn btn-outline" onClick={onReload}>Discard changes and refresh the list</button>}</div><div className="workspace-modal-actions btn-row"><button type="button" className="btn btn-outline" disabled={busy} data-dialog-cancel onClick={close}>Cancel</button><button className="btn btn-primary" disabled={busy||stale}>{busy?'Saving…':'Save visibility'}</button></div></form>}</WorkspaceDialog>;
}
