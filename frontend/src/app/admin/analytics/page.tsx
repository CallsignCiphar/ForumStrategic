import {Suspense} from 'react';
import {requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {AnalyticsDashboard} from '@/components/workspace/AnalyticsDashboard';
export default async function Page(){const user=await requireWorkspaceUser('analytics.view'),initialDay=new Date(Date.now()+5*3600000).toISOString().slice(0,10),topics=await api.topics();return <Suspense fallback={<p role="status">Loading analytics…</p>}><AnalyticsDashboard topics={topics} initialDay={initialDay} canExport={user.permissions.includes('analytics.export')} canViewIp={user.permissions.includes('users.view_ip')}/></Suspense>;}
