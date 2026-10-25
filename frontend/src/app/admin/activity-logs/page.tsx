import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {requireWorkspaceUser} from '@/lib/account-server';
import {ActivityLog} from '@/components/workspace/ActivityLog';
export default async function Page(){const user=await requireWorkspaceUser('logs.view');if(!user.roles.includes('super_admin')&&!user.platformRoles.some(r=>r.key==='super_admin'))notFound();return <Suspense fallback={<p role="status">Loading activity log…</p>}><ActivityLog/></Suspense>;}
