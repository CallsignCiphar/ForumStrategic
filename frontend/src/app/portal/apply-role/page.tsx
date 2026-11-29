import Link from 'next/link';
import {ArrowRight,Camera,GraduationCap,Lock,PenLine,ShieldCheck} from 'lucide-react';
import {Card,KV,PageHead} from '@/components/workspace/WorkspaceKit';
import {btn} from '@/components/ui';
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
 if(!current.length||!available.length)return <Card>
  <PageHead title="Your contributor tracks" desc={current.length?'You already have access to all currently available contributor tracks.':'An approved contributor track is required before applying for another role.'}/>
  <Link prefetch={false} className={btn('secondary','md','rounded-full')} href="/portal">Back to dashboard</Link>
 </Card>;
 if(q.track&&!available.includes(q.track as ContributorTrack))notFound();
 const track=q.track as ContributorTrack|undefined;
 const icons={article:PenLine,research:GraduationCap,photographer:Camera};
 const descriptions={article:'Write articles and analysis.',research:'Submit papers for peer review.',photographer:'Contribute photographs to the gallery.'};
 if(!track)return <>
  <PageHead title="Apply for another role" desc="Your current contributor access continues while your application is reviewed."/>
  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
   {CONTRIBUTOR_TRACKS.filter(value=>current.includes(value)||available.includes(value)).map(value=>{
    const Icon=icons[value],active=current.includes(value);
    const content=<><span className="size-11 grid place-items-center rounded-xl bg-mint-100 text-brand-800"><Icon className="size-5" aria-hidden /></span>
      <span className="mt-3 block font-semibold">{CONTRIBUTOR_NAMES[value]}</span><span className="mt-1 block text-sm text-ink-600">{descriptions[value]}</span></>;
    return <li key={value}>{active?<div className="relative h-full rounded-[22px] bg-white p-5 shadow-soft">{content}<span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600"><Lock className="size-4" aria-hidden />{value==='article'&&user.platformRoles.some(role=>role.key==='expert')&&!user.platformRoles.some(role=>role.key==='article_writer')?'Available through Expert':'Current role'}</span></div>:
      <Link prefetch={false} href={'/portal/apply-role?track='+value} className="block h-full rounded-[22px] bg-white p-5 shadow-soft hover:ring-2 hover:ring-brand-400">
       {content}<span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">Apply<ArrowRight className="size-4" aria-hidden /></span>
      </Link>}</li>;
   })}
   {configuration.modules.research.enabled&&<li className="rounded-[22px] bg-white p-5 shadow-soft"><span className="size-11 grid place-items-center rounded-xl bg-mint-100 text-brand-800"><ShieldCheck className="size-5" aria-hidden /></span><p className="mt-3 font-semibold">Peer reviewer</p><p className="mt-1 text-sm text-ink-600">Review work within your expertise.</p><p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600"><Lock className="size-4" aria-hidden />{user.permissions.includes('research.review')?'Current role':'By invitation'}</p></li>}
  </ul>
 </>;
 const [{applications},data]=await Promise.all([getAccount(),privateApi<ProfileData>('/me/profile')]),existing=applications.find(a=>a.track===track);
 if(existing&&['pending','info_requested','approved','temporarily_rejected','permanently_rejected'].includes(existing.status))redirect('/portal/application?track='+track);
 if(existing)return <div className="workspace-account application-workspace role-application-workspace"><Link className="workspace-backlink" href="/portal/profile">← Your profile</Link><SignupForm key={track} statusOnly roleApplication track={track} topics={await api.topics()}/></div>;
 return <div className="workspace-account application-workspace role-application-workspace">
  <PageHead title={'Apply as '+CONTRIBUTOR_NAMES[track]} desc="Your current access continues while our editors review your application."
   crumbs={[{label:'Apply for another role',href:'/portal/apply-role'},{label:CONTRIBUTOR_NAMES[track]}]} />
  <div className="space-y-5">
   <Card title="Your profile">
    <KV cols={2} items={[
     ['Name',data.name],['Email',data.email],
     ...track!=='photographer'?[['Designation',data.profile?.title||'Not provided'],['Institution',data.profile?.affiliation||'Independent']] as [string,string][]:[],
    ]}/>
    <Link prefetch={false} href="/portal/profile" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">Update your professional details</Link>
   </Card>
   <Card title={'Next: '+(track==='photographer'?'your social links':'your background')}>
    <p className="mb-4 text-sm text-ink-600">{track==='photographer'?'Add the profiles where you share your photography and review the transparency declarations.':track==='research'?'Tell us about your academic background, research interests and previous work.':'Tell us about your writing, the subjects you plan to cover and any previous publications.'} You can save a draft before submitting.</p>
    <ApplyRoleForm track={track}/>
   </Card>
  </div>
 </div>;
}
