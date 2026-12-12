import Link from 'next/link';
import { Lock, Plus } from 'lucide-react';
import { PageHead, Status } from '@/components/workspace/WorkspaceKit';
import { btn } from '@/components/ui';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {ROLE_DESCRIPTIONS,type PlatformRole} from '@/lib/roles';
export default async function Page(){
 const user=await requireWorkspaceUser('roles.view'),data=await privateApi<{items:PlatformRole[]}>('/admin/roles');
 const canManage=user.permissions.includes('roles.manage');
 // Prototype order: most senior system roles first, then the rest.
 const roles=[...data.items].sort((a,b)=>b.rank-a.rank||Number(b.system)-Number(a.system)||a.name.localeCompare(b.name));
 return <>
  <PageHead title="Roles and permissions" badge={<Status s="Super Admin only"/>} desc="Role-based access control. Only a Super Admin can open this page, create roles or change permissions. System roles can be viewed but not deleted." actions={canManage&&<Link className={btn('primary','md','rounded-full')} href="/admin/roles/new"><Plus className="size-4" aria-hidden />Create role</Link>} />
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
   {roles.map(role=>{const description=role.description||ROLE_DESCRIPTIONS[role.key];return <Link key={role.id} href={'/admin/roles/'+role.id} prefetch={false} className="group flex min-w-0 flex-col rounded-[22px] bg-white p-5 text-ink-900 no-underline shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
    <div className="flex items-start justify-between gap-3"><p className="m-0 flex min-w-0 items-center gap-2 text-[17px] font-semibold"><span className="role-swatch size-2.5 shrink-0 rounded-full bg-(--role-ink)" data-color={role.color||'green'} aria-hidden/><span className="wrap-break-word">{role.name}</span></p><Status s={role.system?'System':'Custom'}/></div>
    <p className="mt-1 mb-0 flex-1 text-[14px] text-ink-600">{description||'Custom permission bundle.'}</p>
    <div className="mt-5 flex items-center justify-between gap-3 text-[13px]"><span className="text-ink-500"><span className="font-semibold text-ink-900 tabular-nums">{role.userCount}</span> {role.userCount===1?'user':'users'}</span><span className="inline-flex items-center gap-1 font-semibold text-brand-700">{role.system||!canManage?<><Lock className="size-3.5" aria-hidden/>View</>:'Edit'}</span></div>
   </Link>;})}
  </div>
 </>;
}
