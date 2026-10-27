import {Suspense} from 'react';
import {requireWorkspaceUser} from '@/lib/account-server';
import {AnalyticsDashboard} from '@/components/workspace/AnalyticsDashboard';
export default async function Page(){const user=await requireWorkspaceUser('analytics.view');return <Suspense fallback={<p role="status">Loading analytics…</p>}><AnalyticsDashboard canExport={user.permissions.includes('analytics.export')} canViewIp={user.permissions.includes('users.view_ip')}/></Suspense>;}
