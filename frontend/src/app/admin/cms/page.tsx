import {redirect} from 'next/navigation';import {requireWorkspaceUser} from '@/lib/account-server';
export default async function Page(){const user=await requireWorkspaceUser();redirect(user.permissions.includes('cms.edit')||user.permissions.includes('navigation.manage')?'/admin/cms/pages':user.permissions.includes('media.manage')?'/admin/cms/media':'/admin');}
