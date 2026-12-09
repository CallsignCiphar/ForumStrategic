"use client";
import Link from 'next/link';
import {useEffect,useId,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {CheckCircle2,CircleAlert,FileImage,ImagePlus,Info,RefreshCw,Save,Search,Send,X} from 'lucide-react';
import {AccountError,accountApi} from '@/lib/auth-client';
import type {GalleryDetail,GalleryQuota} from '@/lib/gallery-workspace';
import {LegalAcknowledgement,type LegalVersionSet} from '@/components/LegalAcknowledgement';
import {Field,inputCls,TextArea,TextInput} from '@/components/form';
import {btn} from '@/components/ui';
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {TagInput} from '@/components/workspace/TagInput';

type Metadata={title:string;caption:string;categoryId:string;location:string;takenOn:string|null;tags:string[];alt:string;metaTitle:string;metaDescription:string};
type Picked={file:File;url:string;width:number;height:number;uploadId:string};
const metadataOf=(initial?:GalleryDetail):Metadata=>({title:initial?.photo.title||'',caption:initial?.photo.caption||'',categoryId:initial?.photo.categoryId||'',location:initial?.photo.location||'',takenOn:initial?.photo.takenOn||null,tags:initial?.photo.tags||[],alt:initial?.photo.alt||'',metaTitle:initial?.photo.metaTitle||'',metaDescription:initial?.photo.metaDescription||''});
export function GalleryForm({initial,categories,quota,credit,admin=false,desk=false,onSaved,onDirtyChange}:{initial?:GalleryDetail;categories:{id:string;name:string}[];quota:GalleryQuota;credit:string;admin?:boolean;desk?:boolean;onSaved?:(result:GalleryDetail)=>void;onDirtyChange?:(dirty:boolean)=>void}){
 const router=useRouter(),uid=useId(),form=useRef<HTMLFormElement>(null),feedback=useRef<HTMLParagraphElement>(null),input=useRef<HTMLInputElement>(null),chooser=useRef<HTMLButtonElement>(null),selection=useRef(0),request=useRef<AbortController|null>(null),finished=useRef(false),saveIntent=useRef<'draft'|'submit'|'admin'>('draft');
 const [data,setData]=useState(()=>metadataOf(initial)),[tags,setTags]=useState(initial?.photo.tags.join(', ')||''),[picked,setPicked]=useState<Picked|null>(null),[dragging,setDragging]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[field,setField]=useState(''),[legal,setLegal]=useState<LegalVersionSet|null>(null),[currentQuota,setQuota]=useState(quota),[deskCredit,setDeskCredit]=useState('PSF');
 const baseline=useRef(JSON.stringify(metadataOf(initial))),dirty=!!picked||JSON.stringify({...data,tags:tags.split(',').map(tag=>tag.trim()).filter(Boolean)})!==baseline.current;
 useEffect(()=>()=>{request.current?.abort();selection.current++;},[]);
 useEffect(()=>{if(dirty)finished.current=false;onDirtyChange?.(dirty);},[dirty,onDirtyChange]);
 useEffect(()=>()=>{if(picked)URL.revokeObjectURL(picked.url);},[picked]);
 useEffect(()=>{if(error){const target=field==='file'?chooser.current:field?form.current?.elements.namedItem(field) as HTMLElement|null:null;(target||feedback.current)?.focus();}},[error,field]);
 const retainedCategory=initial&&!categories.some(category=>category.id===initial.photo.categoryId)
  ? initial.categories.find(category=>category.id===initial.photo.categoryId) : undefined;
 const update=(key:keyof Metadata,value:string)=>{setData(current=>({...current,[key]:value}));setError('');setField('');};
 const pick=(file:File)=>{setError('');setField('');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>20*1024*1024){setError('Choose a JPEG, PNG or WebP photograph up to 20 MB.');setField('file');return;}
  const number=++selection.current,url=URL.createObjectURL(file),image=new window.Image();
  image.onerror=()=>{URL.revokeObjectURL(url);if(number===selection.current){setError('We could not read this photograph. Choose another file.');setField('file');}};
  image.onload=()=>{if(number!==selection.current){URL.revokeObjectURL(url);return;}const width=image.naturalWidth,height=image.naturalHeight,long=Math.max(width,height),short=Math.min(width,height);
   if(width*height>64_000_000){setError('This photograph is larger than 64 megapixels. Export a smaller copy and try again.');setField('file');}
   setPicked({file,url,width,height,uploadId:crypto.randomUUID()});};image.src=url;
 };
 async function save(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(busy)return;
  const submit=!admin&&!desk&&(event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='submit';
  saveIntent.current=admin?'admin':submit?'submit':'draft';const takenOn=String(new FormData(event.currentTarget).get('takenOn')||'');
  setError('');setField('');setBusy(true);const controller=new AbortController();request.current=controller;
  try{
   if(!data.title.trim())throw new AccountError('invalid','Add a title.','title');
   if(!data.categoryId)throw new AccountError('invalid','Choose a gallery category.','categoryId');
   if(!initial&&!picked)throw new AccountError('invalid','Choose your photograph first.','file');
   if(picked&&!validFile)throw new AccountError('invalid','Choose a photograph that passes all upload checks.','file');
   if(submit&&!legal)throw new AccountError('invalid','Read and confirm the current Contributor Agreement.','agreements');
   const values={...data,takenOn:takenOn||null,tags:tags.split(',').map(tag=>tag.trim()).filter(Boolean)};
   const declarations=submit?{ownWork:new FormData(event.currentTarget).get('ownWork')==='on',noSensitiveContent:true,licenceToPublish:true,contributorAgreement:true}:undefined;
   let saved:GalleryDetail;
   if(picked){
    if(!desk&&currentQuota.used>=currentQuota.limit)throw new AccountError('gallery_monthly_limit','Your monthly upload allowance has been used. You can still update the details of an existing photograph.','file');
    const payload=new FormData();payload.set('file',picked.file);payload.set('kind','gallery-photo');payload.set('uploadId',picked.uploadId);payload.set('alt',data.alt.trim().length>=3?data.alt:'Private gallery draft');payload.set('credit',credit);payload.set('metadata',JSON.stringify({...values,...initial&&!desk?{version:initial.photo.version}:{},submit,...desk?{deskCredit}:{},...submit?{declarations,legalVersions:legal}:{}}));
    const response=await fetch(desk?'/api/v1/admin/gallery/desk':'/api/v1/me/photos'+(initial?'/'+initial.photo.id+'/file':''),{method:'POST',body:payload,credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])});
    const result=await response.json().catch(()=>null);if(!response.ok&&result?.error?.field==='legalVersions')window.dispatchEvent(new Event('psf-legal-changed'));if(!response.ok)throw new AccountError(result?.error?.code||'request_failed',result?.error?.message||'The upload could not be saved. Please try again.',result?.error?.field);
    if(desk){finished.current=true;router.push('/admin/gallery/'+result.id+'?published=desk');router.refresh();return;}setQuota(result.quota);saved=await accountApi<GalleryDetail>('/me/photos/'+result.id,'GET',undefined,controller.signal);
   }else{
    saved=await accountApi<GalleryDetail>((admin?'/admin/gallery/':'/me/photos/')+initial!.photo.id,'PATCH',{...values,version:initial!.photo.version},controller.signal);
    if(submit)saved=await accountApi<GalleryDetail>('/me/photos/'+saved.photo.id+'/actions','POST',{action:'submit',version:saved.photo.version,declarations,legalVersions:legal},controller.signal);
   }
   finished.current=true;baseline.current=JSON.stringify(values);
   if(onSaved){onSaved(saved);return;}
   router.push('/portal/contributions/'+saved.photo.id+(submit&&saved.photo.status==='pending_review'?'/submitted':''));router.refresh();
  }catch(error){if(controller.signal.aborted)return;setError(error instanceof Error&&error.name==='TimeoutError'?'The upload could not be confirmed in time. Retry with the same details; an already saved upload is not counted twice.':error instanceof Error?error.message:'The photograph could not be saved.');const name=error instanceof AccountError?(error.field||'').replace(/^metadata\./,'').replace(/^declarations\./,'').split('.')[0]:'';setField(name==='legalVersions'?'agreements':name);}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 const source=picked?.url||initial?.originalUrl,remaining=currentQuota.limit-currentQuota.used;
 const width=picked?.width||initial?.photo.width||0,height=picked?.height||initial?.photo.height||0,bytes=picked?.file.size||initial?.photo.originalBytes||0;
 const fileType=picked?.file.type.replace('image/','').toUpperCase()||initial?.files.find(file=>file.variant==='original')?.format.toUpperCase()||'Previously scanned image';
 const checks=[{label:'File type',detail:fileType,ok:true},{label:'File size',detail:(bytes<1048576?Math.ceil(bytes/1024)+' KB':(bytes/1048576).toFixed(1)+' MB')+' of 20 MB',ok:bytes>0&&bytes<=20*1024*1024},{label:'Dimensions',detail:width?width.toLocaleString('en-GB')+' × '+height.toLocaleString('en-GB')+' px (any size accepted)':'Choose a photograph',ok:true},{label:'Decoded image',detail:(width*height/1000000).toFixed(1)+' megapixels (up to 64)',ok:width*height<=64000000}];
 const validFile=!!source&&checks.every(check=>check.ok),today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const declarations=[['ownWork','I took this photograph myself. (Optional)'],['noSensitiveContent','It contains no restricted sites, operational details or personnel in sensitive roles.'],['licenceToPublish','I give PSF permission to publish it with my credit, under the Contributor Agreement.']];
 return <>{!admin&&<SettingsLeaveGuard dirty={!finished.current&&(dirty||busy)}/>}<form ref={form} onSubmit={save} method="post" className={admin?'block':'grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]'}>
  <div className="min-w-0 space-y-5">
   {busy&&<p role="status" className="rounded-2xl bg-mint-100 p-4 text-sm leading-relaxed text-brand-900">{picked?'Uploading and checking the photograph…':admin?'Saving corrections…':'Saving your changes…'}</p>}
   {error&&<p ref={feedback} id={uid+'-error'} tabIndex={-1} role="alert" className="rounded-2xl bg-danger-50 p-4 text-sm leading-relaxed text-danger-700">{error}</p>}
   {!admin&&initial?.photo.lastNote&&<div className="flex gap-3 rounded-[20px] bg-attn-50 p-4 sm:p-5"><Info className="mt-0.5 size-5 shrink-0 text-attn-700" aria-hidden/><div><p className="font-semibold">The editor’s note</p><p className="mt-2 text-sm leading-relaxed text-ink-700">{initial.photo.lastNote}</p></div></div>}
   {!admin&&<section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-[17px] font-semibold">1. {desk?'The photo':'Your photo'}</h2>{!desk&&<span className="text-sm tabular-nums text-ink-500">{currentQuota.used} of {currentQuota.limit} uploads used this month</span>}</div>
    {source&&<><div className="overflow-hidden rounded-2xl bg-brand-950"><img src={source} alt={data.alt||'Private photograph preview'} className="block max-h-[520px] w-full object-contain"/><div className="flex min-h-11 flex-wrap items-center justify-between gap-2 bg-brand-900 px-4 py-3 text-xs text-white"><span className="font-medium">© {desk?(deskCredit.trim()||'PSF'):credit}</span><span className="text-mint-300">forumstrategic.com</span></div></div><p className="mt-3 text-xs leading-relaxed text-ink-500">Preview only. Your original stays private; the server adds the final credit strip after approval.</p></>}
    <fieldset disabled={busy||remaining<=0} className="mt-4 border-0 p-0"><legend className="sr-only">Select a photograph</legend>
     <input ref={input} id={uid+'-file'} name="file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose photograph" aria-invalid={field==='file'||undefined} hidden tabIndex={-1} onChange={event=>{if(event.target.files?.[0])pick(event.target.files[0]);event.target.value='';}}/>
     {!source ? <button ref={chooser} type="button" aria-describedby={field==='file'?uid+'-error':undefined} onClick={()=>input.current?.click()}
      className={'w-full rounded-[22px] border-2 border-dashed px-6 py-12 sm:py-16 text-center transition '+(dragging?'border-brand-500 bg-brand-50':'border-line-strong bg-canvas hover:border-brand-300')}
      onDragOver={event=>{event.preventDefault();if(remaining>0&&!busy)setDragging(true);}} onDragLeave={()=>setDragging(false)}
      onDrop={event=>{event.preventDefault();setDragging(false);if(remaining<=0||busy)return;if(event.dataTransfer.files.length!==1){setError('Choose one photograph at a time.');setField('file');return;}pick(event.dataTransfer.files[0]);}}>
      <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-white text-brand-700 shadow-soft"><ImagePlus className="size-8" aria-hidden/></span>
      <span className="mt-4 block text-[17px] font-semibold">Drop your photo here or browse</span>
      <span className="mt-1 block text-sm text-ink-600">JPEG, PNG, WebP · up to 20 MB · any dimensions · one photo at a time</span>
     </button> : <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3"
      onDragOver={event=>event.preventDefault()}
      onDrop={event=>{event.preventDefault();if(remaining<=0||busy)return;if(event.dataTransfer.files.length!==1){setError('Choose one photograph at a time.');setField('file');return;}pick(event.dataTransfer.files[0]);}}>
      <FileImage className="size-5 shrink-0 text-brand-700" aria-hidden />
      <span className="min-w-0 flex-1 break-words text-sm font-semibold">{picked?picked.file.name:'Uploaded photograph'}</span>
      <button ref={chooser} type="button" aria-describedby={field==='file'?uid+'-error':undefined} className={btn('secondary','sm','min-h-11 rounded-full')} onClick={()=>input.current?.click()}><RefreshCw className="size-4" aria-hidden />Replace file</button>
      {picked&&<button type="button" disabled={busy} className="grid size-11 place-items-center rounded-full bg-white hover:bg-mint-100" aria-label="Remove selected photograph" onClick={()=>{setPicked(null);setError('');setField('');requestAnimationFrame(()=>chooser.current?.focus());}}><X className="size-4" aria-hidden/></button>}
     </div>}
    </fieldset>
    {remaining<=0&&<p className="mt-3 text-sm text-attn-700">Your allowance resets at the start of next month in PKT. Metadata edits to existing photographs remain available.</p>}
    <p className="mt-3 text-[13px] leading-relaxed text-ink-500">The short side needs at least 800 px and the shape no wider than 3 to 1. Please do not add borders or watermarks.</p>
    <div className="mt-5 border-t border-line pt-5 xl:hidden"><h3 className="font-semibold">Upload checks</h3><UploadChecks checks={checks} selected={!!source}/></div>
   </section>}
   <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><h2 className="mb-2 text-[17px] font-semibold">{admin?'Photograph details':'2. About the photo'}</h2>
    <fieldset disabled={busy} className="grid gap-5 border-0 p-0 sm:grid-cols-2">
     <Field label="Title" required htmlFor={uid+'-title'} counter={data.title.length+' / 100'} error={field==='title'?error:undefined} className="sm:col-span-2"><TextInput id={uid+'-title'} name="title" placeholder="For example, JF-17 on a dawn patrol over the Margalla Hills" required maxLength={100} value={data.title} onChange={event=>update('title',event.target.value)}/></Field>
     <Field label="Caption" required htmlFor={uid+'-caption'} hint="What, where and when. Shown under the photo." counter={data.caption.length+' / 500'} error={field==='caption'?error:undefined} className="sm:col-span-2"><TextArea id={uid+'-caption'} name="caption" required maxLength={500} rows={3} value={data.caption} onChange={event=>update('caption',event.target.value)}/></Field>
     <Field label="Category" required htmlFor={uid+'-category'} error={field==='categoryId'?error:undefined}><select id={uid+'-category'} name="categoryId" required className={inputCls} value={data.categoryId} onChange={event=>update('categoryId',event.target.value)}><option value="">Choose a category</option>{retainedCategory&&<option value={retainedCategory.id}>{retainedCategory.name} (current category)</option>}{categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></Field>
     <div className="photo-tags min-w-0"><TagInput value={tags.split(',').map(tag=>tag.trim()).filter(Boolean)} onChange={next=>{setTags(next.join(', '));setError('');setField('');}} help="Up to 10. Press Enter after each." placeholder="Type and press Enter"/>{field==='tags'&&<p className="mt-2 text-[13px] text-danger-700" role="alert">{error}</p>}</div>
     <Field label="Location" required htmlFor={uid+'-location'} error={field==='location'?error:undefined}><TextInput id={uid+'-location'} name="location" placeholder="City, base or area" required maxLength={120} value={data.location} onChange={event=>update('location',event.target.value)}/></Field>
     <Field label="Date taken" required htmlFor={uid+'-taken'} error={field==='takenOn'?error:undefined}><TextInput id={uid+'-taken'} name="takenOn" type="date" required max={today} value={data.takenOn||''} onInput={event=>update('takenOn',event.currentTarget.value)} onChange={event=>update('takenOn',event.target.value)}/></Field>
     <Field label="Alt text" required htmlFor={uid+'-alt'} hint="Describe what the photo shows for people using screen readers and for search engines." error={field==='alt'?error:undefined} counter={data.alt.length+' / 160'} className="sm:col-span-2"><TextInput id={uid+'-alt'} name="alt" required minLength={3} maxLength={160} value={data.alt} onChange={event=>update('alt',event.target.value)}/></Field>
    </fieldset>
   </section>
   <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><h2 className="text-[17px] font-semibold">{admin?'Search and sharing':'3. Search and sharing'}</h2><p className="mb-5 mt-2 text-sm leading-relaxed text-ink-500">How the photo appears on Google and when shared. Left empty, we use the title and caption.</p><fieldset disabled={busy} className="grid gap-5 border-0 p-0">
    <Field label="Meta title" htmlFor={uid+'-meta-title'} counter={data.metaTitle.length+' / 60'} error={field==='metaTitle'?error:undefined}><TextInput id={uid+'-meta-title'} name="metaTitle" placeholder={data.title?data.title+' | Pakistan Strategic Forum':'Title | Pakistan Strategic Forum'} maxLength={60} value={data.metaTitle} onChange={event=>update('metaTitle',event.target.value)}/></Field>
    <Field label="Meta description" htmlFor={uid+'-meta-description'} counter={data.metaDescription.length+' / 160'} error={field==='metaDescription'?error:undefined}><TextArea id={uid+'-meta-description'} name="metaDescription" placeholder={data.caption||'One or two sentences about the photo'} maxLength={160} rows={2} value={data.metaDescription} onChange={event=>update('metaDescription',event.target.value)}/></Field>
   </fieldset><div className="mt-5 rounded-2xl p-4 ring-1 ring-line"><h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-500"><Search className="size-4" aria-hidden/>Search preview</h3><p className="mt-3 truncate text-xs text-ink-500">forumstrategic.com › gallery › {initial?.photo.slug||data.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'your-photo'}</p><p className="mt-2 break-words text-lg font-medium text-brand-800">{data.metaTitle||data.title||'Your photograph title'}</p><p className="mt-2 line-clamp-4 text-sm leading-relaxed text-ink-600">{data.metaDescription||data.caption||'Your caption will appear here.'}</p></div></section>
   {!admin&&!desk&&<section className="rounded-3xl bg-white p-5 shadow-soft sm:p-7"><h2 className="mb-4 text-[17px] font-semibold">4. Declarations</h2><fieldset disabled={busy} className="space-y-4 border-0 p-0"><legend className="sr-only">Photographer declarations</legend>{declarations.map(([name,label])=><label key={name} className="flex min-h-11 items-start gap-3 text-sm leading-relaxed text-ink-700"><input className="mt-1 size-5 shrink-0 accent-brand-800" type="checkbox" name={name} required={name!=='ownWork'} aria-invalid={field===name||undefined} aria-describedby={field===name?uid+'-error':undefined}/><span>{label}</span></label>)}<LegalAcknowledgement mode="agreement" declaration="photographer" invalid={field==='agreements'} describedBy={field==='agreements'?uid+'-error':undefined} onAccepted={setLegal} disabled={busy}/></fieldset></section>}
   {admin&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-5 shadow-soft"><p className="text-sm text-ink-500">Save corrections before recording a decision.</p><button type="submit" formNoValidate={initial?.photo.status==='draft'} disabled={busy||!dirty} className={btn('primary','lg','rounded-full')}><Save className="size-4" aria-hidden/>{busy?'Saving…':'Save changes'}</button></div>}
  </div>
  {desk&&<aside className="min-w-0 space-y-5 xl:sticky xl:top-24"><section className="hidden rounded-3xl bg-white p-5 shadow-soft xl:block"><h2 className="text-base font-semibold">Upload checks</h2><UploadChecks checks={checks} selected={!!source}/></section>
   <section className="rounded-3xl bg-brand-900 p-5 text-white"><label htmlFor={uid+'-credit'} className="text-sm font-semibold">Photo credit</label><input id={uid+'-credit'} name="deskCredit" value={deskCredit} onChange={event=>setDeskCredit(event.target.value)} maxLength={120} className="mt-2 min-h-11 w-full rounded-xl bg-white px-3 text-sm text-ink-900" aria-describedby={uid+'-credit-hint'}/><p id={uid+'-credit-hint'} className="mt-2 text-xs leading-relaxed text-white/75">Shown on the photo and in the gallery. Defaults to PSF. It is not linked to any photographer profile.</p><p className="mt-4 text-sm leading-relaxed text-white/80">This publishes straight away from the PSF desk with no second review.</p><div className="mt-4"><button type="submit" disabled={busy||!validFile} className={btn('light','lg','w-full rounded-full')}><Send className="size-4" aria-hidden/>{busy?'Publishing…':'Publish now'}</button></div></section></aside>}
  {!admin&&!desk&&<aside className="min-w-0 space-y-5 xl:sticky xl:top-24"><section className="hidden rounded-3xl bg-white p-5 shadow-soft xl:block"><h2 className="text-base font-semibold">Upload checks</h2><UploadChecks checks={checks} selected={!!source}/></section>
   <section className="rounded-3xl bg-brand-900 p-5 text-white"><p className="text-sm leading-relaxed text-white/80">Editors review every photo before it is published. You will see the decision in My Contributions.</p><div className="mt-5 grid gap-3"><button type="submit" value="submit" disabled={busy||!legal||!validFile} className={btn('light','lg','w-full rounded-full')}><Send className="size-4" aria-hidden/>{busy&&saveIntent.current==='submit'?'Submitting…':initial?.photo.status==='changes_requested'?'Resubmit for review':'Submit for review'}</button><button type="submit" value="draft" formNoValidate disabled={busy} className={btn('outline-light','lg','w-full rounded-full')}><Save className="size-4" aria-hidden/>{busy&&saveIntent.current==='draft'?'Saving draft…':'Save draft'}</button></div>{!validFile&&<p className="mt-3 text-center text-xs leading-relaxed text-white/70">{source?'Fix the upload checks first':'Add a photo first'}</p>}<Link href="/portal/contributions" className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-white/90 hover:bg-white/10">Cancel</Link></section>
  </aside>}
 </form></>;
}

function UploadChecks({checks,selected}:{checks:{label:string;detail:string;ok:boolean}[];selected:boolean}){return !selected?<p className="mt-3 text-sm leading-relaxed text-ink-500">Choose a photo to check it against the upload rules.</p>:<ul className="mt-4 space-y-3" role="list">{checks.map(check=>{const Icon=check.ok?CheckCircle2:CircleAlert;return <li key={check.label} className="flex gap-3 text-sm"><Icon className={'size-5 shrink-0 '+(check.ok?'text-brand-600':'text-danger-700')} aria-hidden/><span><strong className="block font-semibold">{check.label}</strong><span className={check.ok?'text-ink-500':'text-danger-700'}>{check.detail}</span></span></li>;})}</ul>;}
