import Link from 'next/link';
import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {CONTRIBUTOR_TRACKS,CONTRIBUTOR_PERMISSIONS} from '../../../../../shared/contributor-tracks';
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { ProfileForm,type ProfileData } from "@/components/workspace/ProfileForm";
export default async function Profile() {
 const user=await requireWorkspaceUser();
 const [data,topics,config]=await Promise.all([privateApi<ProfileData>('/me/profile'),api.topics(),publicPlatformConfig(await headers())]);
 const researchEnabled=config.modules.research.enabled;
 const available=CONTRIBUTOR_TRACKS.filter(track=>track!=='research'||researchEnabled);
 const hasTrack=CONTRIBUTOR_TRACKS.some(track=>user.permissions.includes(CONTRIBUTOR_PERMISSIONS[track]));
 const canApply=hasTrack&&available.some(track=>!user.permissions.includes(CONTRIBUTOR_PERMISSIONS[track]));
 return <div className="workspace-account">
  <ProfileForm data={data} topics={topics} researchEnabled={researchEnabled} photographer={user.permissions.includes('gallery.submit')}/>
  {canApply&&<section className="workspace-panel role-application-link"><h2>Contribute in another track</h2><p>Apply to expand your contributions while retaining your current access.</p><Link className="btn btn-outline" href="/portal/apply-role">Apply for another role</Link></section>}
 </div>;
}
