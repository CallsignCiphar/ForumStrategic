import '@/components/workspace/user-directory.css';
import {safeWorkspaceDateFilters} from '@/lib/workspace-date-filters';
import Link from 'next/link';
import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import { UserPlus } from 'lucide-react';
import { PageHead } from '@/components/workspace/WorkspaceKit';
import { btn } from '@/components/ui';
import {TableSelection,TableRowSelect,TableSelectAll} from '@/components/workspace/TableSelection';
import {TableFilters,TableViewFields} from '@/components/workspace/TableFilters';
import {TableViewControls} from '@/components/workspace/TableViewControls';
import {USER_DIRECTORY_VIEWS as views} from '../../../../../shared/user-directory-views';
import {UserDirectoryFilters} from '@/components/workspace/UserDirectoryFilters';
import {UserBulkActions} from '@/components/workspace/UserBulkActions';
import {UserProfileVisibility} from '@/components/workspace/UserProfileVisibility';
import {UserAvatar} from '@/components/workspace/UserAvatar';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {RoleBadge} from '@/components/workspace/RoleDetails';
import {accountRank} from '@/lib/roles';
import {api} from '@/lib/api';
import {workspaceDate,STATUS_LABEL} from '@/lib/workspace';
import {StatusBadge} from '@/components/workspace/StatusBadge';
import {UserActionsMenu} from '@/components/workspace/UserActionsMenu';
type User={deletedAt:string|null;id:string;name:string;email:string;status:string;displayStatus:string;invited:boolean;roles:string[];platformRoles:{id:string;name:string;rank:number;color?:string}[];createdAt:string;lastActiveAt:string|null;mfaEnabled:boolean;institution:string|null;designation:string|null;published:number;pending:number;statusChangedAt:string|null;statusReason:string|null;statusChangedByName:string|null;banRemovedCount:number;signupCountry?:string;photoUrl:string|null;isPublic:boolean;programme:string|null;graduationStatus:string|null;graduationYear:number|null;orcid:string|null;reviewWorkload?:{open:number;completed:number;overdue:number;average_days:number|null}};
type Result={users:User[];viewCounts?:Record<string,number>;roleOptions:{key:string;name:string}[];countries?:string[];total:number;page:number;pageCount:number};
const region=new Intl.DisplayNames(['en'],{type:'region'});
function UserDate({value}:{value:string|null}){if(!value)return <>—</>;const [day,...clock]=workspaceDate(value).split(', ');return <time className="user-directory-date" dateTime={value}><span>{day}</span>{' '}<span>{clock.join(', ')}</span></time>;}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const actor=await requireWorkspaceUser('users.view'),q=await searchParams,filters=new URLSearchParams();
 for(const [key,value] of Object.entries(q))if(value)for(const item of Array.isArray(value)?value:[value])if(item)filters.append(key,item);
 const dateFilters=safeWorkspaceDateFilters(filters,[['joinedFrom','joinedTo','Joined date'],['activeFrom','activeTo','Last active date']]);
 const [data,topics,config]=await Promise.all([
  privateApi<Result>('/admin/users?viewCounts=true&'+dateFilters.query),api.topics(),publicPlatformConfig(await headers()),
 ]);
 const visibleViews=config.modules.research.enabled?views:views.filter(([name])=>name!=='Research Writers'&&name!=='Reviewers');
 const value=(key:string)=>filters.get(key)||'',href=(n:number)=>{const p=new URLSearchParams(filters);p.set('page',String(n));return '/admin/users?'+p;};
 const selectedView=views.find(([,query])=>{const preset=new URLSearchParams(query);return ['role','status','access'].every(key=>JSON.stringify(filters.getAll(key).sort())===JSON.stringify(preset.getAll(key).sort()));});
 const rank=accountRank(actor),canIp=actor.permissions.includes('users.view_ip'),canReviews=actor.permissions.includes('research.assign')&&!actor.permissions.includes('research.review');
 const columns=[['user','User'],['roles','Roles'],['status','Status'],['institution','Institution / designation'],['published','Published'],['pending','Pending'],['joined','Joined'],['active','Last active'],...canIp?[['country','Signup country']]:[],...canReviews?[['reviews','Reviewer workload']]:[],['public','Public profile'],['education','Research education / ORCID'],['decision','Account decision'],['action','Actions']];
 return <>
  <PageHead title={selectedView?.[1]?selectedView[0]:'Users'} desc="Writers, reviewers, experts and staff" actions={
   actor.permissions.includes('users.create')&&<Link className={btn('primary','md','rounded-full')} href="/admin/users/new"><UserPlus className="size-4" aria-hidden/>Invite user</Link>
  }/>
{dateFilters.errors.length>0&&<p className="auth-error" role="alert">{dateFilters.errors.join(" ")} Correct the dates to apply this filter.</p>}  <nav className="mb-5 flex flex-wrap gap-2" aria-label="User views">{visibleViews.map(([name,query])=><Link key={name} href={'/admin/users'+(query?'?'+query:'')}
   className={btn(query===selectedView?.[1]?'primary':'secondary','md','rounded-full')} aria-current={query===selectedView?.[1]?'page':undefined}>{name}
   {data.viewCounts&&<span className="rounded-full bg-current/5 px-2 text-[12px] tabular-nums">{data.viewCounts[query]}</span>}
  </Link>)}</nav>

  <TableViewControls module="users" query={filters.toString()} permissions={actor.permissions} filters={<TableFilters module="users" query={filters.toString()} quick={{search:"Search users",selects:[{name:"status",label:"Status",options:["active","pending","returned","temporarily_rejected","invited","invite_revoked","deactivated","deleted","banned","permanently_rejected"].map(status=>[status,STATUS_LABEL[status]||status])}]}} live><UserDirectoryFilters>
   <TableViewFields query={filters.toString()}/>{value('access')==='staff'&&<input type="hidden" name="access" value="staff"/>}
   <label>Search users<input name="q" type="search" defaultValue={value('q')} placeholder="Name, email or username" maxLength={100}/></label>
   <label>Status<select name="status" defaultValue={value('status')}><option value="">All accounts</option>{['active','pending','returned','temporarily_rejected','invited','invite_revoked','deactivated','deleted','banned','permanently_rejected'].map(s=><option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
   <details className="user-role-filter" open={filters.has('role')}><summary>Roles{filters.getAll('role').length?' · '+filters.getAll('role').length+' selected':''}</summary><p className="small">Match any selected role. Leave all unchecked to include everyone.</p><fieldset><legend className="sr-only">Account roles</legend>{data.roleOptions.map(r=><label className="auth-check" key={r.key}><input type="checkbox" name="role" value={r.key} defaultChecked={filters.getAll('role').includes(r.key)}/>{r.name}</label>)}</fieldset></details>
   <label>Institution<input name="institution" defaultValue={value('institution')} maxLength={160}/></label>
   <label>Expertise<select name="expertise" defaultValue={value('expertise')}><option value="">All topics</option>{topics.flatMap(t=>[{slug:t.slug,name:t.name},...t.subtopics.map(s=>({slug:t.slug+'/'+s.slug,name:t.name+' / '+s.name}))]).map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
   {canIp&&<label>Signup country<select name="country" defaultValue={value('country')}><option value="">All countries</option>{[...new Set([...(data.countries||[]),...(value('country')?[value('country')]:[])])].sort().map(c=><option key={c} value={c}>{c==='ZZ'?'Not recorded':region.of(c)||c}</option>)}</select></label>}
   <label>Two-factor authentication<select name="mfa" defaultValue={value('mfa')}><option value="">Any</option><option value="yes">Enabled</option><option value="no">Not enabled</option></select></label>
   <label>Published work<select name="published" defaultValue={value('published')}><option value="">Any</option><option value="yes">Has published work</option><option value="no">No published work</option></select></label>
   {[["joinedFrom","Joined from"],["joinedTo","Joined until"],["activeFrom","Last active from"],["activeTo","Last active until"]].map(([key,label])=><label key={key}>{label}<input type="date" name={key} defaultValue={value(key)}/></label>)}<p className="small">Date filters use Pakistan Standard Time. Signup location is approximate and may be unavailable.</p>
  </UserDirectoryFilters></TableFilters>}><TableSelection module="users" query={filters.toString()} records={data.users.map(u=>({key:u.id,label:u.name}))} total={data.total} selectionHint="Select accounts to export or apply a reviewed action.">
   <UserBulkActions canDeactivate={actor.permissions.includes('users.deactivate')} canEmail={actor.permissions.includes('users.edit')} canAssign={actor.permissions.includes('users.assign_roles')} canDelete={actor.permissions.includes('users.soft_delete')}/>
   <div className="workspace-table-wrap user-directory-wrap" role="region" aria-label="User accounts" tabIndex={0}><table role="table" className="workspace-table user-accounts-table"><thead><tr><th scope="col" className="table-select-cell"><TableSelectAll/></th>{columns.map(([key,title])=><th key={key} scope="col" data-column={key}>{title}</th>)}</tr></thead><tbody>
    {data.users.map(u=>{const canManage=actor.id!==u.id&&rank>accountRank({roles:u.roles,platformRoles:u.platformRoles}),canEdit=canManage&&actor.permissions.includes('users.edit')&&u.status!=='banned'&&u.displayStatus!=='invite_revoked';return <tr key={u.id}>
     <td className="table-select-cell"><TableRowSelect recordKey={u.id} label={u.name}/></td>
     <td data-column="user"><div className="user-directory-identity"><UserAvatar name={u.name} url={u.photoUrl}/><div><Link href={'/admin/users/'+u.id}>{u.name}</Link><small>{u.email}</small><small>{u.mfaEnabled?'2FA enabled':'2FA not enabled'}</small></div></div></td>
     <td data-column="roles" data-label="Roles"><span className="role-badges">{u.platformRoles.map(r=><RoleBadge key={r.id} name={r.name} color={r.color}/>)}{u.roles.filter(r=>r!=='reader').map(r=><RoleBadge key={r} name={r.replaceAll('_',' ')} color="slate"/>)}{!u.platformRoles.length&&!u.roles.some(r=>r!=='reader')&&(u.displayStatus==='invite_revoked'?'—':'Applicant / reader')}</span></td>
     <td data-column="status" data-label="Status"><StatusBadge status={u.displayStatus}/></td><td data-column="institution" data-label="Institution / designation">{u.institution||'—'}<small>{u.designation}</small></td>
     <td data-column="published" data-label="Published">{u.published}</td><td data-column="pending" data-label="Pending">{u.pending}</td><td data-column="joined" data-label="Joined"><UserDate value={u.createdAt}/></td><td data-column="active" data-label="Last active"><UserDate value={u.lastActiveAt}/></td>
     {canIp&&<td data-column="country" data-label="Signup country">{u.signupCountry&&u.signupCountry!=='ZZ'?region.of(u.signupCountry)||u.signupCountry:'Not recorded'}</td>}
     {canReviews&&<td data-column="reviews" data-label="Reviewer workload">{u.reviewWorkload?<><strong>{u.reviewWorkload.open} open · {u.reviewWorkload.overdue} overdue</strong><small>{u.reviewWorkload.completed} completed</small><small>{u.reviewWorkload.average_days===null?'No completed turnaround':u.reviewWorkload.average_days+' days average'}</small></>:'—'}</td>}
     <td data-column="public" data-label="Public profile"><UserProfileVisibility id={u.id} name={u.name} visible={u.isPublic||false} canEdit={canEdit&&!u.invited}/></td>
     <td data-column="education" data-label="Education">{u.programme||'Not provided'}<small>{u.graduationStatus?.replaceAll('_',' ')}{u.graduationYear?' · '+u.graduationYear:''}</small>{u.orcid&&<small>ORCID {u.orcid}</small>}</td>
     <td data-column="decision" data-label="Account decision">{u.statusChangedAt?<>{workspaceDate(u.statusChangedAt)}<small>{u.statusChangedByName||'Staff member no longer available'}</small><small>{u.statusReason}</small>{u.status==='banned'&&<small>{u.banRemovedCount} items removed</small>}</>:'—'}</td>
     <td data-column="action"><UserActionsMenu canRemove={actor.permissions.includes('users.soft_delete')&&actor.id!==u.id&&accountRank(actor)>accountRank(u)} deleted={!!u.deletedAt} roleSignature={[...u.roles,...u.platformRoles.map(r=>r.id)].sort().join(',')} id={u.id} name={u.name} email={u.email} status={u.status} invited={u.invited} canInvite={canManage&&u.invited&&actor.permissions.includes('users.create')} canEdit={canEdit} canChangeEmail={canManage&&u.status!=='banned'&&u.displayStatus!=='invite_revoked'&&actor.permissions.includes('users.change_email')} canAssign={canManage&&u.displayStatus!=='invite_revoked'&&actor.permissions.includes('users.assign_roles')} canDeactivate={canManage&&u.displayStatus!=='invite_revoked'&&actor.permissions.includes('users.deactivate')} canBan={canManage&&u.displayStatus!=='invite_revoked'&&actor.permissions.includes('users.ban')}/></td>
    </tr>;})}
    {!data.users.length&&<tr><td colSpan={columns.length+1}><div className="workspace-empty">No users match these filters.</div></td></tr>}
   </tbody></table></div>
   <div className="workspace-pagination"><span>{data.total} account{data.total===1?'':'s'} · Page {data.page} of {data.pageCount}</span><div>{data.page>1&&<Link className="btn btn-outline" href={href(data.page-1)}>Previous</Link>}{data.page<data.pageCount&&<Link className="btn btn-outline" href={href(data.page+1)}>Next</Link>}</div></div>
  </TableSelection></TableViewControls>
 </>;
}
