import Link from 'next/link';
import type {ReactNode} from 'react';
import {ArrowRight} from 'lucide-react';
import {Card,KV,PageHead,Status,Tag,Timeline} from '@/components/workspace/WorkspaceKit';
import {PillTabs} from '@/components/proto/PillTabs';
import {ListFilters} from '@/components/proto/ListFilters';
import {UserProfileEditor} from '@/components/workspace/UserProfileEditor';
import {UserAdminNotes} from '@/components/workspace/UserAdminNotes';
import {UserAvatar} from '@/components/workspace/UserAvatar';
import {UserApplicationSnapshot} from '@/components/workspace/UserApplicationSnapshot';
import {UserSessionRevoke} from '@/components/workspace/UserSessionRevoke';
import {UserAccess} from '@/components/workspace/UserAccess';
import {UserAvailability} from '@/components/workspace/UserAvailability';
import {UserHeroActions,UserStatusActions} from '@/components/workspace/users/UserDetailActions';
import {StatusBadge} from '@/components/workspace/StatusBadge';
import {api} from '@/lib/api';
import {publicPlatformConfig} from '@/lib/platform-config';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {workspaceDate,contentFamily,STATUS_LABEL} from '@/lib/workspace';
import {accountRank,type PlatformRole} from '@/lib/roles';
type Session={id:string;createdAt:string;lastSeenAt:string;browser:string;os:string;device:string;ip?:string|null;country?:string|null;region?:string|null;city?:string|null};
type Detail={
 user:{deletedAt:string|null;deletionReason:string|null;id:string;name:string;email:string;status:string;displayStatus:string;statusVersion:number;banRemovedCount:number;statusReason:string|null;statusChangedAt:string|null;emailVerifiedAt:string|null;emailDeliveryIssue?:string|null;emailSuppressedAt?:string|null;mfaEnabled:boolean;createdAt:string;lastActiveAt:string|null;roles:string[];platformRoles:PlatformRole[]};
 profile:{slug:string|null;firstName:string|null;lastName:string|null;displayName:string|null;bio:string|null;title:string|null;affiliation:string|null;department:string|null;programme:string|null;graduationStatus:string|null;graduationYear:number|null;expertise:string[];orcid:string|null;scholarUrl:string|null;linkedInUrl:string|null;xUrl:string|null;website:string|null;isPublic:boolean;publicListingApproved:boolean}|null;
 photoUrl:string|null;publicProfileUrl:string|null;canViewLog:boolean;
 invitation:{id:string;expiresAt:string;usedAt:string|null;revokedAt:string|null}|null;
 sessions:Session[];security:{failedSignIns24h:number;lastSignIn:Session|null};
 counts:{status:string;count:number}[];publicationCount:number;totalReads?:number;breakdown:{type:string;status:string;count:number}[];publishedBreakdown:{type:string;count:number;reads:number|null}[];
 submissions:{id:string;title:string;code:string;type:string;status:string;updatedAt:string;submittedAt:string|null;reads:number|null}[];
 pagination:{page:number;pageCount:number;total:number};
 applications:{id:string;track:string;kind:string;status:string;submittedAt:string|null;attempt:number;decidedAt:string|null;decisionNote:string|null;decidedByName:string|null}[];
 gallery:{id:string;reference:string;title:string;status:string;submittedAt:string|null}[];
 reviews:{id:string;submissionId:string;code:string;title:string;status:string;assignedAt:string;acceptedAt:string|null;completedAt:string|null;recommendation:string|null;dueAt:string|null;reassignmentReason:string|null}[];
 history:{id:number;actionLabel:string;actorName:string|null;createdAt:string}[];
};
const pending=['submitted','desk_review','in_review','awaiting_approval','approved','revisions_requested','returned_formatting','minor_edits','editor_decision'];
const countryNames=new Intl.DisplayNames(['en'],{type:'region'});
const staffRoles=new Set(['editor','moderator','admin','super_admin']);
const accountStatus:Record<string,string>={active:'Active',invited:'Invited',suspended:'Deactivated',deactivated:'Deactivated',banned:'Banned',deleted:'Deleted',invite_revoked:'Invitation revoked',permanently_rejected:'Permanently rejected',temporarily_rejected:'Temporarily rejected'};
const plain=(value:string)=>value.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const applicationName=(track:string)=>track==='photographer'?'Photographer':track==='research'?'Research Writer':'Article Writer';
function place(session:Session){return [session.city,session.region,session.country?countryNames.of(session.country)||session.country:null].filter(Boolean).join(', ');}
function SessionSummary({session}:{session:Session}){return <><span className="block">{session.browser} · {session.os} · {session.device}</span><span className="block text-[13px] font-normal text-ink-500">Signed in {workspaceDate(session.createdAt)} · Last active {workspaceDate(session.lastSeenAt)}</span>{'ip' in session&&<span className="block text-[13px] font-normal text-ink-500">{session.ip||'IP unavailable'} · {place(session)||'Location unavailable'}</span>}</>;}
const dayKey=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(date);
const shortDay=(value:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',year:'numeric'}).format(new Date(value));
function recent(value:string){const date=new Date(value),time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit'}).format(date),now=Date.now();return dayKey(date)===dayKey(new Date(now))?'today, '+time:dayKey(date)===dayKey(new Date(now-86400000))?'yesterday, '+time:shortDay(value);}
const cardLink='inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 no-underline';
function Row({title,sub,end,children}:{title:ReactNode;sub:ReactNode;end:ReactNode;children?:ReactNode}){return <li className="py-3"><div className="flex flex-wrap items-center gap-3"><span className="min-w-0 flex-1"><span className="block font-semibold break-words">{title}</span><span className="block text-[13px] text-ink-500">{sub}</span></span>{end}</div>{children}</li>;}

export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{tab?:string;family?:string;status?:string;page?:string}>}){
 const actor=await requireWorkspaceUser('users.view'),{id}=await params,q=await searchParams,filters=new URLSearchParams();
 for(const key of ['family','status','page'] as const)if(q[key])filters.set(key,q[key]!);
 const data=await privateApi<Detail>('/admin/users/'+id+'?'+filters),p=data.profile,u=data.user;
 const revoked=u.displayStatus==='invite_revoked',invited=u.displayStatus==='invited',banned=u.status==='banned',deleted=!!u.deletedAt;
 const canManage=actor.id!==id&&accountRank(actor)>accountRank(u),may=(permission:string)=>actor.permissions.includes(permission as typeof actor.permissions[number]);
 const canEdit=canManage&&may('users.edit')&&!banned&&!deleted&&!revoked,canSessions=canManage&&!revoked&&(may('users.edit')||may('users.sessions'));
 const [topics,config]=await Promise.all([api.topics(),publicPlatformConfig()]),research=config.modules.research.enabled;
 const expertise=new Map(topics.flatMap(t=>[[t.slug,t.name],...t.subtopics.map(s=>[t.slug+'/'+s.slug,t.name+' / '+s.name])] as [string,string][]));
 const count=(states:string[])=>data.counts.filter(c=>states.includes(c.status)).reduce((n,c)=>n+c.count,0);
 const byType=(rows:{type:string;count:number}[])=>{const total=new Map<string,number>();for(const row of rows)total.set(row.type,(total.get(row.type)||0)+row.count);return [...total].map(([type,n])=>plain(type)+': '+n.toLocaleString()).join(', ')||'No items';};
 const families=(['articles','reports','research'] as const).filter(f=>may(f+'.view_all')&&(f!=='research'||research&&may('research.see_identities'))&&!may('research.review'));
 const submissions=data.submissions.filter(s=>research||contentFamily(s.type)!=='research'),reviews=research?data.reviews:[],gallery=data.gallery||[];
 const hasContent=families.length>0||gallery.length>0||reviews.length>0;
 const available=['overview',...hasContent?['content']:[],...data.applications.length?['applications']:[],...data.canViewLog?['activity']:[]];
 const asked=q.tab||(q.family||q.status||q.page?'content':'overview'),tab=available.includes(asked)?asked:'overview';
 const base='/admin/users/'+id,contentTotal=data.counts.filter(c=>c.status!=='draft').reduce((n,c)=>n+c.count,0)+gallery.length;
 const tabs=available.map(key=>({label:plain(key),href:key==='overview'?base:base+'?tab='+key,active:tab===key,count:key==='content'?contentTotal:key==='applications'?data.applications.length:undefined}));
 const pageHref=(page:number)=>{const next=new URLSearchParams(filters);next.set('tab','content');next.set('page',String(page));return base+'?'+next;};
 const displayStatus=deleted?'deleted':data.applications.some(a=>a.kind==='signup'&&a.status==='permanently_rejected')?'permanently_rejected':u.status==='active'&&data.applications.some(a=>a.kind==='signup'&&a.status==='temporarily_rejected')?'temporarily_rejected':u.displayStatus;
 const roles=[...u.platformRoles.map(r=>({name:r.name,staff:staffRoles.has(r.key)})),...u.roles.filter(r=>r!=='reader'&&!u.platformRoles.some(platform=>platform.key===r)).map(r=>({name:plain(r),staff:staffRoles.has(r)}))];
 const links=[['ORCID',p?.orcid?'https://orcid.org/'+p.orcid:null],['Google Scholar',p?.scholarUrl],['LinkedIn',p?.linkedInUrl],['X',p?.xUrl],['Website',p?.website]].filter((entry):entry is [string,string]=>!!entry[1]);
 const optional=([['First name',p?.firstName],['Last name',p?.lastName],['Department',p?.department],['Programme / degree',p?.programme],['Graduation status',p?.graduationStatus?plain(p.graduationStatus):null],['Graduation year',p?.graduationYear]] as [string,ReactNode][]).filter(([,value])=>!!value);
 const profile:[string,ReactNode][]=[
  ['Display name',p?.displayName||u.name],['Designation',p?.title||'Not provided'],['Institution',p?.affiliation||'Not provided'],['Expertise',p?.expertise.map(k=>expertise.get(k)||k).join(', ')||'Not provided'],
  ['Short bio',p?.bio||'Not provided'],['Links',links.length?<span className="flex flex-wrap justify-end gap-x-2 sm:justify-start">{links.map(([label,url])=><a key={label} href={url} target="_blank" rel="noopener noreferrer" className="text-brand-700">{label}<span className="sr-only"> (opens in a new tab)</span></a>)}</span>:'None'],
  ...optional,
  ['Public details',p?.isPublic?'Enabled, subject to account eligibility':'Hidden'],['Listing before first publication',p?.publicListingApproved?'Approved for eligible roles':'Not approved'],
  ['Author page',data.publicProfileUrl?<Link href={data.publicProfileUrl} className="font-semibold text-brand-700 underline break-all">{data.publicProfileUrl}</Link>:'Not published'],
 ];
 const tiles:[string,number,string][]=[['Live',data.publicationCount,byType(data.publishedBreakdown)],['Pending',count(pending),byType(data.breakdown.filter(b=>pending.includes(b.status)))],['Drafts',count(['draft']),byType(data.breakdown.filter(b=>b.status==='draft'))],...data.totalReads!==undefined?[['Reads',data.totalReads,byType(data.publishedBreakdown.map(b=>({type:b.type,count:b.reads||0})))] as [string,number,string]]:[]];
 const invitation=canManage&&!deleted&&(invited||revoked)&&may('users.create')?data.invitation:null;
 const statusCan={access:canManage&&!revoked&&!invited&&!banned&&may('users.deactivate'),ban:canManage&&!revoked&&may('users.ban'),remove:canManage&&may('users.soft_delete')};
 const statusOptions=data.counts.filter(c=>c.status!=='draft').map(c=>({label:STATUS_LABEL[c.status]||plain(c.status),params:{status:c.status}}));
 const timeline=data.history.map(h=>({t:h.actionLabel,d:workspaceDate(h.createdAt)+(h.actorName?' · '+h.actorName:''),s:'done' as const}));
 return <>
  <PageHead title="" crumbs={[{label:'Users',href:'/admin/users'},{label:u.name}]}/>
  <section className="-mt-3 rounded-[28px] bg-white p-5 shadow-soft sm:p-7" aria-labelledby="user-detail-title">
   <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
    <UserAvatar name={u.name} url={data.photoUrl} large/>
    <div className="min-w-0 flex-1">
     <div className="flex flex-wrap items-center gap-2"><h1 id="user-detail-title" className="m-0 font-serif text-[28px] font-semibold sm:text-[32px] wrap-break-word">{u.name}</h1><Status s={accountStatus[displayStatus]||plain(displayStatus)}/>{roles.map(r=><Tag key={r.name} tone={r.staff?'dark':'grey'}>{r.name}</Tag>)}</div>
     <p className="mt-1 text-[14px] wrap-break-word text-ink-500">{[u.email,[p?.title,p?.affiliation].filter(Boolean).join(', '),'Joined '+shortDay(u.createdAt),u.lastActiveAt?'Last active '+recent(u.lastActiveAt):'Never active'].filter(Boolean).join(' · ')}</p>
     {u.emailDeliveryIssue&&<p className="mt-2 rounded-xl bg-danger-50 px-3 py-2 text-[13px] text-danger-700">Email delivery paused: {u.emailDeliveryIssue==='hard_bounce'?'mailbox permanently rejected mail':u.emailDeliveryIssue==='complaint'?'recipient reported spam':'provider suppression'}. Review the provider record before restoring delivery.</p>}
    </div>
    {!deleted&&<UserHeroActions id={id} name={u.name} email={u.email} can={{roles:canManage&&!revoked&&!banned&&may('users.assign_roles'),reset:canEdit,email:canManage&&!revoked&&!banned&&may('users.change_email'),password:canEdit&&!invited&&u.status==='active'}}/>}
   </div>
  </section>
  <div className="mt-6"><PillTabs label="User details" items={tabs}/></div>
  <div className="mt-5">
   {tab==='overview'&&<div className="grid items-start gap-5 xl:grid-cols-3">
    <div className="min-w-0 space-y-5 xl:col-span-2">
     <div id="user-profile-edit" className="scroll-mt-24"><Card title="Profile" action={canEdit?<UserProfileEditor id={id} topics={topics} buttonClassName="cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-brand-700"/>:undefined}><KV cols={2} items={profile}/></Card></div>
     <Card title="Content" action={hasContent?<Link href={base+'?tab=content'} className={cardLink}>View all</Link>:undefined}><dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{tiles.map(([label,value,detail])=><div key={label} title={detail} className="rounded-2xl bg-canvas p-4"><dt className="text-[12.5px] text-ink-500">{label}</dt><dd className="m-0 font-serif text-[26px] font-semibold tabular-nums">{value.toLocaleString()}</dd></div>)}</dl></Card>
     <Card title="Account status" desc={deleted?'This record is in Deleted. Restoring it does not reactivate sign-in.':'Deactivate to stop sign-in but keep published work. Ban to block re-registration with this email.'}>
      {(u.statusChangedAt||u.statusReason||u.deletionReason)&&<KV cols={2} items={[...u.statusChangedAt?[['Status changed',workspaceDate(u.statusChangedAt)] as [string,ReactNode]]:[],...u.statusReason?[['Status reason',u.statusReason] as [string,ReactNode]]:[],...deleted?[['Deleted',workspaceDate(u.deletedAt)] as [string,ReactNode],['Deletion reason',u.deletionReason||'Not recorded'] as [string,ReactNode]]:[]]}/>}
      {banned&&<p className="mb-3 text-[14px] text-ink-600">This account is permanently restricted. {u.banRemovedCount} content item{u.banRemovedCount===1?' was':'s were'} removed. The original editorial records are retained privately.</p>}
      <div className="mt-1"><UserStatusActions id={id} name={u.name} email={u.email} version={u.statusVersion} published={data.publicationCount} suspended={u.status==='suspended'} status={u.status} removedCount={u.banRemovedCount} deletedAt={u.deletedAt} can={statusCan}/></div>
      {!Object.values(statusCan).some(Boolean)&&<p className="text-[14px] text-ink-500">{actor.id===id?'You cannot change the status of your own account.':'Your role cannot change the status of this account.'}</p>}
     </Card>
     {invitation&&<UserAccess id={id} name={u.name} canAssign={false} invitation={invitation}/>}
     {canManage&&!deleted&&may('users.edit')&&<UserAdminNotes id={id}/>}
    </div>
    <div className="min-w-0 space-y-5">
     <Card title="Security">
      <KV items={[['Email',u.emailVerifiedAt?'Verified '+workspaceDate(u.emailVerifiedAt):'Not verified'],['Two-factor',u.mfaEnabled?'On':'Off'],['Last sign-in',data.security.lastSignIn?workspaceDate(data.security.lastSignIn.createdAt)+(place(data.security.lastSignIn)?' · '+place(data.security.lastSignIn):''):'No sign-in recorded'],['Failed sign-ins',data.security.failedSignIns24h+' in last 24 hours']]}/>
      <details className="mt-3 border-t border-line pt-3"><summary className="cursor-pointer text-[14px] font-semibold text-brand-700">Active sessions ({data.sessions.length})</summary>
       {data.sessions.length?<ul role="list" className="divide-y divide-line">{data.sessions.map(s=><li key={s.id} className="py-3 text-[14px] font-medium"><SessionSummary session={s}/>{canSessions&&<div className="mt-2"><UserSessionRevoke userId={id} sessionId={s.id} label={s.browser+' on '+s.os}/></div>}</li>)}</ul>:<p className="mt-2 text-[14px] text-ink-500">No active sessions.</p>}
       <p className="mt-2 text-[12.5px] text-ink-500">Browser and device labels come from the connection header. Locations are approximate.</p>
      </details>
      {!deleted&&canSessions&&<UserAvailability id={id} name={u.name} status={u.status} version={u.statusVersion} canDeactivate={false} canSignOut bare/>}
     </Card>
     {data.canViewLog&&<Card title="Recent activity" action={<Link href={'/admin/activity-logs?user='+id} className={cardLink}>Activity logs<ArrowRight className="size-4" aria-hidden/></Link>}>{timeline.length?<Timeline steps={timeline.slice(0,4)}/>:<p className="text-[14px] text-ink-500">No activity recorded.</p>}</Card>}
    </div>
   </div>}
   {tab==='content'&&<div className="space-y-5">
    {families.length>0&&<>
     <ListFilters selects={[{key:'family',label:'Type',options:families.map(f=>({label:plain(f),params:{family:f}}))},...statusOptions.length?[{key:'status',label:'Status',options:statusOptions}]:[]]} count={data.pagination.total} noun="submissions"/>
     <Card><p className="mb-1 text-[13px] text-ink-500">Drafts are counted on the Overview tab. Their contents remain private.</p>{submissions.length?<ul role="list" className="divide-y divide-line">{submissions.map(s=><Row key={s.id} title={<Link href={'/admin/'+contentFamily(s.type)+'/'+s.id} className="text-ink-900 no-underline hover:text-brand-800">{s.title}</Link>} sub={s.code+' · '+plain(s.type)+' · Submitted '+workspaceDate(s.submittedAt)+(s.reads!==null?' · '+s.reads.toLocaleString()+' reads':'')} end={<StatusBadge status={s.status}/>}/>)}</ul>:<p className="py-6 text-center text-ink-500">No submissions match these filters.</p>}
      {data.pagination.pageCount>1&&<nav aria-label="Submission pages" className="mt-4 flex items-center justify-between gap-3 text-[13px] text-ink-500"><span>Page {data.pagination.page} of {data.pagination.pageCount}</span><span className="flex gap-2">{data.pagination.page>1&&<Link className="btn btn-outline" href={pageHref(data.pagination.page-1)}>Previous</Link>}{data.pagination.page<data.pagination.pageCount&&<Link className="btn btn-outline" href={pageHref(data.pagination.page+1)}>Next</Link>}</span></nav>}
     </Card></>}
    {gallery.length>0&&<Card title="Gallery contributions" action={<Link href={'/admin/gallery?status=all&photographer='+encodeURIComponent(id)} className={cardLink}>View all photographs</Link>}><ul role="list" className="divide-y divide-line">{gallery.map(photo=><Row key={photo.id} title={<Link href={'/admin/gallery/'+photo.id} className="text-ink-900 no-underline hover:text-brand-800">{photo.title}</Link>} sub={photo.reference+(photo.submittedAt?' · Submitted '+workspaceDate(photo.submittedAt):'')} end={<StatusBadge status={photo.status}/>}/>)}</ul></Card>}
    {reviews.length>0&&<Card title="Review assignments"><ul role="list" className="divide-y divide-line">{reviews.map(r=><Row key={r.id} title={<Link href={'/admin/research/'+r.submissionId} className="text-ink-900 no-underline hover:text-brand-800">{r.code}: {r.title}</Link>} sub={'Assigned '+workspaceDate(r.assignedAt)+' · Due '+workspaceDate(r.dueAt)+' · Completed '+workspaceDate(r.completedAt)+' · Recommendation: '+(r.recommendation?STATUS_LABEL[r.recommendation]||r.recommendation:'Not submitted')} end={<StatusBadge status={r.status}/>}>{r.reassignmentReason&&<p className="mt-2 text-[13px] text-danger-700">Reviewer unavailable. Review the assignment and arrange a replacement.</p>}</Row>)}</ul></Card>}
   </div>}
   {tab==='applications'&&<Card><ul role="list" className="divide-y divide-line">{data.applications.map(a=><Row key={a.id} title={<Link href={'/admin/applications/'+a.id} className="text-ink-900 no-underline hover:text-brand-800">{applicationName(a.track)} application{a.kind==='role_upgrade'?' · Additional role':''}</Link>} sub={'Attempt '+a.attempt+' · Submitted '+workspaceDate(a.submittedAt)+(a.decidedAt?' · Decision '+workspaceDate(a.decidedAt)+(a.decidedByName?' by '+a.decidedByName:''):'')} end={<StatusBadge status={a.status}/>}>{a.decisionNote&&<p className="mt-2 text-[14px] text-ink-600">{a.decisionNote}</p>}<UserApplicationSnapshot id={a.id}/></Row>)}</ul></Card>}
   {tab==='activity'&&<Card title="Account activity" action={<Link href={'/admin/activity-logs?user='+id} className={cardLink}>View full account activity<ArrowRight className="size-4" aria-hidden/></Link>}>{timeline.length?<Timeline steps={timeline}/>:<p className="text-[14px] text-ink-500">No activity recorded.</p>}</Card>}
  </div>
 </>;
}
