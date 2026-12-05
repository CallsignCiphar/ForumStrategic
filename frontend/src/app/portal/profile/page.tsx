import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { ProfileForm,type ProfileData } from "@/components/workspace/ProfileForm";
export default async function Profile() {
 const user=await requireWorkspaceUser();
 const [data,topics,config]=await Promise.all([privateApi<ProfileData>('/me/profile'),api.topics(),publicPlatformConfig(await headers())]);
 const researchEnabled=config.modules.research.enabled;
 return <div className="workspace-account">
  <ProfileForm data={data} topics={topics} researchEnabled={researchEnabled} photographer={user.permissions.includes('gallery.submit')}/>
 </div>;
}
