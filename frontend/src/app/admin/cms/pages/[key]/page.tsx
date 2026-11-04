import {pageEditPermission} from '@psf/site-content';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {PageCMS,type PageCMSData} from '@/components/workspace/PageCMS';
export default async function Page({params}:{params:Promise<{key:string}>}){const {key}=await params,user=await requireWorkspaceUser(pageEditPermission(key));const data=await privateApi<PageCMSData>('/admin/cms/pages/'+encodeURIComponent(key));return <PageCMS key={key} initial={data} canPublish={user.permissions.includes('cms.publish')} permissions={user.permissions}/>;}
