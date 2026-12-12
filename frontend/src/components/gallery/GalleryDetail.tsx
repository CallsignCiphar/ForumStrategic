"use client";
import Image from 'next/image';
import Link from 'next/link';
import {Camera,Check,CircleAlert,CircleCheck,ExternalLink,MessageSquareQuote,PenLine,RotateCcw,Send,Undo2,X,XCircle} from 'lucide-react';
import clsx from 'clsx';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {accountApi,type AccountUser} from '@/lib/auth-client';
import {GALLERY_STATUS,type GalleryDetail as Detail} from '@/lib/gallery-workspace';
import {accountRank} from '@/lib/roles';
import {workspaceDate} from '@/lib/workspace';
import {formatShortDate} from '@/lib/format';
import {Field,inputCls,TextArea,TextInput} from '@/components/form';
import {btn} from '@/components/ui';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {useSensitiveAction} from '@/components/auth/SensitiveAction';
import {GalleryForm} from './GalleryForm';
import {GalleryStatus} from './GalleryQueue';
import {Card,KV,Note,PageHead,Person,Status,Timeline,type Step} from '@/components/workspace/WorkspaceKit';
const reasons=[['not_own_work','Not the photographer’s own work'],['sensitive_content','Restricted or operational detail'],['quality','Quality too low'],['duplicate','Duplicate photograph'],['out_of_scope','Outside the gallery’s scope'],['other','Other']] as const;
export function GalleryDetail({initial,user,admin=false}:{initial:Detail;user:AccountUser;admin?:boolean}){
 const [detail,setDetail]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[decision,setDecision]=useState('approve'),[note,setNote]=useState(''),[reasonCode,setReason]=useState(''),[dirty,setDirty]=useState(false),[dialog,setDialog]=useState<string|null>(null),[confirmation,setConfirmation]=useState(''),[original,setOriginal]=useState(false);
 const router=useRouter(),sensitive=useSensitiveAction(),feedback=useRef<HTMLParagraphElement>(null),mounted=useRef(true),trigger=useRef<HTMLElement|null>(null),p=detail.photo,base=admin?'/admin/gallery/':'/me/photos/';
 const restoreLabel=['published','pending_reactivation'].includes(p.status)?'Restore to inactive':p.status==='draft'?'Restore draft':['pending_review','approved'].includes(p.status)?'Restore to review':'Restore photograph';
 const permission=(value:string)=>user.permissions.includes(value),editable=!p.deletedAt&&(admin?permission('gallery.edit_any')&&['draft','pending_review','changes_requested'].includes(p.status):['draft','changes_requested'].includes(p.status));
 useEffect(()=>{setDetail(initial);},[initial]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 useEffect(()=>{if(p.status!=='approved'||p.deletedAt)return;let active=true,timer:ReturnType<typeof setTimeout>|undefined,request:AbortController|null=null;const started=Date.now();
  const refresh=async()=>{if(!active||Date.now()-started>30*60000)return;if(document.visibilityState==='hidden'){timer=setTimeout(refresh,10000);return;}request=new AbortController();try{const next=await accountApi<Detail>(base+p.id,'GET',undefined,request.signal);if(active){setDetail(next);if(next.photo.status==='published')setMessage('The photograph has been published.');else if(next.photo.lastError)setMessage('Publication needs an editor’s attention.');}}catch(error){if(active)setMessage('The publication status could not be refreshed. Reload this page to check it.');}finally{if(active)timer=setTimeout(refresh,Date.now()-started>60000?10000:3000);}};
  timer=setTimeout(refresh,3000);return()=>{active=false;if(timer)clearTimeout(timer);request?.abort();};
 },[base,p.id,p.status,p.deletedAt]);
 async function act(action:string,extra:Record<string,unknown>={}){
  if(busy||dirty)return;setBusy(true);setError('');setMessage('');
  try{const proof=action==='hard_delete'?await sensitive.verify('bulk-hard-delete:gallery'):null;
   const result=await accountApi<Detail|{deleted:true}>(base+p.id+'/actions','POST',{action,version:p.version,...extra},undefined,proof?{'x-psf-reauth':proof}:undefined);
   if(!mounted.current)return;if('deleted' in result){router.push(admin?'/admin/gallery':'/portal/contributions');router.refresh();return;}
   setDetail(result);setDialog(null);setConfirmation('');setNote('');setMessage(action==='approve'?'Approval saved. The photograph is queued for scanning, framing and publication.':action==='reactivate'&&!result.photo.active?'Reactivation requested. The photograph remains private until approved.':'The change was saved.');router.refresh();
  }catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setError(error instanceof Error?error.message:'This change could not be saved.');}
  finally{if(mounted.current)setBusy(false);}
 }
 const open=(action:string)=>{trigger.current=document.activeElement as HTMLElement;setConfirmation('');setDialog(action);};
 const hasPublished=detail.files.some(file=>file.variant==='display_2048'&&file.format==='jpeg'),preview=original?detail.originalUrl:hasPublished?'/api/v1'+base+p.id+'/published-preview':'/api/v1'+base+p.id+'/preview';
 const previewFile=detail.files.find(file=>original?file.variant==='original':hasPublished?file.variant==='display_2048'&&file.format==='jpeg':file.variant==='thumb_800'&&file.format==='webp');
 const originalFile=detail.files.find(file=>file.variant==='original');
 const credit=p.creditName||detail.owner?.name||'Photographer';
 const cameraFields=Object.entries(p.camera);
 const viewOptions=[{label:admin?(hasPublished?'Published copy':'Framed preview'):(hasPublished?'Published copy':'Private preview'),original:false},{label:'Original',original:true}];
 const canDecide=admin&&permission('gallery.decide')&&permission('gallery.publish')&&['pending_review','pending_reactivation'].includes(p.status)&&!p.deletedAt;
 const category=detail.categories.find(c=>c.id===p.categoryId)?.name||'Category unavailable';
 const canViewLive=p.status==='published'&&p.active&&!p.deletedAt;
 const editHref='/portal/contributions/upload?edit='+p.id;
 const viewLive=canViewLive&&<Link prefetch={false} href={'/gallery/'+p.slug} className={btn('secondary','md','rounded-full')}><ExternalLink className="size-4" aria-hidden/>View in gallery</Link>;

 const dialogs=<>
  {dialog&&<WorkspaceDialog title={dialog==='hard_delete'?'Permanently remove this photograph?':dialog==='delete'?'Move this photograph to deleted items?':dialog==='unpublish'?'Unpublish this photograph?':dialog==='withdraw'?'Withdraw this photograph?':'Deactivate this photograph?'} trigger={trigger.current} onClose={()=>{if(!busy)setDialog(null);}}><form onSubmit={event=>{event.preventDefault();void act(dialog,{...dialog==='hard_delete'?{confirmation}:(dialog==='unpublish'||dialog==='delete'&&admin)?{note}:{}});}}><div className="workspace-modal-body space-y-4">{error&&<p ref={feedback} role="alert" tabIndex={-1} className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}<p className="text-sm leading-relaxed">{dialog==='hard_delete'?'The photograph, review history and image files will be permanently removed. The administrative audit record remains. This requires your password and a fresh authenticator code.':dialog==='withdraw'?'Review will stop. You can reopen this photograph as a draft and submit it again.':p.publishedAt?'Public access will end. The private record remains available for review or restoration.':'The private record remains available for review or restoration.'}</p>{(dialog==='unpublish'||dialog==='delete'&&admin)&&<Field label="Reason (at least 5 characters)" required htmlFor="gallery-unpublish-note"><TextArea id="gallery-unpublish-note" required minLength={5} maxLength={2000} value={note} onChange={event=>setNote(event.target.value)}/></Field>}{dialog==='hard_delete'&&<Field label="Type DELETE to confirm" required htmlFor="gallery-delete-confirmation"><TextInput id="gallery-delete-confirmation" required pattern="DELETE" autoComplete="off" value={confirmation} onChange={event=>setConfirmation(event.target.value)}/></Field>}</div><footer className="workspace-modal-actions"><div className="btn-row"><button type="button" data-dialog-cancel disabled={busy} onClick={()=>setDialog(null)} className={btn('secondary')}>Cancel</button><button disabled={busy} className={btn('danger')}>{busy?'Saving…':'Confirm change'}</button></div></footer></form></WorkspaceDialog>}
  {sensitive.dialog}
 </>;
 if(!admin){
  const strip=!original&&!hasPublished,day=(value?:string|null)=>value?formatShortDate(value).replace(/\bSept\b/,'Sep'):undefined;
  const submitted:Step={t:'Submitted',d:day(p.submittedAt),s:'done'},live:Step={t:'Live in the gallery',s:'todo'},approved:Step={t:'Approved',d:day(p.decidedAt),s:'done'};
  const steps:Step[]=p.deletedAt?[{t:'Moved to deleted items',d:day(p.deletedAt),s:'bad'}]
   :p.status==='draft'?[{t:'Draft',d:'Not submitted yet',s:'now'},{t:'Editor review',s:'todo'},live]
   :p.status==='pending_review'||p.status==='pending_reactivation'?[submitted,{t:'Editor review',d:'Waiting for an editor',s:'now'},live]
   :p.status==='changes_requested'?[submitted,{t:'Changes requested',d:day(p.decidedAt),s:'done'},{t:'Resubmit',d:'Edit and send it again',s:'now'},live]
   :p.status==='approved'?[submitted,approved,{t:'Publishing',d:'Security check and credit strip',s:'now'},live]
   :canViewLive?[submitted,approved,{t:'Live in the gallery',d:day(p.publishedAt),s:'done'}]
   :[submitted,{t:GalleryStateName(p.status,p.active),d:day(p.decidedAt),s:'bad'}];
  const format=originalFile?.format.toUpperCase();
  return <><PageHead title={p.title} crumbs={[{label:'My Contributions',href:'/portal/contributions'},{label:p.reference}]} desc={p.reference+' · '+category} badge={<GalleryStatus status={p.status} active={p.active} deleted={!!p.deletedAt}/>}
    actions={canViewLive?<Link prefetch={false} href={'/gallery/'+p.slug} className={btn('primary','md','rounded-full')}><ExternalLink className="size-4" aria-hidden/>View in gallery</Link>
     :p.deletedAt?<button type="button" disabled={busy} onClick={()=>void act('restore')} className={btn('secondary','md','rounded-full')}><RotateCcw className="size-4" aria-hidden/>{restoreLabel}</button>
     :p.status==='changes_requested'||p.status==='draft'?<Link prefetch={false} href={editHref} className={btn('primary','md','rounded-full')}><PenLine className="size-4" aria-hidden/>{p.status==='changes_requested'?'Edit and resubmit':'Continue editing'}</Link>
     :p.status==='pending_review'?<button type="button" disabled={busy} onClick={()=>open('withdraw')} className={btn('secondary','md','rounded-full')}><Undo2 className="size-4" aria-hidden/>Withdraw</button>
     :['rejected','withdrawn','unpublished'].includes(p.status)?<button type="button" disabled={busy} onClick={()=>void act('reopen')} className={btn('secondary','md','rounded-full')}><RotateCcw className="size-4" aria-hidden/>Reopen as a draft</button>
     :undefined}/>
   {error&&!dialog&&<p ref={feedback} tabIndex={-1} role="alert" className="mb-5 rounded-2xl bg-danger-50 p-4 text-sm text-danger-700">{error}</p>}{message&&<p role="status" className="mb-5 rounded-2xl bg-mint-100 p-4 text-sm leading-relaxed text-brand-900">{message}</p>}{p.lastError&&<p role="alert" className="mb-5 rounded-2xl bg-attn-50 p-4 text-sm leading-relaxed text-attn-700">{p.lastError}</p>}
   <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
    <div className="min-w-0 space-y-5">
     {p.lastNote&&p.status==='changes_requested'&&<Note icon={MessageSquareQuote} tone="violet" title="Editor feedback">&ldquo;{p.lastNote}&rdquo;</Note>}
     {p.lastNote&&['rejected','unpublished'].includes(p.status)&&<Note icon={XCircle} tone="red" title="Reason">{p.lastNote} <Link href="/editorial-policy" className="font-semibold underline">Editorial policy</Link></Note>}
     <figure className="m-0 overflow-hidden rounded-2xl bg-brand-950 shadow-soft">
      <img key={preview} src={preview} alt={p.alt||'Private photograph'} width={previewFile?.width||p.width} height={previewFile?.height||p.height} className="block h-auto max-h-[70dvh] w-full object-contain"/>
      {strip&&<CreditStrip credit={credit}/>}
     </figure>
    </div>
    <aside className="min-w-0 space-y-4">
     <Card title="Status"><Timeline steps={steps}/></Card>
     <Card title="Details"><KV items={[['Category',category],['Location',p.location||'None'],['Taken',day(p.takenOn)||'None'],['Tags',p.tags.join(', ')||'None'],['Original',[p.width+' × '+p.height,(p.originalBytes/1048576).toFixed(1)+' MB',format].filter(Boolean).join(' · ')],...canViewLive?[['Views',p.views.toLocaleString('en-GB')],['Downloads',p.downloads.toLocaleString('en-GB')]] as [string,string][]:[]]}/></Card>
     <Card title="Search and sharing"><KV items={[['Meta title',p.metaTitle||p.title+' | Pakistan Strategic Forum'],['Meta description',p.metaDescription||p.caption||'None'],['Alt text',p.alt||'None']]}/></Card>
    </aside>
   </div>
   {dialogs}
  </>;
 }
 return <><SettingsLeaveGuard dirty={dirty||busy||canDecide&&(!!note.trim()||!!reasonCode||decision!=='approve')}/>
  <div className={admin?'max-sm:[&_h1]:basis-full':undefined}><PageHead title={p.title} crumbs={[{label:admin?'Gallery':'My Contributions',href:admin?'/admin/gallery':'/portal/contributions'},{label:p.reference}]}
   desc={admin?[p.reference,p.submittedAt&&'Submitted '+workspaceDate(p.submittedAt)].filter(Boolean).join(' · '):category}
   badge={admin&&p.status==='pending_review'&&!p.deletedAt?<Status s="Pending review"/>:<GalleryStatus status={p.status} active={p.active} deleted={!!p.deletedAt}/>}
   actions={(viewLive||!admin&&editable)?<>{viewLive}{!admin&&editable&&<Link prefetch={false} href={editHref} className={btn('primary','md','rounded-full')}><PenLine className="size-4" aria-hidden/>{p.status==='changes_requested'?'Edit and resubmit':'Continue editing'}</Link>}</>:undefined}/></div>

  {error&&!dialog&&<p ref={feedback} tabIndex={-1} role="alert" className="mb-5 rounded-2xl bg-danger-50 p-4 text-sm text-danger-700">{error}</p>}{message&&<p role="status" className="mb-5 rounded-2xl bg-mint-100 p-4 text-sm leading-relaxed text-brand-900">{message}</p>}{p.lastError&&<p role="alert" className="mb-5 rounded-2xl bg-attn-50 p-4 text-sm leading-relaxed text-attn-700">The photograph could not be published automatically. It remains private and needs an editor’s attention.</p>}
  <div className={admin?"grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]":"grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"}>
   <div className="min-w-0 space-y-5">
    <div className={admin?'':'rounded-3xl bg-white p-4 shadow-soft'}>
     <div className={admin?'mb-3 inline-flex max-w-full flex-wrap rounded-full bg-white p-1 shadow-soft':'mb-4 flex flex-wrap gap-2'} role="group" aria-label="Photograph preview">
      {viewOptions.map(option=><button type="button" key={option.label} aria-pressed={original===option.original} onClick={()=>setOriginal(option.original)} className={admin?clsx('min-h-10 rounded-full px-4 text-[13px] font-semibold',original===option.original?'bg-brand-800 text-white':'text-ink-600 hover:bg-brand-50'):btn(original===option.original?'primary':'secondary','md','rounded-full')}>{option.label}</button>)}
     </div>
     <figure className={clsx('overflow-hidden rounded-2xl bg-brand-950',admin&&'shadow-soft')}>
      <img key={preview} src={preview} alt={p.alt||'Private photograph'} width={previewFile?.width||p.width} height={previewFile?.height||p.height} className="block max-h-[70dvh] w-full object-contain"/>
      {admin&&!original&&!hasPublished&&<CreditStrip credit={credit}/>}
     </figure>
     {!hasPublished&&!original&&<p className="mt-2 text-xs leading-relaxed text-ink-600">Private preview. The server adds the final credit strip after approval.</p>}
    </div>
   {admin&&<div className="grid gap-5 md:grid-cols-2">
    <Card title="Automatic checks">
     <ul className="space-y-2.5 text-[14px]">
      {[['File',[originalFile?.format.toUpperCase(),(p.originalBytes/1048576).toFixed(2)+' MB of '+detail.quota.maxBytes/1048576+' MB'].filter(Boolean).join(' · '),!originalFile],
        ['Dimensions',p.width+' × '+p.height+' px',false],
        ['EXIF data',cameraFields.length?'Camera details available below':'No camera metadata is available',!cameraFields.length],
        ['Similar uploads',detail.nearDuplicates.length?detail.nearDuplicates.length+' potential matches to inspect':'No close image-hash matches found',detail.nearDuplicates.length>0],
       ].map(([label,value,warning])=><li key={String(label)} className="flex gap-2.5">
        {warning?<CircleAlert className="size-5 shrink-0 text-attn-700" aria-hidden/>:<CircleCheck className="size-5 shrink-0 text-brand-600" aria-hidden/>}
        <span><strong className="block font-semibold">{label}</strong><span className={warning?'text-attn-700':'text-ink-600'}>{value}</span></span>
       </li>)}
     </ul>
     {detail.nearDuplicates.length>0&&<ul className="mt-3 space-y-2 border-t border-line pt-3">{detail.nearDuplicates.map(match=><li key={match.id}><Link prefetch={false} href={'/admin/gallery/'+match.id} className="inline-flex items-center text-sm font-semibold text-brand-800 underline">{match.reference}, {match.title}</Link></li>)}</ul>}
    </Card>
    <Card title="EXIF"><KV items={[
     ...cameraFields.map(([label,value]):[string,string]=>[label.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,character=>character.toUpperCase()),String(value)]),
     ['Reported date',p.takenOn?formatShortDate(p.takenOn):'Not supplied'],
     ['Public metadata','GPS and serial numbers are removed from public copies.'],
    ]}/></Card>
   </div>}

   {(!admin||!editable)&&<section className="rounded-3xl bg-white p-5 shadow-soft"><h2 className="font-semibold">Photo description</h2><dl className="mt-4 space-y-4 text-sm">{[['Caption',p.caption||'No caption added'],['Alt text',p.alt||'No description added'],...(admin&&p.metaTitle?[['Meta title',p.metaTitle]]:[]),...(admin&&p.metaDescription?[['Meta description',p.metaDescription]]:[])].map(([label,value])=><div key={label}><dt className="font-semibold text-ink-800">{label}</dt><dd className="mt-2 whitespace-pre-line break-words leading-relaxed text-ink-600">{value}</dd></div>)}</dl></section>}
   {p.lastNote&&['changes_requested','rejected','unpublished'].includes(p.status)&&<section className="rounded-3xl bg-attn-50 p-5"><h2 className="font-semibold">Editor feedback</h2><p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">{p.lastNote}</p></section>}
   {admin&&editable&&<GalleryForm key={p.id+':'+p.version} initial={detail} categories={detail.uploadCategories??detail.categories} quota={detail.quota} credit={detail.owner?.name||p.creditName||'Photographer'} admin onDirtyChange={setDirty} onSaved={next=>{setDetail(next);setDirty(false);setMessage('Corrections saved.');router.refresh();}}/>}

  </div><aside className="min-w-0 space-y-5 xl:sticky xl:top-24">
   {canDecide&&<section className="rounded-3xl bg-white p-5 shadow-soft ring-2 ring-mint-500"><h2 className="mb-4 text-base font-semibold">Decision</h2><form onSubmit={event=>{event.preventDefault();void act(decision,{note,...decision==='reject'?{reasonCode}:{}});}} className="space-y-4"><fieldset disabled={busy||dirty} className="grid grid-cols-3 gap-2 border-0 p-0"><legend className="sr-only">Editorial decision</legend>{[['approve','Approve',Check],['request_changes','Request changes',PenLine],['reject','Reject',X]].map(([value,label,I])=>{const Icon=I as typeof Check;return <label key={value as string} className={'cursor-pointer rounded-2xl p-3 text-xs font-semibold ring-1 '+(decision===value?'bg-mint-100 text-brand-900 ring-brand-600':'text-ink-700 ring-line-strong')}><input type="radio" className="mb-2 mr-2 accent-brand-800" name="decision" value={value as string} checked={decision===value} onChange={()=>setDecision(value as string)}/><Icon className="mb-2 size-5" aria-hidden/>{label as string}</label>;})}</fieldset>
    {decision==='reject'&&<Field label="Reason" required htmlFor="gallery-reason"><select id="gallery-reason" required className={inputCls} value={reasonCode} disabled={busy||dirty} onChange={event=>setReason(event.target.value)}><option value="">Choose reason</option>{reasons.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></Field>}
    <Field label={'Note to photographer'+(decision==='approve'?' (optional)':'')} required={decision!=='approve'} htmlFor="gallery-note"><TextArea id="gallery-note" value={note} disabled={busy||dirty} required={decision!=='approve'} minLength={decision==='approve'?undefined:5} maxLength={2000} rows={3} onChange={event=>setNote(event.target.value)}/></Field>
    <p className="text-xs leading-relaxed text-ink-500">{dirty?'Save your corrections before recording a decision.':decision==='approve'?'Approval queues the photograph for a fresh security check, credit framing and publication.':'The photographer receives this decision and your note.'}</p><button disabled={busy||dirty} className={btn(decision==='reject'?'danger':'primary','lg','w-full rounded-full')}><Send className="size-4" aria-hidden/>{busy?'Saving…':decision==='approve'?'Approve and publish':'Send decision'}</button>
   </form></section>}
   {!admin&&<Card title="Status"><KV items={[
    ['Status',<GalleryStatus status={p.status} active={p.active} deleted={!!p.deletedAt}/>],
    ['Submitted',workspaceDate(p.submittedAt)],['Decision',workspaceDate(p.decidedAt)],['Published',workspaceDate(p.publishedAt)],
    ...canViewLive?[['Views',p.views.toLocaleString('en-GB')],['Downloads',p.downloads.toLocaleString('en-GB')]] as [string,string][]:[],
   ]}/></Card>}
   {admin&&(detail.owner||p.creditName)&&<Card title="Photographer" action={<Camera className="size-5 text-brand-600" aria-hidden/>}>
    <Person i={(detail.owner?.name||p.creditName||'').trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('')} name={
     detail.owner&&permission('users.view')?<Link prefetch={false} href={'/admin/users/'+p.ownerId} className="hover:text-brand-700">{detail.owner.name}</Link>:detail.owner?.name||p.creditName
    }/>
    <p className="mt-3 text-[13px] text-ink-500">{detail.quota.used} of {detail.quota.limit} uploads this month.{p.submittedAt&&' Submitted '+workspaceDate(p.submittedAt)+'.'}</p>
   </Card>}
   <Card title="Details"><KV items={[['Photographer',detail.owner?.name||p.creditName||'Contributor'],['Category',category],['Location',p.location||'None'],['Date taken',p.takenOn?formatShortDate(p.takenOn):'None'],['Created',workspaceDate(p.createdAt)],...admin?[['Submitted',workspaceDate(p.submittedAt)],['Published',workspaceDate(p.publishedAt)]] as [string,string][]:[],['Tags',p.tags.join(', ')||'None']]}/></Card>
   {!admin&&(p.metaTitle||p.metaDescription)&&<Card title="Search and sharing"><KV items={[['Meta title',p.metaTitle||p.title],['Meta description',p.metaDescription||p.caption]]}/></Card>}

   {admin&&permission('gallery.write_direct')&&p.deskCredit&&p.status==='published'&&!p.deletedAt&&<section className="rounded-3xl bg-white p-5 shadow-soft"><h2 className="font-semibold">PSF desk credit</h2><form className="mt-3 space-y-3" onSubmit={event=>{event.preventDefault();const value=String(new FormData(event.currentTarget).get('credit')||'').trim();if(value&&value!==p.deskCredit)void act('edit_credit',{credit:value});}}><label htmlFor="desk-credit" className="text-sm text-ink-600">Shown on the framed photograph and its copyright field. Saving re-frames and publishes the photograph again.</label><input id="desk-credit" name="credit" defaultValue={p.deskCredit} minLength={2} maxLength={120} required disabled={busy||dirty} className={inputCls}/><button type="submit" disabled={busy||dirty} className={btn('secondary','md','rounded-full')}>Save credit</button></form></section>}
   {admin&&permission('gallery.publish')&&!p.deletedAt&&<section className="rounded-3xl bg-white p-5 shadow-soft"><h2 className="font-semibold">Placement</h2><label className="mt-4 flex min-h-11 items-center justify-between gap-4 text-sm"><span>Allow framed downloads</span><input type="checkbox" checked={p.allowDownload} disabled={busy||dirty||p.status==='approved'||!permission('gallery.edit_any')} onChange={event=>void act('downloads',{allowDownload:event.target.checked})} className="size-5 accent-brand-800"/></label>{p.status==='published'&&p.active&&permission('featured.manage')&&<label className="mt-3 flex min-h-11 items-center justify-between gap-4 border-t border-line pt-3 text-sm"><span>Feature on the homepage</span><input type="checkbox" checked={p.featuredHome} disabled={busy||dirty} onChange={event=>void act('feature',{featured:event.target.checked})} className="size-5 accent-brand-800"/></label>}</section>}
   <section className="rounded-3xl bg-white p-5 shadow-soft"><h2 className="font-semibold">Actions</h2><div className="mt-4 flex flex-col gap-3">
    {!p.deletedAt&&['pending_review','changes_requested'].includes(p.status)&&!admin&&<button type="button" disabled={busy||dirty} onClick={()=>open('withdraw')} className={btn('secondary','md','rounded-full')}>Withdraw photograph</button>}
    {!p.deletedAt&&['rejected','withdrawn','unpublished'].includes(p.status)&&(!admin||permission('gallery.edit_any'))&&<button type="button" disabled={busy||dirty} onClick={()=>void act('reopen')} className={btn('secondary','md','rounded-full')}>Reopen as a draft</button>}
    {!p.deletedAt&&p.status==='published'&&(!admin||permission('gallery.deactivate'))&&(<button type="button" disabled={busy||dirty} onClick={()=>p.active?open('deactivate'):void act('reactivate')} className={btn('secondary','md','rounded-full')}>{p.active?'Deactivate photograph':admin&&permission('gallery.publish')?'Reactivate photograph':'Request reactivation'}</button>)}
    {!p.deletedAt&&admin&&permission('gallery.publish')&&['published','approved'].includes(p.status)&&<button type="button" disabled={busy||dirty} onClick={()=>open('unpublish')} className={btn('secondary','md','rounded-full')}>Unpublish</button>}
    {(!admin||permission('gallery.delete'))&&<button type="button" disabled={busy||dirty} onClick={()=>p.deletedAt?void act('restore'):open('delete')} className={btn(p.deletedAt?'secondary':'danger','md','rounded-full')}>{p.deletedAt?restoreLabel:'Move to deleted items'}</button>}
    {admin&&p.deletedAt&&permission('gallery.hard_delete')&&accountRank(user)>=4&&<button type="button" disabled={busy||dirty} onClick={()=>open('hard_delete')} className={btn('danger','md','rounded-full')}>Permanently delete</button>}
   </div></section>
   <section className="rounded-3xl bg-white p-5 shadow-soft"><h2 className="font-semibold">History</h2><ol className="mt-4 space-y-4 border-l border-line pl-4" role="list">{detail.history.map(event=><li key={event.id}><p className="text-sm font-semibold">{{uploaded:'Uploaded',file_replaced:'Photograph replaced',edited:'Details updated',submit:'Submitted for review',submitted:'Submitted for review',approve:'Approved',request_changes:'Changes requested',reject:'Not accepted',published:'Published',unpublish:'Unpublished',withdraw:'Withdrawn',deactivate:'Deactivated',reactivate:'Reactivation updated',delete:'Moved to deleted items',restore:'Restored',reopen:'Reopened as a draft',assign:'Assigned for review',move_category:'Category changed',downloads:'Download setting updated',feature:'Homepage placement updated',removed_ban:'Removed following account restriction'}[event.action]||GALLERY_STATUS[event.action]||event.action.replaceAll('_',' ')}</p><p className="mt-1 text-xs text-ink-500">{workspaceDate(event.createdAt)} · version {event.version}</p>{event.note&&<p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{event.note}</p>}</li>)}</ol></section>
  </aside></div>
  {dialogs}
 </>;
}

function GalleryStateName(status:string,active:boolean){return status==='rejected'?'Not approved':status==='published'&&!active?'Inactive':GALLERY_STATUS[status]||status;}
function CreditStrip({credit}:{credit:string}){return <figcaption className="flex items-center justify-between gap-1.5 bg-brand-900 px-2 py-1 text-[10px] font-medium text-white sm:gap-3 sm:px-4 sm:py-2 sm:text-xs">
 <span className="flex min-w-0 items-center gap-1.5"><Image src="/brand/psf-emblem-300.png" width={18} height={18} alt="" className="shrink-0 rounded-full bg-white"/><span className="hidden shrink-0 font-serif font-semibold sm:inline">Pakistan Strategic Forum</span><span className="truncate">© {credit}</span></span>
 <span className="shrink-0 text-mint-300">forumstrategic.com</span>
</figcaption>;}
