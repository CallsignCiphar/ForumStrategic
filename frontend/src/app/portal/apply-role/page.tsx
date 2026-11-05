import Link from 'next/link';
import {headers} from 'next/headers';
import {notFound,redirect} from 'next/navigation';
import {api} from '@/lib/api';
import {SignupForm} from '@/components/auth/SignupForm';
import '@/styles/applications.css';
import {getAccount,privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {ProfileData} from '@/components/workspace/ProfileForm';
import {ApplyRoleForm} from '@/components/workspace/ApplyRoleForm';
import {publicPlatformConfig} from '@/lib/platform-config';
import {CONTRIBUTOR_TRACKS,CONTRIBUTOR_NAMES,CONTRIBUTOR_PERMISSIONS,type ContributorTrack,contributorTracks} from '../../../../../shared/contributor-tracks';
export const metadata={title:'Apply for another role',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{track?:string}>}){
 const user=await requireWorkspaceUser(),q=await searchParams,configuration=await publicPlatformConfig(await headers()),current=contributorTracks(user.permissions),available=CONTRIBUTOR_TRACKS.filter(track=>!user.permissions.includes(CONTRIBUTOR_PERMISSIONS[track])&&(track!=='research'||configuration.modules.research.enabled));
 if(!current.length||!available.length)return <section className="workspace-panel workspace-account"><h1>Your contributor tracks</h1><p>{current.length?'You already have access to all currently available contributor tracks.':'An approved contributor track is required before applying for another role.'}</p><Link className="btn btn-outline" href="/portal">Back to dashboard</Link></section>;
 if(q.track&&!available.includes(q.track as ContributorTrack))notFound();
 const track=q.track as ContributorTrack|undefined;
 if(!track)return <section className="workspace-account application-workspace"><h1 className="font-serif text-3xl font-semibold">Apply for another role</h1><p className="mt-3 text-ink-600">Your current contributor access continues while your application is reviewed.</p><ul className="mt-7 grid gap-4" role="list">{available.map(value=><li key={value}><Link className="workspace-panel flex items-center justify-between gap-4 min-h-20 hover:bg-brand-50" href={'/portal/apply-role?track='+value}><span className="font-semibold">{CONTRIBUTOR_NAMES[value]}</span><span aria-hidden>→</span></Link></li>)}</ul></section>;
 const [{applications},data]=await Promise.all([getAccount(),privateApi<ProfileData>('/me/profile')]),existing=applications.find(a=>a.track===track);
 if(existing&&['pending','info_requested','approved','temporarily_rejected','permanently_rejected'].includes(existing.status))redirect('/portal/application?track='+track);
 if(existing)return <div className="workspace-account application-workspace role-application-workspace"><Link className="workspace-backlink" href="/portal/profile">← Your profile</Link><SignupForm key={track} statusOnly roleApplication track={track} topics={await api.topics()}/></div>;
 return <div className="workspace-account application-workspace role-application-workspace"><Link className="workspace-backlink" href="/portal/apply-role">← Choose a role</Link><div className="workspace-heading"><div><p className="eyebrow">Additional contributor role</p><h1>Apply as {CONTRIBUTOR_NAMES[track]}</h1><p>Your current access continues while our editors review your application.</p></div></div><section className="workspace-panel role-application-profile"><h2>Your profile</h2><dl className="workspace-record"><div><dt>Name</dt><dd>{data.name}</dd></div><div><dt>Email</dt><dd>{data.email}</dd></div>{track!=='photographer'&&<><div><dt>Designation</dt><dd>{data.profile?.title||'Not provided'}</dd></div><div><dt>Institution</dt><dd>{data.profile?.affiliation||'Independent'}</dd></div></>}</dl><p className="role-application-profile-link"><Link href="/portal/profile">Update your professional details</Link></p></section><section className="workspace-panel"><h2>Next: {track==='photographer'?'your social links':'your background'}</h2><p className="role-application-intro">{track==='photographer'?'Add the profiles where you share your photography and review the transparency declarations.':track==='research'?'Tell us about your academic background, research interests and previous work.':'Tell us about your writing, the subjects you plan to cover and any previous publications.'} You can save a draft before submitting.</p><ApplyRoleForm track={track}/></section></div>;
}
