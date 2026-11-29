import {UserRemoval} from '@/components/workspace/UserRemoval';
import {UserEmailChange} from '@/components/workspace/UserEmailChange';
import Link from 'next/link';
import { Mail, ShieldOff, UserCog } from 'lucide-react';
import { PageHead } from '@/components/workspace/WorkspaceKit';
import { btn } from '@/components/ui';
import {RoleBadge} from '@/components/workspace/RoleDetails';
import {UserProfileEditor} from '@/components/workspace/UserProfileEditor';
import {UserPasswordReset} from '@/components/workspace/UserPasswordReset';
import {UserSecurityReset} from '@/components/workspace/UserSecurityReset';
import {UserAdminNotes} from '@/components/workspace/UserAdminNotes';
import {UserAvatar} from '@/components/workspace/UserAvatar';
import {UserApplicationSnapshot} from '@/components/workspace/UserApplicationSnapshot';
import {UserSessionRevoke} from '@/components/workspace/UserSessionRevoke';
import {UserBan} from '@/components/workspace/UserBan';
import {UserAccess} from '@/components/workspace/UserAccess';
import {UserAvailability} from '@/components/workspace/UserAvailability';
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
function SessionSummary({session}:{session:Session}){return <><strong>{session.browser} · {session.os} · {session.device}</strong><small>Signed in {workspaceDate(session.createdAt)} · Last active {workspaceDate(session.lastSeenAt)}</small>{'ip' in session&&<small>{session.ip||'IP unavailable'} · {[session.city,session.region,session.country?countryNames.of(session.country)||session.country:null].filter(Boolean).join(', ')||'Location unavailable'}</small>}</>;}
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{family?:string;status?:string;page?:string}>}){
 const actor=await requireWorkspaceUser('users.view'),{id}=await params,q=await searchParams,filters=new URLSearchParams();
 for(const [key,value] of Object.entries(q))if(value)filters.set(key,value);
 const data=await privateApi<Detail>('/admin/users/'+id+'?'+filters),p=data.profile;
 const revoked=data.user.displayStatus==='invite_revoked';
 const canManage=actor.id!==id&&accountRank(actor)>accountRank(data.user),canEdit=canManage&&actor.permissions.includes('users.edit')&&data.user.status!=='banned'&&!data.user.deletedAt&&!revoked,canSessions=canManage&&!revoked&&(actor.permissions.includes('users.edit')||actor.permissions.includes('users.sessions'));
 const [topics,config]=await Promise.all([api.topics(),publicPlatformConfig()]),research=config.modules.research.enabled;
 const expertise=new Map(topics.flatMap(t=>[[t.slug,t.name],...t.subtopics.map(s=>[t.slug+'/'+s.slug,t.name+' / '+s.name])] as [string,string][]));
 const count=(states:string[])=>data.counts.filter(c=>states.includes(c.status)).reduce((n,c)=>n+c.count,0);
 const href=(family:string,page=1)=>{const sp=new URLSearchParams(filters);if(family)sp.set('family',family);else sp.delete('family');sp.set('page',String(page));return '/admin/users/'+id+'?'+sp+'#user-submissions';};
 const families=['articles','reports','research'].filter(f=>actor.permissions.includes(f+'.view_all')&&(f!=='research'||research&&actor.permissions.includes('research.see_identities'))&&!actor.permissions.includes('research.review'));
 const stats=[{label:'Published',value:data.publicationCount,breakdown:data.publishedBreakdown.map(b=>[b.type,b.count] as const)},{label:'Pending',value:count(pending),breakdown:data.breakdown.filter(b=>pending.includes(b.status)).map(b=>[b.type,b.count] as const)},{label:'Rejected',value:count(['rejected']),breakdown:data.breakdown.filter(b=>b.status==='rejected').map(b=>[b.type,b.count] as const)},{label:'Drafts',value:count(['draft']),breakdown:data.breakdown.filter(b=>b.status==='draft').map(b=>[b.type,b.count] as const)},...data.totalReads!==undefined?[{label:'Total reads',value:data.totalReads,breakdown:data.publishedBreakdown.map(b=>[b.type,b.reads||0] as const)}]:[]];
 const invited=data.user.displayStatus==='invited';
 const displayStatus=data.user.deletedAt?'deleted':data.applications.some(a=>a.kind==='signup'&&a.status==='permanently_rejected')?'permanently_rejected':data.user.status==='active'&&data.applications.some(a=>a.kind==='signup'&&a.status==='temporarily_rejected')?'temporarily_rejected':data.user.displayStatus;
 return <>
  <PageHead title="" crumbs={[{label:'Users',href:'/admin/users'},{label:data.user.name}]}/>
  <section className="-mt-3 mb-6 rounded-[28px] bg-white p-5 shadow-soft sm:p-7" aria-labelledby="user-detail-title">
   <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
    <UserAvatar name={data.user.name} url={data.photoUrl} large/>
    <div className="min-w-0 flex-1">
     <div className="flex flex-wrap items-center gap-2"><h1 id="user-detail-title" className="m-0 font-serif text-[28px] font-semibold sm:text-[32px]">{data.user.name}</h1><StatusBadge status={displayStatus}/></div>
     <div className="role-badges">{data.user.platformRoles.map(r=><RoleBadge key={r.id} name={r.name} color={r.color}/>)}{data.user.roles.filter(r=>r!=='reader').map(r=><RoleBadge key={r} name={r.replaceAll('_',' ')} color="slate"/>)}</div>
     <p className="mt-2 text-[14px] wrap-break-word text-ink-500">{data.user.email} <span className="workspace-badge">{data.user.emailVerifiedAt?'Verified':'Not verified'}</span>{p?.title&&<> · {p.title}</>}{p?.affiliation&&<> · {p.affiliation}</>}</p>
     <p className="mt-1 text-[13px] text-ink-500">Joined {workspaceDate(data.user.createdAt)} · Last active {workspaceDate(data.user.lastActiveAt)}{p?.slug&&<> · @{p.slug}</>}</p>
     {data.user.emailDeliveryIssue&&<p className="workspace-feedback">Email delivery paused: {data.user.emailDeliveryIssue==='hard_bounce'?'mailbox permanently rejected mail':data.user.emailDeliveryIssue==='complaint'?'recipient reported spam':'provider suppression'}. Review the provider record before restoring delivery.</p>}
    </div>
    {!data.user.deletedAt&&<nav className="flex flex-wrap gap-2 lg:max-w-1/2" aria-label="Account actions">
     {canManage&&!revoked&&data.user.status!=='banned'&&actor.permissions.includes('users.assign_roles')&&<Link className={btn('primary','md','rounded-full')} href="#user-roles"><UserCog className="size-4" aria-hidden/>Edit roles</Link>}
     {canEdit&&<>
      <Link className={btn('secondary','md','rounded-full')} href="#user-security-reset"><ShieldOff className="size-4" aria-hidden/>Reset 2FA</Link>
      <Link className={btn('secondary','md','rounded-full')} href="#user-profile-edit">Edit profile</Link>
     </>}
     {canManage&&!revoked&&data.user.status!=='banned'&&actor.permissions.includes('users.change_email')&&<Link className={btn('secondary','md','rounded-full')} href="#user-email-change"><Mail className="size-4" aria-hidden/>Change email</Link>}
     {data.publicProfileUrl&&<Link className={btn('secondary','md','rounded-full')} href={data.publicProfileUrl}>View public profile</Link>}
     {canManage&&!revoked&&!invited&&data.user.status!=='banned'&&actor.permissions.includes('users.deactivate')&&<Link className={btn('secondary','md','rounded-full')} href="#user-access">{data.user.status==='suspended'?'Reactivate':'Deactivate'}</Link>}
     {canManage&&!revoked&&data.user.status!=='banned'&&actor.permissions.includes('users.ban')&&<Link className={btn('secondary','md','rounded-full')} href="#user-ban">Review ban</Link>}
    </nav>}
   </div>
  </section>
  <nav aria-label="User details" className="mb-5 flex flex-wrap gap-2">
   <Link href="#user-overview" className={btn('secondary','md','rounded-full')}>Overview</Link>
   {families.length>0&&<Link href="#user-submissions" className={btn('secondary','md','rounded-full')}>Content</Link>}
   {data.applications.length>0&&<Link href="#user-applications" className={btn('secondary','md','rounded-full')}>Applications</Link>}
   {data.gallery?.length>0&&<Link href="#user-gallery" className={btn('secondary','md','rounded-full')}>Gallery</Link>}
   {data.canViewLog&&<Link href="#user-activity" className={btn('secondary','md','rounded-full')}>Activity</Link>}
  </nav>

  <div id="user-overview" className="user-detail-stats scroll-mt-24">{stats.map(s=>{const byType=new Map<string,number>();for(const [type,n] of s.breakdown)byType.set(type,(byType.get(type)||0)+n);return <section key={s.label}><h2>{s.label}</h2><strong>{s.value.toLocaleString()}</strong><details><summary>By type</summary>{byType.size?<dl>{[...byType].map(([type,n])=><div key={type}><dt>{type[0].toUpperCase()+type.slice(1)}</dt><dd>{n.toLocaleString()}</dd></div>)}</dl>:<p>No items.</p>}</details></section>;})}</div>
  <section className="workspace-panel user-record-section"><h2>Account</h2><dl className="workspace-record"><div><dt>Joined</dt><dd>{workspaceDate(data.user.createdAt)}</dd></div><div><dt>Last active</dt><dd>{workspaceDate(data.user.lastActiveAt)}</dd></div>{data.user.statusChangedAt&&<div><dt>Status changed</dt><dd>{workspaceDate(data.user.statusChangedAt)}</dd></div>}{data.user.statusReason&&<div><dt>Status reason</dt><dd>{data.user.statusReason}</dd></div>}</dl></section>
  {p&&<section className="workspace-panel user-record-section"><h2>Professional profile</h2><dl className="workspace-record">{[['First name',p.firstName],['Last name',p.lastName],['Display name',p.displayName],['Designation',p.title],['Institution',p.affiliation],['Department',p.department],['Programme / degree',p.programme],['Graduation status',p.graduationStatus?.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())],['Graduation year',p.graduationYear],['Biography',p.bio],['Expertise',p.expertise.map(k=>expertise.get(k)||k).join(', ')],['Public details',p.isPublic?'Enabled, subject to account eligibility':'Hidden'],['Listing before first publication',p.publicListingApproved?'Approved for eligible roles':'Not approved']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'Not provided'}</dd></div>)}{[['ORCID',p.orcid?'https://orcid.org/'+p.orcid:null],['Google Scholar',p.scholarUrl],['LinkedIn',p.linkedInUrl],['X',p.xUrl],['Website',p.website]].filter((entry):entry is [string,string]=>!!entry[1]).map(([label,url])=><div key={label}><dt>{label}</dt><dd><a href={url} target="_blank" rel="noopener noreferrer">{url}<span className="sr-only"> (opens in a new tab)</span></a></dd></div>)}</dl></section>}
  {data.applications.length>0&&<section id="user-applications" className="workspace-panel user-record-section scroll-mt-24"><h2>Contributor applications</h2><ul className="workspace-user-activity" role="list">{data.applications.map(a=><li key={a.id}><Link href={'/admin/applications/'+a.id}>{a.track==='photographer'?'Photographer':a.track==='research'?'Research Writer':'Article Writer'}{a.kind==='role_upgrade'?' · Additional role':''}</Link><StatusBadge status={a.status}/><small>Attempt {a.attempt} · Submitted {workspaceDate(a.submittedAt)}</small>{a.decidedAt&&<small>Decision {workspaceDate(a.decidedAt)}{a.decidedByName?' · '+a.decidedByName:''}</small>}{a.decisionNote&&<p>{a.decisionNote}</p>}<UserApplicationSnapshot id={a.id}/></li>)}</ul></section>}
  {canEdit&&<UserProfileEditor id={id} topics={topics}/>}
  <UserAccess id={id} name={data.user.name} canAssign={canManage&&!revoked&&data.user.status!=='banned'&&!data.user.deletedAt&&actor.permissions.includes('users.assign_roles')} invitation={canManage&&!data.user.deletedAt&&(invited||revoked)&&actor.permissions.includes('users.create')?data.invitation:null}/>
  {!data.user.deletedAt&&<UserAvailability id={id} name={data.user.name} status={data.user.status} version={data.user.statusVersion} canDeactivate={canManage&&!revoked&&!invited&&actor.permissions.includes('users.deactivate')} canSignOut={canSessions}/>}
  {canManage&&!revoked&&!data.user.deletedAt&&actor.permissions.includes('users.ban')&&<UserBan id={id} name={data.user.name} email={data.user.email} status={data.user.status} removedCount={data.user.banRemovedCount}/>}
  {canManage&&!revoked&&data.user.status!=='banned'&&!data.user.deletedAt&&actor.permissions.includes('users.change_email')&&<UserEmailChange id={id} email={data.user.email}/>}
  {canEdit&&!invited&&data.user.status==='active'&&<UserPasswordReset id={id} email={data.user.email}/>}
  {canEdit&&<UserSecurityReset id={id} email={data.user.email}/>}
  <section className="workspace-panel user-record-section"><h2 id="user-security-heading" tabIndex={-1}>Security and sessions</h2><dl className="workspace-record"><div><dt>Two-factor authentication</dt><dd>{data.user.mfaEnabled?'Enabled':'Not enabled'}</dd></div><div><dt>Failed sign-ins in 24 hours</dt><dd>{data.security.failedSignIns24h}</dd></div><div><dt>Last sign-in</dt><dd>{data.security.lastSignIn?<SessionSummary session={data.security.lastSignIn}/>:"No sign-in recorded"}</dd></div></dl><h3>Active sessions</h3>{data.sessions.length?<ul className="workspace-user-activity user-sessions" role="list">{data.sessions.map(s=><li key={s.id}><div><SessionSummary session={s}/></div>{canSessions&&<UserSessionRevoke userId={id} sessionId={s.id} label={s.browser+' on '+s.os}/>}</li>)}</ul>:<p>No active sessions.</p>}<p className="small">Browser and device labels come from the connection header. Locations are approximate.</p></section>
  {families.length>0&&<section className="workspace-panel user-record-section" id="user-submissions"><h2>Submissions</h2><p>Drafts are counted above; their contents remain private.</p><nav className="workspace-user-views" aria-label="User submission types">{['',...families].map(f=><Link key={f} href={href(f)} aria-current={(q.family||'')===f?'page':undefined}>{f?f[0].toUpperCase()+f.slice(1):'All'}</Link>)}</nav><form className="workspace-filters"><input type="hidden" name="family" value={q.family||''}/><label>Status<select name="status" defaultValue={q.status||''}><option value="">All statuses</option>{data.counts.filter(c=>c.status!=='draft').map(c=><option key={c.status} value={c.status}>{STATUS_LABEL[c.status]||c.status}</option>)}</select></label><button className="btn btn-outline">Apply filter</button></form>{data.submissions.some(s=>research||contentFamily(s.type)!=='research')?<ul className="workspace-user-activity" role="list">{data.submissions.filter(s=>research||contentFamily(s.type)!=='research').map(s=><li key={s.id}><Link href={'/admin/'+contentFamily(s.type)+'/'+s.id}>{s.title}</Link><StatusBadge status={s.status}/><small>{s.code} · {s.type} · Submitted {workspaceDate(s.submittedAt)}{s.reads!==null?' · '+s.reads.toLocaleString()+' reads':''}</small></li>)}</ul>:<p>No submissions in this view.</p>}<div className="workspace-pagination"><span>{data.pagination.total} item{data.pagination.total===1?'':'s'}</span><div>{data.pagination.page>1&&<Link className="btn btn-outline" href={href(q.family||'',data.pagination.page-1)}>Previous</Link>}{data.pagination.page<data.pagination.pageCount&&<Link className="btn btn-outline" href={href(q.family||'',data.pagination.page+1)}>Next</Link>}</div></div></section>}
  {data.gallery?.length>0&&<section className="workspace-panel user-record-section scroll-mt-24" id="user-gallery"><h2>Gallery contributions</h2><ul className="workspace-user-activity" role="list">{data.gallery.map(photo=><li key={photo.id}><Link href={'/admin/gallery/'+photo.id}>{photo.title}</Link><StatusBadge status={photo.status}/><small>{photo.reference}{photo.submittedAt&&' · Submitted '+workspaceDate(photo.submittedAt)}</small></li>)}</ul><Link className="text-link" href={'/admin/gallery?status=all&photographer='+encodeURIComponent(id)}>View all photographs</Link></section>}
  {research&&data.reviews.length>0&&<section className="workspace-panel user-record-section"><h2>Review assignments</h2><ul className="workspace-user-activity" role="list">{data.reviews.map(r=><li key={r.id}><Link href={'/admin/research/'+r.submissionId}>{r.code}: {r.title}</Link><StatusBadge status={r.status}/><small>Assigned {workspaceDate(r.assignedAt)} · Due {workspaceDate(r.dueAt)}</small><small>Completed {workspaceDate(r.completedAt)} · Recommendation: {r.recommendation?STATUS_LABEL[r.recommendation]||r.recommendation:'Not submitted'}</small>{r.reassignmentReason&&<p className="auth-error">Reviewer unavailable. Review the assignment and arrange a replacement.</p>}</li>)}</ul></section>}
  {data.canViewLog&&<section id="user-activity" className="workspace-panel user-record-section scroll-mt-24"><h2>Recent account activity</h2><Link className="text-link" href={'/admin/activity-logs?user='+id}>View full account activity</Link>{data.history.length?<ol className="workspace-user-activity">{data.history.map(h=><li key={h.id}>{h.actionLabel}<small>{workspaceDate(h.createdAt)}{h.actorName?' · '+h.actorName:''}</small></li>)}</ol>:<p>No activity recorded.</p>}</section>}
  {canManage&&actor.permissions.includes('users.soft_delete')&&<UserRemoval id={id} name={data.user.name} email={data.user.email} version={data.user.statusVersion} deletedAt={data.user.deletedAt}/>}
  {canManage&&!data.user.deletedAt&&actor.permissions.includes('users.edit')&&<UserAdminNotes id={id}/>}
 </>;
}
