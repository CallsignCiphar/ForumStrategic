"use client";
import {CMS_SECTION_PREVIEW_PATHS,ABOUT_SECTIONS,aboutBlockLabel,BLOCK_TYPES,blockFields,emptyBlock,type BlockKind,pageImageKey} from '@psf/site-content';
import {CMSSettingsFields,CMSSettingsTabs,isCMSSettingsPage} from './CMSSettingsFields';
import {IMAGE_RULES,imageMatchesRule,pageImageKind} from '../../../../shared/image-rules';
import {ImageUpload} from '@psf/editor/image-upload';
import {Bold,Info,Link2,List,Table2} from 'lucide-react';
import {Group,Tool} from '@psf/editor';
import {useEffect,useId,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import type {ContentField,FieldValue,ImageValue,PageDocument,PageSnapshot,PageTemplate} from '@psf/site-content';
import {accountApi,AccountError} from '@/lib/auth-client';
import {workspaceDate} from '@/lib/workspace';
import {SettingsLeaveGuard} from './SettingsLeaveGuard';
import {useMediaDiscard} from './MediaDiscardPrompt';
import {WorkspaceDialog} from './WorkspaceDialog';
import { ArrowDown, ArrowUp, CircleHelp, Eye, GripVertical, ImagePlus, LayoutTemplate, Megaphone, Milestone, Plus, Rows3, Save, Trash2, Type, Upload, Users2, X } from 'lucide-react';
import {CMSPageNavigation} from './CMSPageNavigation';
import { Card, PageHead, Status, Tag } from './WorkspaceKit';
import { Field, TextArea, TextInput } from '@/components/form';
import { btn } from '@/components/ui';
import './page-cms.css';
export type PageCMSData={key:string;publishable?:boolean;isActive?:boolean;deletedAt?:string|null;template:PageTemplate;version:number;content:PageDocument;published:PageDocument;hasDraft:boolean;publishedAt:string|null;revisionCursor:number|null;canUpload:boolean;media:PageSnapshot['media'];revisions:{id:string;version:number;createdAt:string;createdBy:string|null;reason:string;changedFields:string[]}[]};
type Command={action:'publish'|'unpublish'|'discard'|'restore'|'reload';revisionId?:string;trigger:HTMLElement|null};
export function PageCMS({initial,canPublish,permissions}:{initial:PageCMSData;canPublish:boolean;permissions:string[]}){
 const router=useRouter(),[data,setData]=useState(initial),[content,setContent]=useState(initial.content),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[stale,setStale]=useState(false),[command,setCommand]=useState<Command|null>(null),[preview,setPreview]=useState(''),[previewPath,setPreviewPath]=useState(initial.template.path),[previewWidth,setPreviewWidth]=useState(1280),[windowWidth,setWindowWidth]=useState(480),[historyBusy,setHistoryBusy]=useState(false),[historyNotice,setHistoryNotice]=useState(''),[verificationState,setVerificationState]=useState('unavailable');
 const feedback=useRef<HTMLParagraphElement>(null),frameHost=useRef<HTMLDivElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),focusPreview=useRef(false),previewPageId=useId(),draftFormId=useId();
 const changed=JSON.stringify(content)!==JSON.stringify(data.content),dirty=changed||!!reason;
 useEffect(()=>{const el=frameHost.current;if(!el)return;const update=()=>setWindowWidth(el.clientWidth);update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect();},[]);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 useEffect(()=>{if(error||notice){if(!error&&focusPreview.current){focusPreview.current=false;const panel=frameHost.current?.closest<HTMLElement>('.cms-preview-panel');panel?.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});panel?.scrollIntoView({block:'start'});}else{feedback.current?.focus({preventScroll:true});feedback.current?.scrollIntoView({block:'center'});}}},[error,notice]);
 function accepted(next:PageCMSData){setData(next);setContent(next.content);setReason('');setStale(false);setPreview('');if(timer.current)clearTimeout(timer.current);router.refresh();}
 function failed(e:unknown){setError((e as Error).message);if(e instanceof AccountError&&e.code==='conflict')setStale(true);}
 async function save(e:React.FormEvent){e.preventDefault();if(busy||stale||!changed)return;setBusy(true);setError('');setNotice('');try{accepted(await accountApi<PageCMSData>('/admin/cms/pages/'+data.key,'PUT',{version:data.version,content,reason}));setNotice('Draft saved. The published page has not changed.');}catch(e){failed(e);}finally{setBusy(false);}}
 async function openPreview(){if(busy||stale||changed||!data.hasDraft)return;setBusy(true);setError('');setNotice('');try{const result=await accountApi<{url:string;expiresIn:number}>('/admin/cms/pages/'+data.key+'/preview','POST',{version:data.version,path:previewPath});focusPreview.current=true;setPreview(result.url);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{setPreview('');setNotice('The preview expired. Open a new preview to continue.');},result.expiresIn*1000);setNotice('Preview ready. It shows the saved draft and is available only in your staff session.');}catch(e){failed(e);}finally{setBusy(false);}}
 async function run(reason:string,policyReviewed:boolean){if(!command||busy)return;setBusy(true);setError('');setNotice('');try{if(command.action==='reload'){accepted(await accountApi<PageCMSData>('/admin/cms/pages/'+data.key));setNotice('Current page reloaded. Unsaved local changes were discarded.');}else if(command.action==='unpublish'){accepted(await accountApi<PageCMSData>('/admin/cms/pages/'+data.key+'/lifecycle','POST',{version:data.version,reason,action:'deactivate'}));setNotice('Page unpublished. Its published revisions are available in the editor.');}else{accepted(await accountApi<PageCMSData>('/admin/cms/pages/'+data.key+'/'+command.action,'POST',{version:data.version,reason,policyReviewed,revisionId:command.revisionId}));setNotice(command.action==='publish'?'Page published.':command.action==='discard'?'Saved draft discarded. The published page is unchanged.':'Revision restored as a draft. Review it before publishing.');}setCommand(null);}catch(e){failed(e);throw e;}finally{setBusy(false);}}
 async function moreHistory(){if(historyBusy||!data.revisionCursor)return;setHistoryBusy(true);setHistoryNotice('');setError('');try{const next=await accountApi<{items:PageCMSData['revisions'];nextCursor:number|null}>('/admin/cms/pages/'+data.key+'/revisions?before='+data.revisionCursor);setData(current=>({...current,revisions:[...current.revisions,...next.items.filter(r=>!current.revisions.some(old=>old.id===r.id))],revisionCursor:next.nextCursor}));setHistoryNotice(next.items.length+' older revisions loaded.');requestAnimationFrame(()=>{document.querySelector<HTMLElement>('[data-revision-id="'+next.items[0]?.id+'"] h3')?.focus({preventScroll:true});});}catch(e){failed(e);}finally{setHistoryBusy(false);}}
 const ask=(action:Command['action'],e:React.MouseEvent<HTMLElement>,revisionId?:string)=>setCommand({action,revisionId,trigger:e.currentTarget});
 const scale=Math.min(1,windowWidth/previewWidth),settings=isCMSSettingsPage(data.key);
 const status=data.deletedAt?'Deleted':data.isActive===false?'Inactive':data.hasDraft||data.template.custom&&!data.publishedAt?'Draft':'Published';
 const locked=busy||stale||!!data.deletedAt;
 // Home revisions retain the retired sections so an editor can still restore older documents.
 const sections=data.template.sections.filter(section=>{
  if(data.key==='about')return ['about-layout','homePreview','page-navigation'].includes(section.key);
  return data.key!=='home'||section.key!=='process';
 });
 const blockEditor=Boolean(data.template.custom||data.key==='about');
 const pageTitle=data.key==='about'?'About Pakistan Strategic Forum':data.template.custom&&typeof content.fields.title==='string'?content.fields.title:data.template.name;
 const changeField=(key:string,value:FieldValue)=>setContent(current=>({...current,fields:{...current.fields,[key]:value}}));
 const actions=<div className={settings?'cms-editor-actions cms-header-actions':'cms-page-editor-actions'} role="group" aria-label="Page actions">
   <button type="button" className={btn(settings?'secondary':'ghost','md',settings?'rounded-full':'rounded-full text-danger-700')} disabled={locked||!data.hasDraft} onClick={event=>ask('discard',event)}><Trash2 className="size-4" aria-hidden/>Discard draft</button>
   <button type="button" className={btn('secondary','md','rounded-full')} disabled={locked||changed||!data.hasDraft} onClick={openPreview}><Eye className="size-4" aria-hidden/>Preview draft</button>
   <button type="submit" form={draftFormId} data-primary-save className={btn('secondary','md','rounded-full')} disabled={locked||!changed}><Save className="size-4" aria-hidden/>{busy?'Working…':'Save draft'}</button>
   {data.template.custom&&data.publishedAt&&data.isActive!==false&&permissions.includes('cms.deactivate')&&<button type="button" className={btn('secondary','md','rounded-full')} disabled={locked||dirty} onClick={event=>ask('unpublish',event)}>Unpublish</button>}
   {canPublish&&<button type="button" data-publish className={btn('primary','md','rounded-full')} disabled={locked||dirty||!data.hasDraft||data.publishable===false} onClick={event=>ask('publish',event)}><Upload className="size-4" aria-hidden/>Publish</button>}
  </div>;
 const showSeo=!['navigation','footer','branding','section-images','collaborators','not-found','gone','server-error','verification','maintenance'].includes(data.key);
 const seoFields=<><CMSField canUpload={data.canUpload} field={{key:'seo-title',label:blockEditor?'Meta title':'SEO title',kind:'text',min:1,max:160}} value={content.seo.title} onChange={v=>setContent(c=>({...c,seo:{...c.seo,title:v as string}}))}/><CMSField canUpload={data.canUpload} field={{key:'seo-description',label:'Meta description',kind:'text',min:10,max:500}} value={content.seo.description} onChange={v=>setContent(c=>({...c,seo:{...c.seo,description:v as string}}))}/><CMSField canUpload={data.canUpload} field={{key:'shareImage',label:'Share image',kind:'image',minWidth:1200,minHeight:630,ratio:1200/630,hint:'Recommended 1200 × 630 (1.91:1); minimum 1200 × 630. Choose a public JPEG or PNG image, up to 1 MB, from the library. Leave empty to use the site default.'}} value={content.seo.shareImage} media={data.media} onChange={v=>setContent(c=>({...c,seo:{...c.seo,shareImage:v as ImageValue|null}}))}/></>;
 const history=<section className="workspace-panel cms-history"><h2>{blockEditor?'Versions':'Published revisions'}</h2><p>Restoring a revision creates a draft. It never replaces the published page automatically.</p>{data.revisions.length?data.revisions.map(revision=><article key={revision.id} data-revision-id={revision.id}><h3 tabIndex={-1}>Revision {revision.version} · {workspaceDate(revision.createdAt)}</h3><small>{revision.createdBy||'Former staff member'}</small><p>{revision.reason}</p><p>Changed: {revision.changedFields.map(key=>key==='SEO'?'Search and sharing':data.template.sections.flatMap(s=>s.fields).find(f=>f.key===key)?.label||key).join(', ')}</p><div><button type="button" className="btn btn-outline" disabled={busy||stale||!!data.deletedAt} onClick={e=>ask('restore',e,revision.id)}>Restore as draft</button></div></article>):<p>No CMS revisions have been published.</p>}{historyNotice&&<p role="status">{historyNotice}</p>}{data.revisionCursor&&<button type="button" className="btn btn-outline" disabled={historyBusy} onClick={moreHistory}>{historyBusy?'Loading revisions…':'Load older revisions'}</button>}</section>;
 return <><SettingsLeaveGuard dirty={dirty}/>
 <div className={settings?undefined:"cms-page-editor-head"}><PageHead crumbs={[{label:'Pages',href:'/admin/cms/pages'},{label:settings?'CMS settings':pageTitle}]}
  title={settings?'CMS settings':pageTitle}
  badge={<>{!settings&&<Status s={status}/>}{changed&&<Tag tone="violet">Unsaved changes</Tag>}</>}
  desc={settings?'Published changes apply site-wide':data.template.custom?'Custom page · '+data.template.path:data.hasDraft?'Draft changes pending':status==='Published'&&data.publishedAt?'Published '+workspaceDate(data.publishedAt):'Approved page layout'}
  actions={settings?undefined:actions}/></div>

 {settings&&<CMSSettingsTabs current={data.key} permissions={permissions}/>}
 {(error||notice)&&<p ref={feedback} tabIndex={-1} role={error?'alert':'status'} className={'cms-feedback '+(error?'auth-error':'auth-notice')}>{error||notice}</p>}
 {data.deletedAt&&<p className="cms-feedback">This page is in Deleted. <Link href="/admin/cms/pages?status=deleted">Restore it from the page list</Link> before making changes.</p>}{data.hasDraft&&data.publishable===false&&!changed&&<p className="cms-feedback">Add valid content and save the draft before publishing.</p>}{data.key==='maintenance'&&<p className="cms-feedback">The maintenance message and mode are managed in <Link href="/admin/settings">Settings → Maintenance</Link>.</p>}{stale&&<p><button className="btn btn-outline" onClick={e=>ask('reload',e)} disabled={busy}>Reload current page</button></p>}
 <div className={"cms-editor-grid"+(data.template.custom||data.key==='about'?" cms-custom-editor-grid":"")+(settings?" cms-settings-editor-grid":"")}><form id={draftFormId} className={blockEditor?'cms-block-document':'auth-form cms-fields'} onSubmit={save}>
 <div className={blockEditor?'auth-form cms-fields':'contents'}>
 {settings?<fieldset className="cms-settings-fields-group" disabled={locked}><legend className="sr-only">{data.template.name}</legend><CMSSettingsFields template={data.template} fields={content.fields} media={data.media} onChange={(key,value)=>setContent(current=>({...current,fields:{...current.fields,[key]:value}}))} renderField={(field,value,onChange)=><CMSField field={field} value={value} onChange={onChange} canUpload={data.canUpload} media={data.media} onAsset={asset=>setData(current=>({...current,media:{...current.media,[asset.id]:{url:asset.url,width:asset.width,height:asset.height}}}))}/>} /></fieldset>
 :sections.filter(section=>!blockEditor||!['details','page-navigation'].includes(section.key)).map(section=>{
  const blocks=section.fields.some(field=>field.aboutSections||field.kind==='blocks');
  return <fieldset disabled={locked} className={blocks?'cms-block-section':'cms-section'} key={section.key}>
   <legend className={blocks?'sr-only':undefined}>{section.label}{section.optional?' (optional)':''}</legend>
   {section.fields.map(field=>{
    if(data.key==='home'&&(field.key==='mostReadTitle'||field.key==='showMostRead'))return null;
    const update=(value:FieldValue)=>setContent(current=>({...current,fields:{...current.fields,[field.key]:value}}));
    return field.aboutSections?<CMSBlocks key={field.key} value={content.fields[field.key] as Record<string,FieldValue>[]} onChange={update} media={data.media} canUpload={data.canUpload}
     about={{template:data.template,fields:content.fields,onChange:(key,value)=>setContent(current=>({...current,fields:{...current.fields,[key]:value}}))}}/>
     :<CMSField canUpload={data.canUpload} key={field.key} field={field} value={content.fields[field.key]} media={data.media} onChange={update}/>;
   })}
  </fieldset>;
 })}
 {!blockEditor&&showSeo&&<fieldset className="cms-section" disabled={locked}><legend>Search and sharing</legend>{seoFields}</fieldset>}
 <label className="cms-field">Reason for this draft<textarea value={reason} onChange={e=>setReason(e.target.value)} required minLength={5} maxLength={1000} disabled={busy||stale||!!data.deletedAt}/><small>5–1000 characters. The reason is retained in the staff activity log.</small></label>
 </div>
 {blockEditor&&<aside className="min-w-0 grid md:grid-cols-2 2xl:grid-cols-1 gap-5 items-start">
   <Card title="Page"><fieldset disabled={locked} className="space-y-4">
     <legend className="sr-only">Page details</legend>
     <CMSPageNavigation header={content.fields.showInHeader===true} footer={content.fields.showInFooter===true} onChange={changeField}/>
     <Field label="Title" required={data.template.custom} htmlFor={draftFormId+'-title'}>
       <TextInput id={draftFormId+'-title'} value={pageTitle} readOnly={!data.template.custom} required={data.template.custom}
         maxLength={160} onChange={e=>changeField('title',e.target.value)}/>
     </Field>
     <Field label="URL" htmlFor={draftFormId+'-url'}>
       <TextInput id={draftFormId+'-url'} value={data.template.path} readOnly/>
     </Field>
     <div className="grid grid-cols-2 gap-3">
       <Field label="Template" htmlFor={draftFormId+'-template'}>
         <TextInput id={draftFormId+'-template'} value={data.key==='about'?'About':data.template.policy?'Policy page':'Section page'} readOnly/>
       </Field>
       <Field label="Status" htmlFor={draftFormId+'-status'}>
         <TextInput id={draftFormId+'-status'} value={status} readOnly/>
       </Field>
     </div>
     {data.template.custom&&<Field label="Introduction" htmlFor={draftFormId+'-intro'}>
       <TextArea id={draftFormId+'-intro'} maxLength={1000} rows={3}
         value={String(content.fields.summary||'')} onChange={e=>changeField('summary',e.target.value)}/>
     </Field>}
   </fieldset></Card>
   <Card title="SEO"><fieldset disabled={locked} className="auth-form cms-fields"><legend className="sr-only">Search and sharing</legend>{seoFields}</fieldset></Card>
   {history}
 </aside>}
</form>
 <aside className="cms-editor-side"><section className="workspace-panel cms-preview-panel"><h2 tabIndex={-1}>Page preview</h2><p>Save your changes, then open the preview. Preview links expire after ten minutes.</p>{data.key==='section-images'&&<div className="cms-field"><label htmlFor={previewPageId}>Preview page</label><select id={previewPageId} aria-describedby={previewPageId+'-help'} value={previewPath} onChange={event=>{setPreviewPath(event.target.value);setPreview('');}}>{CMS_SECTION_PREVIEW_PATHS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select><small id={previewPageId+'-help'}>Choose a page, then open the saved draft preview. Research follows the existing module setting.</small></div>}<div className="cms-preview-controls" role="group" aria-label="Preview size">{[[1280,'Desktop'],[768,'Tablet'],[375,'Mobile']].map(([size,label])=><button key={size} className="btn btn-outline" aria-pressed={previewWidth===size} onClick={()=>setPreviewWidth(Number(size))}>{label}</button>)}</div>{data.key==='verification'&&<label className="cms-field">Verification preview state<select value={verificationState} onChange={e=>setVerificationState(e.target.value)}>{['active','inactive','unknown','limited','unavailable'].map(state=><option key={state} value={state}>{state[0].toUpperCase()+state.slice(1)}</option>)}</select></label>}<div ref={frameHost} className="cms-preview-window">{preview?<div style={{height:Math.round(900*scale),position:'relative',overflow:'hidden'}}><iframe key={preview} title={data.template.name+' saved draft preview'} src={preview+(data.key==='verification'?'&previewState='+verificationState:'')} referrerPolicy="no-referrer" style={{width:previewWidth,maxWidth:'none',height:900,transform:'scale('+scale+')',transformOrigin:'top left'}}/></div>:<p className="cms-preview-empty">No active draft preview.</p>}</div>{preview&&<p><a className="btn btn-outline" href={preview+(data.key==='verification'?'&previewState='+verificationState:'')} target="_blank" rel="noopener noreferrer">Open full preview</a></p>}</section>
 {!blockEditor&&history}</aside></div>
 {settings&&actions}
 {command&&<CommandDialog command={command} policy={!!data.template.policy} dirty={dirty} hasDraft={data.hasDraft} busy={busy} onClose={()=>{if(!busy)setCommand(null);}} onRun={run}/>}</>;
}
function CommandDialog({command,policy,dirty,hasDraft,busy,onClose,onRun}:{command:Command;policy:boolean;dirty:boolean;hasDraft:boolean;busy:boolean;onClose:()=>void;onRun:(reason:string,reviewed:boolean)=>Promise<void>}){
 const [reason,setReason]=useState(''),[reviewed,setReviewed]=useState(false),[error,setError]=useState('');const completed=useRef(false);const feedback=useRef<HTMLParagraphElement>(null);useEffect(()=>{if(error)feedback.current?.focus();},[error]);const title=command.action==='publish'?'Publish this page?':command.action==='unpublish'?'Unpublish this page?':command.action==='discard'?'Discard the saved draft?':command.action==='restore'?'Restore this revision as a draft?':'Reload the current page?';
 return <WorkspaceDialog title={title} trigger={command.trigger} restoreFocus={()=>!completed.current} onClose={onClose}><form className="workspace-modal-form auth-form" onSubmit={async e=>{e.preventDefault();try{await onRun(reason,reviewed);completed.current=true;}catch(e){setError((e as Error).message);}}}><div className="workspace-modal-body cms-fields"><p>{command.action==='publish'?'This makes the saved draft visible to every reader.':command.action==='unpublish'?'This hides the page from readers. Any saved draft and published revisions stay in the editor.':command.action==='restore'?'The selected published revision will become the working draft. The live page stays unchanged.':command.action==='discard'?'The saved draft will be removed. The live page and published revision history stay unchanged.':'The latest saved version will replace the content in this editor.'}</p>{dirty&&<p>Unsaved changes in this editor will also be discarded.</p>}{command.action==='restore'&&hasDraft&&<p>This will replace the current saved draft.</p>}{command.action!=='reload'&&<label>Reason<textarea required minLength={5} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/></label>}{command.action==='publish'&&policy&&<label className="auth-check"><input type="checkbox" required checked={reviewed} onChange={e=>setReviewed(e.target.checked)} disabled={busy}/><span>I have checked that every policy claim matches the platform and has received the required review. Publishing the Cookie Policy asks readers to choose again.</span></label>}{error&&<p className="auth-error" role="alert" tabIndex={-1} ref={feedback}>{error}</p>}</div><div className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={onClose}>Keep editing</button><button className="btn btn-primary" disabled={busy}>{busy?'Working…':command.action==='publish'?'Publish page':command.action==='unpublish'?'Unpublish page':command.action==='discard'?'Discard draft':command.action==='restore'?'Restore as draft':'Discard changes and reload'}</button></div></form></WorkspaceDialog>;
}
function empty(f:ContentField):FieldValue{return f.kind==='number'?(f.min??0):f.kind==='toggle'?false:f.kind==='list'?[]:f.kind==='image'?null:f.kind==='link'?{label:'',href:''}:'';}
type TextFormat='bold'|'link'|'list'|'note'|'table';
export function CMSField({field:f,value,onChange,media={},canUpload=false,onAsset}:{canUpload?:boolean;field:ContentField;value:FieldValue;onChange:(value:FieldValue)=>void;media?:PageSnapshot['media'];onAsset?:(asset:PageImage)=>void}){
 const id=useId(),area=useRef<HTMLTextAreaElement>(null),box=useRef<HTMLDivElement>(null),[picker,setPicker]=useState(false),[selected,setSelected]=useState<PageImage|null>(null);
 function edit(next:string,from:number,to:number){const el=area.current;if(!el)return;onChange(next);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(from,to);});}
 /** Page copy is stored as plain markup, so every control writes only what the public page understands. */
 function format(kind:TextFormat){const el=area.current;if(!el)return;const v=String(value||''),start=el.selectionStart,end=el.selectionEnd,selected=v.slice(start,end);
  if(kind==='bold'){const wrapped=v.slice(start-2,start)==='**'&&v.slice(end,end+2)==='**';if(wrapped)return edit(v.slice(0,start-2)+selected+v.slice(end+2),start-2,end-2);const text=selected||'text';return edit(v.slice(0,start)+'**'+text+'**'+v.slice(end),start+2,start+2+text.length);}
  if(kind==='link'){const text=selected||'link text',url='https://example.com',at=start+text.length+3;return edit(v.slice(0,start)+'['+text+']('+url+')'+v.slice(end),at,at+url.length);}
  const before=v.lastIndexOf('\n\n',Math.max(0,start-1)),from=before<0?0:before+2,after=v.indexOf('\n\n',Math.max(from,end)),to=after<0?v.length:after,block=v.slice(from,to);
  if(kind==='table'){const table=(to?'\n\n':'')+'| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |';return edit(v.slice(0,to)+table+v.slice(to),to+table.indexOf('Column 1'),to+table.indexOf('Column 1')+8);}
  const lines=block.split('\n'),plain=lines.map(line=>line.replace(/^(- |> )/,''));
  const next=kind==='list'?(block&&lines.every(line=>line.startsWith('- '))?plain.join('\n'):(block?plain:['List item']).map(line=>'- '+line).join('\n')):block.startsWith('> ')?block.slice(2):'> '+(plain.join(' ')||'Note');
  edit(v.slice(0,from)+next+v.slice(to),from,from+next.length);}
 if(f.kind==='blocks')return <CMSBlocks value={(value||[]) as Record<string,FieldValue>[]} onChange={onChange} media={media} canUpload={canUpload}/>;
 if(f.kind==='select')return <label className="cms-field" htmlFor={id}>{f.label}<select id={id} value={String(value??f.options?.[0]?.value??'')} onChange={e=>onChange(e.target.value)}>{f.options?.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>{f.hint&&<small>{f.hint}</small>}</label>;
 if(f.kind==='number')return <div className="cms-field"><label htmlFor={id}>{f.label}</label><input id={id} type="number" inputMode="numeric" step={1} min={f.min} max={f.max} required value={value===null?'':String(value??'')} onChange={e=>onChange(e.target.value===''?null:Number(e.target.value))} aria-describedby={id+'hint'}/><small id={id+'hint'}>{f.hint}</small></div>;
 if(f.kind==='toggle')return <label className="cms-field auth-check"><span><input type="checkbox" checked={!!value} onChange={e=>onChange(e.target.checked)}/> {f.label}</span>{f.hint&&<small>{f.hint}</small>}</label>;
 if(f.kind==='list'){const rows=(value||[]) as Record<string,FieldValue>[];return <div className="cms-field" ref={box}><strong id={id}>{f.label}</strong>{f.hint&&<small>{f.hint}</small>}<div className="cms-repeat" aria-labelledby={id}>{rows.map((row,i)=><details className="cms-repeat-item" key={i} open={rows.length===1||undefined}><summary>{String(row.title||row.question||row.name||row.text||row.label||row.year||row.date||'Item '+(i+1)).slice(0,100)}</summary><div className="cms-repeat-body">{(f.fields||[]).map(sub=><CMSField canUpload={canUpload} key={sub.key} field={sub} value={row[sub.key]} onChange={v=>onChange(rows.map((r,n)=>n===i?{...r,[sub.key]:v}:r))} media={media}/>)}<div className="cms-repeat-actions"><button type="button" className="btn btn-outline" disabled={!i} onClick={()=>{const next=[...rows];[next[i-1],next[i]]=[next[i],next[i-1]];onChange(next);}}>Move up</button><button type="button" className="btn btn-outline" disabled={i===rows.length-1} onClick={()=>{const next=[...rows];[next[i+1],next[i]]=[next[i],next[i+1]];onChange(next);}}>Move down</button><button type="button" className="btn btn-outline" disabled={rows.length<=(f.min||0)} onClick={()=>{onChange(rows.filter((_,n)=>n!==i));requestAnimationFrame(()=>box.current?.querySelector<HTMLButtonElement>('[data-add-item]')?.focus());}}>Remove item</button></div></div></details>)}</div><button type="button" className="btn btn-outline" data-add-item disabled={rows.length>=(f.max||30)} onClick={()=>{onChange([...rows,Object.fromEntries((f.fields||[]).map(s=>[s.key,empty(s)]))]);requestAnimationFrame(()=>{const last=box.current?.querySelector<HTMLDetailsElement>('.cms-repeat-item:last-child');if(last){last.open=true;last.querySelector<HTMLElement>('input,textarea')?.focus();}});}}>{f.label==='Cards'?'Add card':'Add '+f.label.toLowerCase()+' item'}</button><small>{rows.length} of {f.max||30} items</small></div>;}
 if(f.kind==='image'){const v=value as ImageValue|null,asset=v&&(selected?.id===v.mediaId?selected:media[pageImageKey(v)]);return <div className="cms-field cms-image-choice"><strong>{f.label}</strong><small>{f.hint}</small>{v&&<>{asset&&<img src={asset.url} alt={v.alt}/>}<label htmlFor={id}>Image description<input id={id} required minLength={3} maxLength={300} value={v.alt} onChange={e=>onChange({...v,alt:e.target.value})}/></label></>}<div className="btn-row"><button type="button" className="btn btn-outline" onClick={()=>setPicker(true)}>{v?'Replace image':'Choose image'}</button>{v&&<button type="button" className="btn btn-outline" onClick={()=>{onChange(null);setSelected(null);}}>Remove image</button>}</div>{picker&&<PageImagePicker field={f} canUpload={canUpload} onClose={()=>setPicker(false)} onChoose={m=>{onChange({mediaId:m.id,alt:m.alt||''});setSelected(m);onAsset?.(m);setPicker(false);}}/>}</div>;}
 if(f.kind==='link'){const v=value as {label:string;href:string};return <div className="cms-field"><strong>{f.label}</strong><label htmlFor={id}>Label<input id={id} value={v.label} maxLength={100} required onChange={e=>onChange({...v,label:e.target.value})}/></label><label htmlFor={id+'url'}>Destination<input id={id+'url'} value={v.href} maxLength={500} required onChange={e=>onChange({...v,href:e.target.value})}/></label></div>;}
 return <div className="cms-field"><label htmlFor={id}>{f.label}</label>{f.kind==='richtext'&&<div className="rt-toolbar cms-toolbar" role="group" aria-label={f.label+' formatting'}><Group label="Text"><Tool icon={Bold} label="Bold" run={()=>format('bold')}/><Tool icon={Link2} label="Link" run={()=>format('link')}/></Group><Group label="Blocks"><Tool icon={List} label="Bulleted list" run={()=>format('list')}/><Tool icon={Info} label="Note" run={()=>format('note')}/><Tool icon={Table2} label="Table" run={()=>format('table')}/></Group></div>}{(f.kind==='richtext'||(f.key!=='href'&&!f.key.endsWith('Href')&&f.key!=='question'&&(f.max||0)>=240))?<textarea id={id} ref={area} value={String(value||'')} required={!!f.min} minLength={f.min} maxLength={f.max} onChange={e=>onChange(e.target.value)} onKeyDown={f.kind==='richtext'?e=>{const key=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&!e.altKey&&(key==='b'||key==='k')){e.preventDefault();format(key==='b'?'bold':'link');}}:undefined} aria-describedby={f.hint?id+'hint':undefined}/>:<input id={id} value={String(value||'')} required={!!f.min} minLength={f.min} maxLength={f.max} onChange={e=>onChange(e.target.value)} aria-describedby={f.hint?id+'hint':undefined}/>}<small id={id+'hint'}>{f.hint||`Maximum ${f.max||300} characters.`}</small></div>;
}
type PageImage={id:string;url:string;alt:string;mime:string;bytes:number;width:number|null;height:number|null};
function PageImagePicker({field,canUpload,onClose,onChoose}:{field:ContentField;canUpload:boolean;onClose:()=>void;onChoose:(m:PageImage)=>void}){
 const actionTarget=useId();const [pending,setPending]=useState(false),[uploadOpen,setUploadOpen]=useState(false);const [items,setItems]=useState<PageImage[]>([]),[q,setQ]=useState(''),[page,setPage]=useState(1),[pages,setPages]=useState(1),[busy,setBusy]=useState(true),[uploading,setUploading]=useState(false),[error,setError]=useState('');
 const leave=useMediaDiscard(pending,uploading);const request=useRef<AbortController|null>(null),feedback=useRef<HTMLParagraphElement>(null);
 const kind=pageImageKind(field),matches=(m:PageImage)=>imageMatchesRule({...m,width:m.width||0,height:m.height||0},IMAGE_RULES[kind])&&(!field.exactWidth||m.width===field.exactWidth)&&(!field.exactHeight||m.height===field.exactHeight);
 async function load(at=1){request.current?.abort();const c=new AbortController();request.current=c;setBusy(true);setError('');try{const result=await accountApi<{items:PageImage[];page:number;pageCount:number}>('/admin/cms/pages/media?'+new URLSearchParams({q,page:String(at)}),'GET',undefined,c.signal);if(!c.signal.aborted){setItems(result.items);setPage(result.page);setPages(result.pageCount);}}catch(e){if(!c.signal.aborted)setError((e as Error).message);}finally{if(!c.signal.aborted)setBusy(false);}}
 useEffect(()=>{void load();return()=>request.current?.abort();},[]);useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 return <><WorkspaceDialog title="Choose a public image" onClose={()=>leave.attempt(onClose)}><div className="workspace-modal-body cms-fields"><p>{field.hint||'Choose an approved public image.'}</p><div className="auth-form"><label>Search image descriptions<input value={q} maxLength={100} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void load();}}}/></label><button type="button" className="btn btn-outline" disabled={busy||uploading} onClick={()=>load()}>Search</button></div>
 {canUpload&&<details className="cms-upload" onToggle={e=>setUploadOpen(e.currentTarget.open)}><summary>Upload a new public image</summary><ImageUpload actionsTarget={actionTarget} active={uploadOpen} onPending={setPending} kind={kind} showRecommendation={!field.hint} endpoint="/api/v1/admin/cms/pages/assets" onBusy={setUploading} onUploaded={m=>{if(matches(m))onChoose(m);else setError('The uploaded image does not meet this field’s requirements.');}} publicUpload/></details>}

 {error&&<p role="alert" tabIndex={-1} ref={feedback} className="auth-error">{error}</p>}{busy?<p role="status">Loading images…</p>:<><div className="cms-library-grid">{items.map(m=><button type="button" key={m.id} disabled={uploading||!matches(m)} onClick={()=>leave.attempt(()=>onChoose(m))}><img src={m.url} alt="" loading="lazy"/><span>{m.alt||'Add an image description after choosing'} · {m.width} × {m.height}</span>{!matches(m)&&<span>Does not meet this field’s format or dimensions</span>}</button>)}</div>{!items.length&&<p>No images match this search.</p>}<div className="btn-row"><button type="button" className="btn btn-outline" disabled={uploading||page<=1} onClick={()=>load(page-1)}>Previous</button><span>Page {page} of {pages}</span><button type="button" className="btn btn-outline" disabled={uploading||page>=pages} onClick={()=>load(page+1)}>Next</button></div></>}</div><div className="workspace-modal-actions media-action-footer"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={uploading} onClick={()=>leave.attempt(onClose)}>Close</button><div id={actionTarget} className="media-action-slot"/></div></WorkspaceDialog>{leave.prompt}</>;
}

type AboutBlockContext={template:PageTemplate;fields:PageDocument['fields'];onChange:(key:string,value:FieldValue)=>void};
const blockIcons = {
 Hero:LayoutTemplate, 'Rich text':Type, 'Image and text':ImagePlus, Cards:Rows3, Timeline:Milestone,
 FAQs:CircleHelp, Collaborators:Users2, 'Call to action':Megaphone,
};
const blockDescriptions:Record<typeof BLOCK_TYPES[number]['value'],string>={
 HERO:'Title, standfirst and background image', RICH_TEXT:'Headings, paragraphs, lists and links',
 IMAGE_TEXT:'Image beside a paragraph', CARDS:'Repeatable cards with icon, title and text',
 TIMELINE:'Year, title and text, in order', FAQS:'Questions and answers',
 COLLABORATORS:'Logos and names from CMS > Collaborators', CTA:'Heading, text and a button',
};
function NativeAboutFields({section,about,media,canUpload}:{section:PageTemplate['sections'][number];about:AboutBlockContext;media:PageSnapshot['media'];canUpload:boolean}) {
 const render=(field:ContentField)=><CMSField key={field.key} field={field} value={about.fields[field.key]} canUpload={canUpload} media={media} onChange={value=>about.onChange(field.key,value)}/>;
 if(section.key!=='hero')return section.fields.map(render);
 const main=['title','lede','heroImage'];
 const additional=section.fields.filter(field=>!main.includes(field.key));
 return <>
   {main.map(key=>{
     const field=section.fields.find(item=>item.key===key);
     return field&&render({...field,label:key==='title'?'Heading':key==='lede'?'Standfirst':field.label});
   })}
   {additional.length>0&&<details className="mt-4">
     <summary className="cursor-pointer text-[14px] font-semibold text-brand-800">Additional hero text</summary>
     <div className="mt-4">{additional.map(render)}</div>
   </details>}
 </>;
}
export function CMSBlocks({value:blocks,onChange,media,canUpload,about,blankStarter,onAsset}:{value:Record<string,FieldValue>[];onChange:(value:Record<string,FieldValue>[])=>void;blankStarter?:(block:Record<string,FieldValue>)=>boolean;onAsset?:(asset:PageImage)=>void;media:PageSnapshot['media'];canUpload:boolean;about?:AboutBlockContext}){
 const [selected,setSelected]=useState<string>(String(blocks[0]?.id||'')),[adding,setAdding]=useState(false),[removing,setRemoving]=useState<{id:string;trigger:HTMLButtonElement}|null>(null),host=useRef<HTMLDivElement>(null);
 const fieldsId=useId(),addTrigger=useRef<HTMLButtonElement>(null);
 function focusFields(){requestAnimationFrame(()=>{const panel=host.current?.querySelector<HTMLElement>('[data-block-fields]');panel?.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});if(window.innerWidth<1024)panel?.scrollIntoView({block:'start'});});}
 function selectBlock(id:string){setSelected(id);focusFields();}
 const current=blocks.find(block=>block.id===selected)||blocks[0];
 const label=(block:Record<string,FieldValue>)=>block.kind==='ABOUT_SECTION'?ABOUT_SECTIONS.find(section=>section.value===block.section)?.type:BLOCK_TYPES.find(type=>type.value===block.kind)?.label;
 const nativeSection=current?.kind==='ABOUT_SECTION'&&about?about.template.sections.find(section=>section.key===current.section):null;
 function move(index:number,direction:number){const next=[...blocks],to=index+direction;if(to<0||to>=next.length)return;[next[index],next[to]]=[next[to],next[index]];onChange(next);}
 function add(kind:BlockKind,section?:string){const id=crypto.randomUUID();onChange([...blocks,section?{id,kind:'ABOUT_SECTION',section}:emptyBlock(kind,id)]);setSelected(id);setAdding(false);requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('[data-block-fields] input,[data-block-fields] textarea')?.focus());}
 return <div className="cms-block-builder" ref={host}>
  <div className="cms-block-list"><div className="cms-block-toolbar"><h2>Blocks</h2><button type="button" className="cms-add-block" ref={addTrigger} disabled={blocks.length>=40} aria-expanded={adding} onClick={()=>setAdding(!adding)}><Plus size={16} aria-hidden/>Add block</button></div>
   {adding&&<div role="group" aria-label="Choose a block type" className="mb-3 rounded-2xl ring-1 ring-line p-2">
     <div className="flex items-center justify-between px-2 py-1">
       <p className="text-[13px] font-semibold text-ink-600">Choose a block</p>
       <button type="button" aria-label="Close block choices" className="size-8 grid place-items-center rounded-lg hover:bg-canvas"
         onClick={()=>{setAdding(false);addTrigger.current?.focus();}}><X className="size-4" aria-hidden/></button>
     </div>
     <ul className="grid sm:grid-cols-2 gap-1">{BLOCK_TYPES.map(type=>{
       const Icon=blockIcons[type.label];
       return <li key={type.value}><button type="button" aria-label={type.label}
         disabled={type.value==='HERO'&&blocks.some(block=>block.kind==='HERO'||block.kind==='ABOUT_SECTION'&&block.section==='hero')}
         onClick={()=>add(type.value)} className="w-full flex items-start gap-2.5 rounded-xl p-2.5 text-left hover:bg-brand-50 disabled:opacity-45">
         <Icon className="size-4 mt-0.5 text-brand-700 shrink-0" aria-hidden/>
         <span><span className="block text-[13.5px] font-semibold">{type.label}</span><span className="block text-[12px] text-ink-500">{blockDescriptions[type.value]}</span></span>
       </button></li>;
     })}{about&&ABOUT_SECTIONS.filter(section=>!blocks.some(block=>block.kind==='ABOUT_SECTION'&&block.section===section.value)).map(section=>{
       const Icon=blockIcons[section.type as keyof typeof blockIcons]||Type;
       return <li key={section.value}><button type="button" disabled={section.value==='hero'&&blocks.some(block=>block.kind==='HERO')}
         onClick={()=>add('ABOUT_SECTION',section.value)} className="w-full flex items-start gap-2.5 rounded-xl p-2.5 text-left hover:bg-brand-50 disabled:opacity-45">
         <Icon className="size-4 mt-0.5 text-brand-700 shrink-0" aria-hidden/><span className="text-[13.5px] font-semibold">{section.label}</span>
       </button></li>;
     })}</ul>
   </div>}
   <ol role="list">{blocks.map((block,index)=>{
    const name=label(block)||'Block';
    const Icon=Object.hasOwn(blockIcons,name)?blockIcons[name as keyof typeof blockIcons]:Type;
    return <li key={String(block.id)} className={current?.id===block.id?'is-selected':undefined}>
     <button type="button" className="cms-block-select" aria-pressed={current?.id===block.id} aria-controls={fieldsId} onClick={()=>selectBlock(String(block.id))}>
      <GripVertical className="size-4 shrink-0 opacity-45" aria-hidden/><span className="cms-block-icon"><Icon size={18} aria-hidden/></span><span className="cms-block-title"><strong>{name}</strong><small>{aboutBlockLabel(block)}</small></span>
     </button>
     <div className="cms-block-row-actions">
      <button type="button" aria-label={'Move block '+(index+1)+' up'} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={16} aria-hidden/></button>
      <button type="button" aria-label={'Move block '+(index+1)+' down'} disabled={index===blocks.length-1} onClick={()=>move(index,1)}><ArrowDown size={16} aria-hidden/></button>
      <button type="button" aria-label={'Remove block '+(index+1)} onClick={event=>setRemoving({id:String(block.id),trigger:event.currentTarget})}><Trash2 size={16} aria-hidden/></button>
     </div>
    </li>;
   })}</ol>
   {!blocks.length&&<p>Add a block to begin. You can reorder or remove it before saving.</p>}<p className="small">{blocks.length} of 40 blocks</p>{about&&<p className="small">Native sections retain their saved content and live data when removed. Add the section again to reuse it. Public Research links follow the module setting.</p>}
  </div>
  {removing&&<WorkspaceDialog title="Remove this block from the draft?" trigger={removing.trigger} onClose={()=>setRemoving(null)}><div className="workspace-modal-body"><p>The published page keeps this block until you publish the updated draft.</p></div><footer className="workspace-modal-actions"><div className="btn-row"><button className="btn btn-outline" type="button" data-dialog-cancel onClick={()=>setRemoving(null)}>Cancel</button><button className="btn btn-danger" type="button" onClick={()=>{const index=blocks.findIndex(block=>String(block.id)===removing.id);onChange(blocks.filter(block=>String(block.id)!==removing.id));setSelected(String(blocks[index+1]?.id||blocks[index-1]?.id||''));setRemoving(null);focusFields();}}>Remove block</button></div></footer></WorkspaceDialog>}
  {current&&<div className="cms-block-fields" data-block-fields id={fieldsId} role="region" aria-labelledby={fieldsId+'-title'} key={String(current.id)}><h2 tabIndex={-1} id={fieldsId+'-title'}>{label(current)} block</h2>
   {current.kind==='COLLABORATORS'&&<p>The published <Link href="/admin/cms/pages/collaborators">Collaborators list</Link> is used here.</p>}
   {nativeSection&&about?<NativeAboutFields section={nativeSection} about={about} canUpload={canUpload} media={media}/>:blockFields(current.kind as BlockKind).map(field=><CMSField key={field.key} field={blankStarter?.(current)?{...field,min:0}:field} value={current[field.key]} canUpload={canUpload} media={media} onAsset={onAsset} onChange={value=>onChange(blocks.map(block=>block.id===current.id?{...block,[field.key]:value}:block))}/>)}
   {current.kind==='ABOUT_SECTION'&&current.section==='values'&&<p>The motto is shared with the Homepage About preview below.</p>}
  </div>}
 </div>;
}
