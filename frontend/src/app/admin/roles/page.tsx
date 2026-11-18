import {TableSelection,TableRowSelect,TableSelectAll} from "@/components/workspace/TableSelection";
import Link from 'next/link';
import { Lock, Plus } from 'lucide-react';
import { PageHead, Status } from '@/components/workspace/WorkspaceKit';
import { btn } from '@/components/ui';
import {RoleBadge} from '@/components/workspace/RoleDetails';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {workspaceDate} from '@/lib/workspace';
import type {PlatformRole} from '@/lib/roles';
import {TableViewControls} from '@/components/workspace/TableViewControls';
import {TableFilters,TableViewFields} from '@/components/workspace/TableFilters';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await requireWorkspaceUser('roles.view'),raw=await searchParams,query=new URLSearchParams();for(const key of ['q','type','sort','page','pageSize','columns','view'])if(typeof raw[key]==='string')query.set(key,raw[key]);if(!query.has('pageSize'))query.set('pageSize','25');
 const table = raw.layout === 'table' || query.has('view') || query.has('columns');
 const data=await privateApi<{items:PlatformRole[];total:number;page:number;pageCount:number}>('/admin/roles?'+query),href=(page:number)=>{const q=new URLSearchParams(query);q.set('page',String(page));if(table)q.set('layout','table');return '/admin/roles?'+q;};
 const layout = new URLSearchParams(query);
 if (table) { layout.delete('view'); layout.delete('columns'); }
 else layout.set('layout', 'table');
 const canManage = user.permissions.includes('roles.manage');
 return <>
 <PageHead title="Roles and permissions" desc="Control which tools and records each role can access." actions={<>
  <Link className={btn('secondary','md','rounded-full')} href={'/admin/roles?' + layout}>{table ? 'Card view' : 'Table view'}</Link>
  {canManage && <Link className={btn('primary','md','rounded-full')} href="/admin/roles/new"><Plus className="size-4" aria-hidden />Create role</Link>}
 </>} />
 <TableFilters module="roles" query={query.toString()}><form className="workspace-filters">{table && <input type="hidden" name="layout" value="table"/>}<TableViewFields query={query.toString()}/><label>Search roles<input name="q" type="search" maxLength={100} defaultValue={query.get('q')||''}/></label><label>Role type<select name="type" defaultValue={query.get('type')||''}><option value="">All roles</option><option value="system">System</option><option value="custom">Custom</option></select></label><label>Sort by<select name="sort" defaultValue={query.get('sort')||'name'}><option value="name">Name</option><option value="users">Most users</option><option value="updated">Last edited</option></select></label></form></TableFilters>
 {!table && <>
  {data.items.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
   {data.items.map(role => <Link key={role.id} href={'/admin/roles/' + role.id}
    className="group flex flex-col rounded-[22px] bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
    <div className="flex items-start justify-between gap-3"><p className="text-[17px] font-semibold">{role.name}</p><Status s={role.system ? 'System' : 'Custom'} /></div>
    {role.description && <p className="mt-1 flex-1 text-[14px] text-ink-600">{role.description}</p>}
    <div className="mt-5 flex items-center justify-between gap-3 text-[13px]">
     <span className="text-ink-500"><strong className="font-semibold text-ink-900 tabular-nums">{role.userCount}</strong> {role.userCount === 1 ? 'user' : 'users'}</span>
     <span className="inline-flex items-center gap-1 font-semibold text-brand-700">{role.system && <Lock className="size-3.5" aria-hidden />}View</span>
    </div>
   </Link>)}
  </div> : <p className="workspace-panel">No roles match these filters.</p>}
  {data.pageCount > 1 && <nav className="workspace-pagination" aria-label="Role catalogue pages">
   <span>{data.total} roles · Page {data.page} of {data.pageCount}</span>
   <div>{data.page > 1 && <Link className="btn btn-outline" href={href(data.page - 1)}>Previous</Link>}{data.page < data.pageCount && <Link className="btn btn-outline" href={href(data.page + 1)}>Next</Link>}</div>
  </nav>}
 </>}
 {table &&<TableViewControls module="roles" query={query.toString()} path="/admin/roles?layout=table"><TableSelection module="roles" query={query.toString()} records={data.items.map(r=>({key:r.id,label:r.name}))} total={data.total} ><div className="workspace-table-wrap" role="region" aria-label="Roles" tabIndex={0}><table className="workspace-table"><thead><tr><th scope="col" className="table-select-cell"><TableSelectAll/></th>{[['role','Role'],['type','Type'],['users','Users'],['permissions','Capabilities'],['updated','Last edited']].map(([key,label])=><th key={key} scope="col" data-column={key}>{label}</th>)}</tr></thead><tbody>{data.items.map(role=><tr key={role.id}><td className="table-select-cell"><TableRowSelect recordKey={role.id} label={role.name}/></td><td data-column="role"><Link href={'/admin/roles/'+role.id}><RoleBadge name={role.name} color={role.color}/></Link><small>{role.description}</small></td><td data-column="type">{role.system?'System':'Custom'}</td><td data-column="users">{role.userCount}</td><td data-column="permissions">{role.permissions.length}</td><td data-column="updated">{workspaceDate(role.updatedAt)}</td></tr>)}{!data.items.length&&<tr><td colSpan={6}><div className="workspace-empty">No roles match these filters.</div></td></tr>}</tbody></table></div><div className="workspace-pagination"><span>{data.total} roles · Page {data.page} of {data.pageCount}</span><div>{data.page>1&&<Link className="btn btn-outline" href={href(data.page-1)}>Previous</Link>}{data.page<data.pageCount&&<Link className="btn btn-outline" href={href(data.page+1)}>Next</Link>}</div></div></TableSelection></TableViewControls>}</>;
}
