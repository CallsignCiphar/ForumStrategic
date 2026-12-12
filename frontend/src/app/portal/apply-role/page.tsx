import Link from 'next/link';
import {Camera,Check,GraduationCap,Lock,PenLine,ShieldCheck} from 'lucide-react';
import {Card,PageHead} from '@/components/workspace/WorkspaceKit';
import {Field,TextInput} from '@/components/form';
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
 const track=(q.track as ContributorTrack|undefined)||(available.includes('research')?'research':available[0]);
 const icons={article:PenLine,research:GraduationCap,photographer:Camera};
 const options={article:'Analysis and commentary for the Pakistan Strategic Forum site.',research:'Peer-reviewed research papers.',photographer:'Contribute photographs to the gallery.'};
 const picker=<nav aria-label="Contributor roles" className="grid sm:grid-cols-3 gap-3">
   {CONTRIBUTOR_TRACKS.filter(role=>current.includes(role)||available.includes(role)).map(role=>{
    const Icon=icons[role],active=current.includes(role),selected=role===track;
    const card=<><span className={'size-10 rounded-xl grid place-items-center '+(selected?'bg-brand-800 text-white':'bg-white text-brand-700 ring-1 ring-line')}><Icon className="size-5" aria-hidden/></span>
     <span className="mt-3 block font-semibold">{CONTRIBUTOR_NAMES[role]}</span><span className="mt-1 block text-[13px] text-ink-500">{options[role]}</span>
     {active&&<span className="mt-3 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white ring-1 ring-line text-[11.5px] font-semibold text-ink-600"><Lock className="size-3" aria-hidden/>{role==='article'&&user.platformRoles.some(r=>r.key==='expert')&&!user.platformRoles.some(r=>r.key==='article_writer')?'Available through Expert':'Your role'}</span>}
     {selected&&<span className="absolute top-4 right-4 size-6 rounded-full bg-brand-700 text-white grid place-items-center"><Check className="size-4" strokeWidth={3} aria-hidden/></span>}</>;
    return active?<div key={role} className="relative rounded-[22px] p-5 ring-1 bg-canvas ring-line opacity-75">{card}</div>:<Link prefetch={false} key={role} aria-current={selected?'page':undefined} href={'/portal/apply-role?track='+role} className={'relative rounded-[22px] p-5 bg-white transition '+(selected?'ring-2 ring-brand-600 shadow-lift':'ring-1 ring-line hover:ring-brand-400')}>{card}</Link>;
   })}
   {configuration.modules.research.enabled&&<div className="relative rounded-[22px] p-5 ring-1 bg-canvas ring-line opacity-75"><span className="size-10 rounded-xl grid place-items-center bg-white text-brand-700 ring-1 ring-line"><ShieldCheck className="size-5" aria-hidden/></span><span className="mt-3 block font-semibold">Peer reviewer</span><span className="mt-1 block text-[13px] text-ink-500">Review research papers. PSF invites reviewers directly.</span><span className="mt-3 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white ring-1 ring-line text-[11.5px] font-semibold text-ink-600"><Lock className="size-3" aria-hidden/>{user.permissions.includes('research.review')?'Your role':'By invitation'}</span></div>}
 </nav>;
 const [{applications},data]=await Promise.all([getAccount(),privateApi<ProfileData>('/me/profile')]);
 const existing=applications.find(a=>a.track===track),inProgress=existing&&['pending','info_requested','approved','temporarily_rejected','permanently_rejected'].includes(existing.status);
 if(q.track&&inProgress)redirect('/portal/application?track='+track);
 const head=<PageHead title="Apply for another role" desc="Editors review role applications. Your current roles are not affected."
   crumbs={[{label:'Account',href:'/portal/account'},{label:'Apply for a role'}]}/>;
 if(existing&&!inProgress)return <>{head}<div className="workspace-account application-workspace role-application-workspace role-application-inline max-w-3xl"><div className="mb-5">{picker}</div><SignupForm key={track} statusOnly roleApplication track={track} topics={await api.topics()}/></div></>;
 return <>
  {head}
  <div className="max-w-3xl space-y-5">{picker}
   {inProgress?<Card title={CONTRIBUTOR_NAMES[track]+' application'}><Link prefetch={false} className={btn('primary','md','rounded-full')} href={'/portal/application?track='+track}>View application</Link></Card>:
    <section className="bg-white rounded-[24px] shadow-soft p-5 sm:p-7 space-y-5"><h2 className="font-semibold text-[17px]">{CONTRIBUTOR_NAMES[track]} details</h2>
     <div className="grid sm:grid-cols-2 gap-5">{(track==='photographer'?[['Name',data.name],['Email',data.email]]:[['Institution / University',data.profile?.affiliation||'Independent'],['Designation',data.profile?.title||'Not provided']]).map(([label,value],index)=><Field key={label} label={label} htmlFor={'apply-profile-'+index} hint="From your profile"><TextInput id={'apply-profile-'+index} readOnly value={value}/></Field>)}</div>
     <Link prefetch={false} href="/portal/profile" className="inline-flex items-center min-h-10 text-sm font-semibold text-brand-700 hover:underline">Update your professional details</Link>
     <ApplyRoleForm key={track} track={track}/>
    </section>}
  </div>
 </>;
}
