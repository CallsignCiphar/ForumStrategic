"use client";
/* The prototype's Pages screen on the real catalogue: same filter bar, table and three-dot menu. */
import {useState,useTransition,type FormEvent} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Copy,Eye,EyeOff,Pencil,RotateCcw,Trash2} from 'lucide-react';
import {accountApi} from '@/lib/auth-client';
import {formatShortDate} from '@/lib/format';
import {inputCls} from '@/components/form';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {WorkspaceDialog} from './WorkspaceDialog';
import {CustomPagePermanentDeletion} from './ContentPermanentDeletion';
import {Status,Tag} from './WorkspaceKit';

export type PageListItem={key:string;name:string;path:string;policy:boolean;template:string;custom?:boolean;isActive?:boolean;deletedAt?:string|null;version:number;publishedAt?:string|null;hasDraft:boolean;updatedAt:string|null;updatedBy:string|null};
export type PageListData={items:PageListItem[];page:number;pageSize:number;pageCount:number;total:number};
type Action='deactivate'|'reactivate'|'delete'|'restore'|'purge';
const status=(page:PageListItem)=>page.deletedAt?'Deleted':page.isActive===false?'Deactivated':page.hasDraft||page.custom&&!page.publishedAt?'Draft':'Published';
const templates=['About','Policy','Landing','Simple','Form','Section page'];
const copy:Record<Exclude<Action,'purge'>,{title:string;body:(name:string)=>string;cta:string}>={
 deactivate:{title:'Deactivate this page?',body:name=>`“${name}” and its automatic navigation links will be hidden from the public site. Nothing is deleted.`,cta:'Deactivate'},
 reactivate:{title:'Reactivate this page?',body:name=>`The last published version of “${name}” becomes public again. A draft stays private until it is published.`,cta:'Reactivate'},
 delete:{title:'Delete this page?',body:name=>`“${name}” moves to Deleted and is removed from the site. Its content and revisions are kept and can be restored.`,cta:'Delete'},
 restore:{title:'Restore this page?',body:name=>`“${name}” returns to its state before deletion. A page that was published and active becomes public again.`,cta:'Restore'},
};

export function PageCMSIndex({data,permissions=[]}:{data:PageListData;permissions?:string[]}){
 const router=useRouter(),sp=useSearchParams(),[pending,startTransition]=useTransition();
 const [command,setCommand]=useState<{page:PageListItem;action:Action;trigger:HTMLElement}|null>(null),[duplicate,setDuplicate]=useState<{page:PageListItem;trigger:HTMLElement}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const has=(permission:string)=>permissions.includes(permission);
 const refresh=(message:string)=>{toast(message);startTransition(()=>router.refresh());};
 const open=(action:Action,page:PageListItem)=>(trigger:HTMLButtonElement)=>{setError('');setCommand({page,action,trigger});};
 function menu(page:PageListItem):RowMenuItem[]{
  const href='/admin/cms/pages/'+page.key;
  if(page.deletedAt)return [
   {label:'View',icon:Eye,href},
   ...page.custom&&has('cms.delete')?[{label:'Restore',icon:RotateCcw,run:open('restore',page)}]:[],
   ...page.custom&&has('cms.edit')&&has('cms.hard_delete')?[{label:'Delete permanently',icon:Trash2,danger:true,run:open('purge',page)}]:[],
  ];
  const live=page.isActive!==false&&(!page.custom||!!page.publishedAt);
  return [
   ...live?[{label:'View',icon:Eye,href:page.path}]:[],
   {label:'Edit',icon:Pencil,href},
   ...page.custom&&has('cms.edit')?[{label:'Duplicate',icon:Copy,run:(trigger:HTMLButtonElement)=>setDuplicate({page,trigger})}]:[],
   ...page.custom&&has('cms.deactivate')?[page.isActive===false?{label:'Reactivate',icon:RotateCcw,run:open('reactivate',page)}:{label:'Deactivate',icon:EyeOff,run:open('deactivate',page)}]:[],
   ...page.custom&&has('cms.delete')?[{label:'Delete',icon:Trash2,danger:true,run:open('delete',page)}]:[],
  ];
 }
 const rows=data.items.map(page=>{const href='/admin/cms/pages/'+page.key;return {id:page.key,href,label:page.name,cells:{
  p:<Link prefetch={false} href={href} className="font-semibold text-ink-900 no-underline wrap-anywhere">{page.name}</Link>,
  u:<span className="font-mono text-[12.5px] text-ink-500 wrap-anywhere">{page.path}</span>,
  t:<Tag>{page.template}</Tag>,
  s:<Status s={status(page)}/>,
  b:<span className="text-ink-600">{page.updatedBy||'None'}</span>,
  d:<span className="text-ink-600 whitespace-nowrap">{page.updatedAt?formatShortDate(page.updatedAt).replace(/\bSept\b/,'Sep'):'None'}</span>,
  e:<RowMenu title={page.name} disabled={pending} items={menu(page)}/>,
 }};});
 const selects:FilterSelect[]=[{key:'tpl',label:'Template',options:templates.map(t=>({label:t,params:{template:t}}))},{key:'st',label:'Status',options:[['Published','published'],['Draft','draft'],['Deactivated','inactive'],['Deleted','deleted']].map(([label,value])=>({label,params:{status:value}}))}];
 const sorts:FilterChoice[]=[{label:'Recently updated',params:{}},{label:'A to Z',params:{sort:'name'}}];
 async function run(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!command||command.action==='purge'||busy)return;
  const reason=String(new FormData(event.currentTarget).get('reason')||'').trim(),{page,action}=command;
  if(reason.length<5){setError('Give a reason of at least 5 characters.');return;}
  setBusy(true);setError('');
  try{
   await accountApi('/admin/cms/pages/'+page.key+'/lifecycle','POST',{version:page.version,action,reason});
   setCommand(null);refresh(action==='delete'?'Page deleted. You can find it under Deleted.':action==='restore'?'Page restored':action==='deactivate'?'Page deactivated':'Page reactivated');
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const text=command&&command.action!=='purge'?copy[command.action]:null;
 return <>
  <div className="min-w-0" aria-busy={pending||undefined}>
   <ListFilters search={{placeholder:'Search pages',maxLength:100}} selects={selects} sorts={sorts} count={data.total} noun="pages"/>
   <DataTable noun="pages" rows={rows} mobile={{title:'p',meta:['u','s','d'],end:'e'}}
    cols={[{key:'p',label:'Page'},{key:'u',label:'URL'},{key:'t',label:'Template',className:'hidden lg:table-cell'},{key:'s',label:'Status'},{key:'b',label:'Last edited by',className:'hidden xl:table-cell'},{key:'d',label:'Updated'},{key:'e',label:'',className:'text-right'}]}/>
   <Pagination path="/admin/cms/pages" query={sp.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
  {command?.action==='purge'&&<CustomPagePermanentDeletion page={command.page} trigger={command.trigger} onClose={()=>setCommand(null)} onSaved={()=>{setCommand(null);refresh('Page permanently deleted. Its URL stays reserved.');}}/>}
  {command&&text&&<WorkspaceDialog className="confirmation-dialog" title={text.title} trigger={command.trigger} onClose={()=>{if(!busy)setCommand(null);}}>
   <form className="workspace-modal-form" onSubmit={run}>
    <div className="workspace-modal-body space-y-4">
     <p className="m-0">{text.body(command.page.name)}</p>
     <label className="block text-sm font-semibold">Reason<textarea className={inputCls+' mt-2'} name="reason" required minLength={5} maxLength={1000} rows={3}/><small className="mt-1 block font-normal text-ink-500">At least 5 characters. Kept in the activity log.</small></label>
     {error&&<p className="auth-error" role="alert">{error}</p>}
    </div>
    <footer className="workspace-modal-actions"><button className="btn btn-outline" type="button" data-dialog-cancel disabled={busy} onClick={()=>setCommand(null)}>Cancel</button><button className={command.action==='delete'?'btn btn-danger':'btn btn-primary'} disabled={busy}>{busy?'Saving…':text.cta}</button></footer>
   </form>
  </WorkspaceDialog>}
  {duplicate&&<DuplicatePage page={duplicate.page} trigger={duplicate.trigger} onClose={()=>setDuplicate(null)} onSaved={key=>{setDuplicate(null);toast('Page duplicated as a draft');router.push('/admin/cms/pages/'+key);}}/>}
 </>;
}
function DuplicatePage({page,trigger,onClose,onSaved}:{page:PageListItem;trigger:HTMLElement;onClose:()=>void;onSaved:(key:string)=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <WorkspaceDialog className="confirmation-dialog" title="Duplicate this page?" trigger={trigger} onClose={()=>{if(!busy)onClose();}}><form className="workspace-modal-form" onSubmit={async event=>{
  event.preventDefault();if(busy)return;const form=new FormData(event.currentTarget);
  setBusy(true);setError('');
  try{
   const data=await accountApi<{key:string}>('/admin/cms/pages','POST',{template:page.policy?'POLICY':'SECTIONS',title:form.get('title'),slug:form.get('slug'),reason:form.get('reason'),copyFrom:{key:page.key,version:page.version}});
   onSaved(data.key);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }}>
  <div className="workspace-modal-body space-y-4">
   <p className="m-0">The copy starts as a private draft with its own address and history.</p>
   <label className="block text-sm font-semibold">Page title<input className={inputCls+' mt-2'} name="title" maxLength={160} required defaultValue={('Copy of '+page.name).slice(0,160)}/></label>
   <label className="block text-sm font-semibold">New address<input className={inputCls+' mt-2'} name="slug" maxLength={55} pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*" required defaultValue={page.path.replace(/^\//,'').slice(0,48).replace(/-$/,'')+'-copy'}/></label>
   <label className="block text-sm font-semibold">Reason<textarea className={inputCls+' mt-2'} name="reason" minLength={5} maxLength={1000} required rows={3}/><small className="mt-1 block font-normal text-ink-500">At least 5 characters. Kept in the activity log.</small></label>
   {error&&<p role="alert" className="auth-error">{error}</p>}
  </div>
  <footer className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy?'Copying…':'Duplicate'}</button></footer>
 </form></WorkspaceDialog>;
}
