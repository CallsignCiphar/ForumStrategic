'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useRef,useState} from 'react';
import clsx from 'clsx';
import {ArrowLeft,Download,Globe2,Mail,Megaphone,Send,X} from 'lucide-react';
import type {InboxDetail,InboxEntry,InboxStatus} from '@psf/contracts';
import {inboxLocationLabel} from '../../../../shared/inbox-context';
import {accountApi,AccountError} from '@/lib/auth-client';
import {formatPakistanDateTime} from '@/lib/format';
import {toast} from '@/components/proto/toast';
import {SettingsLeaveGuard} from './SettingsLeaveGuard';
import {WorkspaceDialog} from './WorkspaceDialog';
import {Tag} from './WorkspaceKit';
import {inboxKind} from './inbox-view';

const statusNames:Record<InboxStatus,string>={new:'New',open:'Open',replied:'Replied',closed:'Closed',spam:'Spam'};
const statusTones={new:'blue',open:'blue',replied:'green',closed:'grey',spam:'red'} as const;
// Legacy field labels remain for already-received correspondence; retired fields are not collected.
const fieldLabels:Record<string,string>={reason:'Reason for contact',company:'Company / brand',phone:'Phone',website:'Website',industry:'Industry',placements:'Interested placements',start:'Approximate start',duration:'Duration',mediaKit:'Media kit requested',itemUrl:'Item',suggestion:'Suggested correction',supportingUrl:'Supporting link',owner:'Copyright owner',originalUrl:'Original work',goodFaith:'Good-faith declaration',signature:'Electronic signature'};
// Name, address and message are already shown above the cards.
const shown=new Set(['firstName','lastName','name','email','subject','message','consent']);
const when=(value:string)=>formatPakistanDateTime(value)+' PKT';
const pill='h-10 min-w-0 max-w-full cursor-pointer rounded-full border-0 bg-white px-3.5 pr-8 text-[16px] font-semibold ring-1 ring-line disabled:cursor-default sm:h-9 sm:text-[13px]';
const outline='inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-white px-5 font-semibold text-ink-900 no-underline ring-1 ring-line-strong hover:bg-canvas disabled:cursor-default disabled:opacity-50';
type Ask={kind:'status';status:'open'|'closed'|'spam';trigger:HTMLElement}|{kind:'unblock';trigger:HTMLElement};

export function InboxThread({initial,canManage,staff,backHref='/admin/inbox',campaignHref}:{initial:InboxDetail;canManage:boolean;staff:{id:string;name:string;email:string}[];backHref?:string;campaignHref?:string}){
 const router=useRouter();
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false),[reply,setReply]=useState(''),[note,setNote]=useState(''),[reason,setReason]=useState(''),[ask,setAsk]=useState<Ask|null>(null),[more,setMore]=useState(false);
 const replyRequest=useRef(''),noteRequest=useRef('');
 const closed=data.status==='closed'||data.status==='spam';
 const canReply=data.replyAvailable&&!closed;
 const kind=inboxKind(data.source);
 const location=inboxLocationLabel(data);
 let page='/'+data.source;try{page=new URL(data.pageUrl).pathname;}catch{}
 async function reload(){setBusy(true);setError('');try{setData(await accountApi<InboxDetail>('/admin/inbox/'+data.id));setStale(false);router.refresh();toast('Latest version loaded. Your unsent text has been kept.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function mutate(payload:Record<string,unknown>,done:(next:InboxDetail)=>string){
  if(busy||stale)return false;setBusy(true);setError('');
  try{const next=await accountApi<InboxDetail>('/admin/inbox/'+data.id,'POST',{...payload,version:data.version});setData(next);router.refresh();toast(done(next));return true;}
  catch(e){setError((e as Error).message);if(e instanceof AccountError&&e.code==='conflict')setStale(true);return false;}
  finally{setBusy(false);}
 }
 async function send(){
  if(await mutate({action:'reply',text:reply,requestId:replyRequest.current||(replyRequest.current=crypto.randomUUID())},next=>next.entries.find(e=>e.kind==='reply')?.delivery==='sent'?'Reply emailed to '+data.email:'Reply to '+data.email+' queued for delivery')){setReply('');replyRequest.current='';}
 }
 async function saveNote(){
  if(await mutate({action:'note',text:note,requestId:noteRequest.current||(noteRequest.current=crypto.randomUUID())},()=>'Internal note saved')){setNote('');noteRequest.current='';}
 }
 async function older(){if(!data.nextBefore||more)return;setMore(true);setError('');try{const next=await accountApi<InboxDetail>('/admin/inbox/'+data.id+'?before='+data.nextBefore);setData(current=>({...current,entries:[...current.entries,...next.entries.filter(n=>!current.entries.some(e=>e.id===n.id))],nextBefore:next.nextBefore}));}catch(e){setError((e as Error).message);}finally{setMore(false);}}
 function open(next:Ask){setReason('');setError('');setAsk(next);}
 const cards=Object.entries(data.fields).filter(([key,value])=>!shown.has(key)&&value!==''&&value!==null&&value!==undefined&&!(Array.isArray(value)&&!value.length)).sort(([a],[b])=>Object.keys(fieldLabels).indexOf(a)-Object.keys(fieldLabels).indexOf(b));
 const render=(key:string,value:unknown)=>{
  if(key==='itemUrl'&&data.linkedItem)return <><a className="text-brand-800" href={data.linkedItem.url} target="_blank" rel="noopener noreferrer">{data.linkedItem.title}</a>{data.linkedItem.manageUrl&&<Link prefetch={false} className="mt-1 block text-[13px] text-brand-700" href={data.linkedItem.manageUrl}>View in dashboard</Link>}</>;
  if(['website','itemUrl','originalUrl','supportingUrl'].includes(key)&&typeof value==='string'&&/^https?:\/\//.test(value))return <a className="break-all text-brand-800" href={value} target="_blank" rel="noopener noreferrer">{value}</a>;
  if(key==='placements'&&Array.isArray(value))return value.map(v=>data.placementLabels?.[String(v)]||String(v)).join(', ');
  return typeof value==='boolean'?value?'Yes':'No':Array.isArray(value)?value.join(', '):String(value);
 };
 const card='min-w-0 rounded-2xl bg-canvas p-3.5';
 return <>
  <SettingsLeaveGuard dirty={Boolean(reply||note||busy)}/>
  <Link prefetch={false} href={backHref} className="-mt-1 mb-4 inline-flex min-h-8 items-center gap-1.5 text-[14px] font-semibold text-brand-700 no-underline lg:hidden"><ArrowLeft className="size-4" aria-hidden/>Inbox</Link>
  <div className="flex flex-wrap items-center gap-2"><Tag tone={kind.tone}>{kind.label}</Tag><Tag tone={statusTones[data.status]}>{statusNames[data.status]}</Tag></div>
  <h2 className="mb-0 mt-3 break-words font-serif text-[24px] font-semibold leading-tight sm:text-[28px]">{data.subject}</h2>
  <p className="mb-0 mt-1.5 break-words text-[13.5px] text-ink-500">{data.name} &lt;{data.email}&gt; · <time dateTime={data.createdAt}>{when(data.createdAt)}</time> · {data.code}</p>
  <p className="mb-0 mt-2 flex flex-wrap items-center gap-2 text-[12.5px]">
   {data.canViewIp&&<span className="inline-flex h-7 max-w-full items-center gap-1.5 truncate rounded-full bg-canvas px-2.5 font-mono font-semibold ring-1 ring-line" title="IP address the form was submitted from"><Globe2 className="size-3.5 shrink-0 text-ink-400" aria-hidden/>IP {data.ip||'not available or expired'}</span>}
   <span className="text-ink-500">{location==='Not available'?'Location not available':location} · submitted from <a className="text-ink-500" href={data.pageUrl} target="_blank" rel="noopener noreferrer">{page}</a></span>
  </p>
  <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
   {canManage?<>
    <select aria-label="Assign" className={pill} disabled={busy||stale} value={data.assignedTo||''} onChange={e=>void mutate({action:'assign',userId:e.target.value||null},next=>next.assignedName?'Assigned to '+next.assignedName:'Assignment removed')}>
     <option value="">Assign: Unassigned</option>
     {data.assignedTo&&!staff.some(s=>s.id===data.assignedTo)&&<option value={data.assignedTo} disabled>Assign: {data.assignedName||'Former staff member'}</option>}
     {staff.map(s=><option value={s.id} key={s.id}>Assign: {s.name}</option>)}
    </select>
    <select aria-label="Status" className={pill} disabled={busy||stale} value={data.status} onChange={e=>open({kind:'status',status:e.target.value as 'open'|'closed'|'spam',trigger:e.target})}>
     {(data.status==='new'||data.status==='replied')&&<option value={data.status} disabled>Status: {statusNames[data.status]}</option>}
     {(['open','closed','spam'] as const).map(s=><option key={s} value={s}>Status: {statusNames[s]}</option>)}
    </select>
   </>:<span className="text-ink-500">Assigned: {data.assignedName||'Unassigned'}</span>}
   {campaignHref&&<Link prefetch={false} href={campaignHref} className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 font-semibold text-brand-800 no-underline ring-1 ring-line sm:h-9"><Megaphone className="size-4" aria-hidden/>Convert to campaign</Link>}
  </div>
  {error&&!ask&&<div className="mt-4 rounded-2xl bg-danger-50 p-3.5 text-[14px] text-danger-700" role="alert"><p className="m-0">{error}</p>{stale&&<button type="button" className={clsx(outline,'mt-3')} disabled={busy} onClick={reload}>Reload latest message</button>}</div>}
  <p className="mb-0 mt-6 whitespace-pre-wrap break-words font-serif text-[17px] leading-relaxed text-ink-800">{String(data.fields.message||'')}</p>
  {(cards.length>0||data.attachment)&&<dl className="mb-0 mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
   {cards.map(([key,value])=><div key={key} className={clsx(card,typeof value==='string'&&value.length>90&&'sm:col-span-2 xl:col-span-3')}><dt className="text-[12.5px] text-ink-500">{fieldLabels[key]||key}</dt><dd className="m-0 whitespace-pre-wrap break-words text-[14px] font-semibold">{render(key,value)}</dd></div>)}
   {data.attachment&&<div className={card}><dt className="text-[12.5px] text-ink-500">Attachment</dt><dd className="m-0 break-words text-[14px] font-semibold">{data.attachment.name}<span className="block text-[13px] font-medium text-ink-500">{Math.ceil(data.attachment.bytes/1024)} KB · {data.attachment.status==='ready'?'Security checks passed':data.attachment.status==='rejected'?'File rejected':'Security checks in progress'}</span>{data.attachment.error&&<span className="block text-[13px] font-medium text-danger-700">{data.attachment.error}</span>}
    {data.attachment.url?<a className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-brand-700" href={data.attachment.url}><Download className="size-3.5" aria-hidden/>Download attachment</a>:<button type="button" className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-brand-700" disabled={busy} onClick={reload}>Check again</button>}</dd></div>}
  </dl>}
  {data.blocked.length>0&&<div className="mt-5 rounded-2xl bg-attn-50 p-3.5 text-[13.5px] text-attn-700"><p className="m-0">This message blocks future enquiries from the same {data.blocked.includes('ip')?'email and network address':'email address'}. Changing its status does not clear those blocks.</p>{canManage&&<button type="button" className={clsx(outline,'mt-3')} disabled={busy||stale} onClick={e=>open({kind:'unblock',trigger:e.currentTarget})}>Clear these spam blocks</button>}</div>}
  {canManage&&<form className="mt-6 border-t border-line pt-6" method="post" onSubmit={e=>{e.preventDefault();void send();}}>
   <label htmlFor="inbox-reply" className="flex items-center gap-2 break-all text-sm font-semibold text-ink-800"><Mail className="size-4 shrink-0 text-brand-600" aria-hidden/>Reply by email to {data.email}</label>
   <textarea id="inbox-reply" rows={4} required minLength={10} maxLength={5000} value={reply} disabled={busy||!canReply} onChange={e=>{setReply(e.target.value);replyRequest.current='';}} placeholder={'Write your reply to '+data.name} className="mt-2 w-full rounded-2xl border-0 px-4 py-3 text-[16px] outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-brand-400 disabled:bg-canvas sm:text-[15px]"/>
   <p className="mb-0 mt-2 text-[13px] text-ink-500">{!data.replyAvailable?'A verified sender and email provider must be set up before replies can be sent.':closed?'Reopen this message before replying.':'Sent from '+data.replyFrom+' in the standard PSF email template. When they reply, the conversation continues in that email inbox.'}</p>
   <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
    {closed?<button type="button" className={outline} disabled={busy||stale} onClick={e=>open({kind:'status',status:'open',trigger:e.currentTarget})}>Reopen message</button>:<button type="button" className={outline} disabled={busy||stale} onClick={e=>open({kind:'status',status:'closed',trigger:e.currentTarget})}><X className="size-4" aria-hidden/>Close without reply</button>}
    <button className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-brand-800 px-6 font-semibold text-white disabled:cursor-default disabled:opacity-50" disabled={busy||stale||!canReply}><Send className="size-4" aria-hidden/>{busy?'Saving…':'Send reply'}</button>
   </div>
  </form>}
  {(data.entries.length>0||canManage)&&<div className="mt-6 border-t border-line pt-5">
   {data.entries.length>0&&<><h3 className="m-0 text-[14px] font-semibold">Conversation and internal history</h3><ol className="m-0 mt-3 list-none space-y-3 p-0">{data.entries.map(entry=><History key={entry.id} entry={entry}/>)}</ol>{data.nextBefore&&<button type="button" className={clsx(outline,'mt-3')} disabled={more} onClick={older}>{more?'Loading…':'Load earlier activity'}</button>}</>}
   {canManage&&<details className={clsx(data.entries.length>0&&'mt-4')}><summary className="min-h-11 cursor-pointer py-3 text-[14px] font-semibold text-brand-800">Add an internal note</summary><form method="post" onSubmit={e=>{e.preventDefault();void saveNote();}}><textarea aria-label="Internal note" rows={3} required minLength={5} maxLength={5000} value={note} disabled={busy} onChange={e=>{setNote(e.target.value);noteRequest.current='';}} className="w-full rounded-2xl border-0 px-4 py-3 text-[16px] outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-brand-400 sm:text-[15px]"/><p className="mb-0 mt-1 text-[13px] text-ink-500">Visible to staff with Inbox access. Not emailed to the sender.</p><div className="mt-3 flex sm:justify-end"><button className={clsx(outline,'w-full sm:w-auto')} disabled={busy||stale}>Save note</button></div></form></details>}
  </div>}
  {ask&&<WorkspaceDialog className="confirmation-dialog" title={ask.kind==='unblock'?'Clear spam blocks':ask.status==='closed'?'Close without reply':ask.status==='spam'?'Mark as spam':'Reopen message'} trigger={ask.trigger} onClose={()=>{if(!busy)setAsk(null);}}>
   <form method="post" className="workspace-modal-form" onSubmit={e=>{e.preventDefault();void mutate(ask.kind==='status'?{action:'status',status:ask.status,reason}:{action:'unblock',reason},()=>ask.kind==='unblock'?'Spam blocks cleared':ask.status==='closed'?'Closed without reply':ask.status==='spam'?'Marked as spam':'Message reopened').then(ok=>{if(ok)setAsk(null);});}}>
    <div className="workspace-modal-body space-y-4">
     <p className="m-0 text-[14.5px] leading-relaxed text-ink-600">{ask.kind==='unblock'?'Clears only the email and network blocks created by this message. Blocks from other spam messages stay in force.':ask.status==='spam'?'This also blocks future enquiries from the same email and network address. Shared networks may contain other senders.':ask.status==='closed'?'No email is sent to '+data.email+'.':'The message returns to Open and can be replied to.'}</p>
     <label className="block text-sm font-semibold text-ink-800" htmlFor="inbox-reason">Reason<input id="inbox-reason" required minLength={5} maxLength={500} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} className="mt-2 h-12 w-full rounded-2xl border-0 px-4 text-[16px] font-normal ring-1 ring-line-strong focus:ring-2 focus:ring-brand-400 sm:text-[15px]"/></label>
     {error&&<p className="auth-error" role="alert">{error}</p>}
    </div>
    <footer className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={()=>setAsk(null)}>Cancel</button>{stale?<button type="button" className="btn btn-primary" disabled={busy} onClick={reload}>Reload latest message</button>:<button className={ask.kind==='status'&&ask.status==='spam'?'btn btn-danger':'btn btn-primary'} disabled={busy}>{busy?'Saving…':ask.kind==='unblock'?'Clear blocks':ask.status==='closed'?'Close message':ask.status==='spam'?'Mark as spam':'Reopen'}</button>}</footer>
   </form>
  </WorkspaceDialog>}
 </>;
}
const entryNames={reply:'Email reply',note:'Internal note',assignment:'Assignment',unblock:'Spam blocks cleared',status:'Status change'};
function History({entry:e}:{entry:InboxEntry}){
 return <li className="min-w-0 rounded-2xl bg-canvas p-3.5">
  <p className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-[13.5px] font-semibold">{entryNames[e.kind]}{e.delivery&&<span className="text-[12px] capitalize text-ink-500">{e.delivery}</span>}</p>
  <p className="mb-0 mt-0.5 text-[12.5px] text-ink-500">{e.actorName} · {when(e.createdAt)}{e.fromAddress&&' · from '+e.fromAddress}</p>
  <p className="mb-0 mt-2 whitespace-pre-wrap break-words text-[14px] leading-relaxed">{e.body}</p>
  {['failed','bounced'].includes(e.delivery||'')&&<p className="mb-0 mt-2 text-[13px] text-danger-700">This reply could not be delivered. Review the email configuration before sending a new reply.</p>}
  {e.delivery==='complained'&&<p className="mb-0 mt-2 text-[13px] text-danger-700">The recipient reported this email as spam. Future mail to this address is paused.</p>}
  {e.delivery==='suppressed'&&<p className="mb-0 mt-2 text-[13px] text-danger-700">Delivery is paused for this address, or staff access or the message status changed.</p>}
 </li>;
}
