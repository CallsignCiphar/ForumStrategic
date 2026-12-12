import Link from 'next/link';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {REQUEST_LABELS} from '@/lib/account-data';
import {formatShortDate} from '@/lib/format';
import {ListFilters} from '@/components/proto/ListFilters';
import {DataTable} from '@/components/proto/DataTable';
import {Pagination} from '@/components/proto/Pagination';
import {PageHead,Status} from '@/components/workspace/WorkspaceKit';

type Queue={items:{id:string;name:string;email:string;state:string;createdAt:string}[];page:number;pageCount:number;total:number};
export default async function Page({searchParams}:{searchParams:Promise<{state?:string;page?:string}>}){
 await requireWorkspaceUser('users.edit');await requireWorkspaceUser('users.view');
 const q=await searchParams,state=q.state||'open',data=await privateApi<Queue>('/admin/users/requests?'+new URLSearchParams({state,page:q.page||'1'}));
 const options=[{label:'All requests',params:{state:'all'}},...Object.entries(REQUEST_LABELS).filter(([value])=>value!=='requested').map(([value,label])=>({label,params:{state:value}}))];
 const rows=data.items.map(item=>({id:item.id,href:'/admin/users/requests/'+item.id,label:item.name,cells:{
  member:<span className="block min-w-0"><Link prefetch={false} href={'/admin/users/requests/'+item.id} className="block font-semibold text-[14.5px] text-ink-900 no-underline wrap-anywhere">{item.name}</Link><span className="block text-[12.5px] text-ink-500 wrap-anywhere">{item.email}</span></span>,
  requested:<span className="text-ink-600 whitespace-nowrap">{formatShortDate(item.createdAt).replace(/\bSept\b/,'Sep')}</span>,
  state:<Status s={REQUEST_LABELS[item.state]||item.state}/>,
 }}));
 return <>
  <PageHead title="Account deletion requests" desc="Review contributor privacy requests and record responses. Published work remains unchanged."/>
  <ListFilters selects={[{key:'state',label:'Status',options}]} count={data.total} noun={state==='open'?'open requests':'requests'}/>
  <DataTable noun="requests" label="Account deletion requests" rows={rows} mobile={{title:'member',meta:['state','requested']}}
   empty={<p className="m-0 p-10 text-center text-ink-500">No requests in this view.</p>}
   cols={[{key:'member',label:'Member'},{key:'requested',label:'Requested'},{key:'state',label:'Status'}]}/>
  <Pagination path="/admin/users/requests" query={state==='open'?'':'state='+state} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length}/>
 </>;
}
