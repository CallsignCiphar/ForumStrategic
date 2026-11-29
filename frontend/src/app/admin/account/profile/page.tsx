import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {hasAdminAccess,privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {publicPlatformConfig} from '@/lib/platform-config';
import {ProfileForm,type ProfileData} from '@/components/workspace/ProfileForm';

export const metadata={title:'Edit profile',robots:{index:false,follow:false}};

export default async function AdminProfile() {
 const user=await requireWorkspaceUser();
 if(!hasAdminAccess(user))redirect('/portal/profile');
 const [data,topics,configuration]=await Promise.all([
  privateApi<ProfileData>('/me/profile'),
  api.topics(),
  publicPlatformConfig(await headers()),
 ]);
 return <div className="workspace-account">
  <ProfileForm data={data} topics={topics} researchEnabled={configuration.modules.research.enabled} photographer={user.permissions.includes('gallery.submit')}/>
 </div>;
}
