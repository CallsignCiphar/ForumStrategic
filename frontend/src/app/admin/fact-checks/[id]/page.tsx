import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {FactCheckEditor} from '@/components/workspace/FactCheckEditor';
import type {FactCheckAdminItem} from '../../../../../../shared/fact-check';
export default async function Page({params}:{params:Promise<{id:string}>}){
 const user=await requireWorkspaceUser('factchecks.manage'),{id}=await params;
 const [data,topics]=await Promise.all([privateApi<{item:FactCheckAdminItem}>('/admin/fact-checks/'+id),api.topics()]);
 return <FactCheckEditor item={data.item} topics={topics} canDelete={user.permissions.includes('factchecks.delete')}/>;
}
