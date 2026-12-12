"use client";
/* The Fact Check list: same list card, tabs, filters and row menu as Newsroom, bound to /admin/fact-checks. */
import {useState,useTransition} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Eye,EyeOff,Pencil,Plus,RotateCcw,Trash2} from 'lucide-react';
import {FACT_VERDICTS,VERDICT_TONE,type FactCheckAdminItem,type FactCheckAdminList,type FactVerdict} from '../../../../shared/fact-check';
import {accountApi} from '@/lib/auth-client';
import {formatPakistanDateTime,formatShortDate} from '@/lib/format';
import {btn} from '@/components/ui';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterSelect} from '@/components/proto/ListFilters';
import {PillTabs} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {PageHead,Status} from './WorkspaceKit';
import {WorkspaceDialog} from './WorkspaceDialog';

const TABS=[['All','','all'],['Live','published','published'],['Scheduled','scheduled','scheduled'],['Drafts','draft','draft'],['Unpublished','unpublished','unpublished'],['Deleted','deleted','deleted']] as const;
const STATE:Record<string,string>={published:'Live',scheduled:'Scheduled',draft:'Draft',unpublished:'Inactive',deleted:'Deleted'};
type Change={action:'unpublish'|'delete'|'restore'|'publish';item:FactCheckAdminItem;trigger:HTMLElement};
const COPY={
 unpublish:{title:'Unpublish this fact check',body:'It will disappear from the public site straight away. You can publish it again later.',cta:'Unpublish',done:'Fact check unpublished'},
 delete:{title:'Delete this fact check',body:'It moves to Deleted and leaves the public site. An administrator can restore it.',cta:'Delete',done:'Fact check moved to Deleted'},
 restore:{title:'Restore this fact check',body:'It returns as a draft. Publish it again when you are ready.',cta:'Restore',done:'Fact check restored as a draft'},
 publish:{title:'Publish this fact check',body:'It goes live straight away, with the Myth and Truth share image.',cta:'Publish now',done:'Fact check published'},
};
const stateOf=(i:FactCheckAdminItem)=>i.status==='published'&&i.publishedAt&&new Date(i.publishedAt)>new Date()?'scheduled':i.status;

export function FactCheckManager({data,topics}:{data:FactCheckAdminList&{filters:{status:string;q:string;verdict:string}};topics:{slug:string;name:string}[]}){
 const sp=useSearchParams(),router=useRouter(),[change,setChange]=useState<Change|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[pending,startTransition]=useTransition();
 const shown=new URLSearchParams(sp.toString());
 const active=data.filters.status;
 const tabs=TABS.map(([label,status,key])=>{const next=new URLSearchParams(shown);next.delete('page');if(status)next.set('status',status);else next.delete('status');return {label,href:'/admin/fact-checks'+(next.size?'?'+next:''),active:status===active,count:data.counts[key as keyof typeof data.counts]??(key==='all'?data.total:0)};});
 const selects:FilterSelect[]=[{key:'verdict',label:'Verdict',options:FACT_VERDICTS.map(verdict=>({label:verdict,params:{verdict}}))}];
 const topicName=(slug:string|null)=>topics.find(t=>t.slug===slug)?.name||'';
 async function run(){
  if(!change)return;setBusy(true);setError('');
  try{await accountApi('/admin/fact-checks/'+change.item.id+'/actions','POST',{action:change.action,version:change.item.version,publishAt:null});const done=COPY[change.action].done;setChange(null);toast(done);startTransition(()=>router.refresh());}
  catch(e){setError((e as Error).message);}
  finally{setBusy(false);}
 }
 function menu(i:FactCheckAdminItem):RowMenuItem[]{
  const open=(action:Change['action'])=>(element:HTMLButtonElement)=>{setError('');setChange({action,item:i,trigger:element});};
  const gone=i.status==='deleted',live=i.status==='published';
  return [
   ...!gone?[{label:'Edit',icon:Pencil,href:'/admin/fact-checks/'+i.id}]:[],
   ...i.publicPath?[{label:'View on site',icon:Eye,href:i.publicPath},{label:'Share image',icon:Eye,href:'/fact-check/'+i.slug+'/share.png'}]:[],
   ...(i.status==='draft'||i.status==='unpublished')&&!i.ready.length?[{label:'Publish now',icon:Eye,run:open('publish')}]:[],
   ...live?[{label:'Unpublish',icon:EyeOff,run:open('unpublish')}]:[],
   ...gone&&data.canDelete?[{label:'Restore',icon:RotateCcw,run:open('restore')}]:[],
   ...!gone&&data.canDelete?[{label:'Delete',icon:Trash2,danger:true,run:open('delete')}]:[],
  ];
 }
 const rows=data.items.map(i=>{
  const state=stateOf(i),when=state==='scheduled'&&i.publishedAt?formatPakistanDateTime(i.publishedAt).replace(/\bSept\b/,'Sep'):formatShortDate(i.publishedAt||i.updatedAt).replace(/\bSept\b/,'Sep');
  const tone=VERDICT_TONE[i.verdict as FactVerdict];
  return {id:i.id,href:i.status==='deleted'?undefined:'/admin/fact-checks/'+i.id,label:i.title,cells:{
   t:<span className="block min-w-0"><Link prefetch={false} href={'/admin/fact-checks/'+i.id} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{i.title}</Link><span className="block text-[12.5px] text-ink-500">{[i.byline,topicName(i.topicSlug),i.ready.length&&state==='draft'?'Missing: '+i.ready.join(', '):''].filter(Boolean).join(' · ')}</span></span>,
   v:<span className="inline-flex rounded-full px-2.5 py-1 text-[12.5px] font-semibold" style={{background:tone.bg,color:tone.fg}}>{i.verdict}</span>,
   s:<Status s={STATE[state]||state}/>,
   d:<span className="text-ink-600 whitespace-nowrap">{when}</span>,
   act:<RowMenu title={i.title} disabled={busy||pending} items={menu(i)}/>,
  }};
 });
 return <>
  <PageHead title="Fact checks" desc="Myth and truth, published from the PSF desk" actions={<Link href="/admin/fact-checks/new" className={btn('primary','md','rounded-full')}><Plus className="size-4" aria-hidden/>New fact check</Link>}/>
  <div className="min-w-0" aria-busy={busy||pending||undefined}>
   <PillTabs items={tabs} label="Fact check states"/>
   <div className="mt-4"><ListFilters search={{placeholder:'Search fact checks',maxLength:120}} selects={selects} sorts={[]} count={data.total} noun="fact checks"/></div>
   <DataTable noun="fact checks" rows={rows} mobile={{title:'t',meta:['s','v','d'],end:'act'}}
    cols={[{key:'t',label:'Title'},{key:'v',label:'Verdict',className:'hidden lg:table-cell'},{key:'s',label:'Status'},{key:'d',label:'Publish date'},{key:'act',label:'',className:'w-16 text-right'}]}/>
   <Pagination path="/admin/fact-checks" query={shown.toString()} page={data.page} pageCount={Math.max(1,Math.ceil(data.total/data.pageSize))} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
  {change&&<WorkspaceDialog className="confirmation-dialog" title={COPY[change.action].title} trigger={change.trigger} onClose={()=>setChange(null)}>
   <div className="workspace-modal-form">
    <div className="workspace-modal-body"><p className="m-0 font-semibold wrap-anywhere">{change.item.title}</p><p className="mt-2 mb-0">{COPY[change.action].body}</p>{error&&<p className="auth-error" role="alert">{error}</p>}</div>
    <footer className="workspace-modal-actions"><button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={()=>setChange(null)}>Cancel</button><button type="button" className={'btn '+(change.action==='delete'?'btn-danger':'btn-primary')} disabled={busy} onClick={()=>void run()}>{busy?'Saving…':COPY[change.action].cta}</button></footer>
   </div>
  </WorkspaceDialog>}
 </>;
}
