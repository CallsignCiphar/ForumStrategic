import {safeWorkspaceDateFilters} from '@/lib/workspace-date-filters';
import Link from 'next/link';
import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {UserPlus} from 'lucide-react';
import {PageHead} from '@/components/workspace/WorkspaceKit';
import {btn} from '@/components/ui';
import {USER_DIRECTORY_VIEWS as views,userTabKey} from '../../../../../shared/user-directory-views';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {accountRank} from '@/lib/roles';
import {STATUS_LABEL} from '@/lib/workspace';
import {formatPakistanDateTime,formatShortDate} from '@/lib/format';
import {ListFilters} from '@/components/proto/ListFilters';
import {PillTabs} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {QueuedExport} from '@/components/workspace/QueuedExport';
import {UsersTable,type UserRow} from '@/components/workspace/users/UsersTable';

type User={deletedAt:string|null;id:string;name:string;email:string;status:string;displayStatus:string;invited:boolean;roles:string[];platformRoles:{id:string;key?:string;name:string;rank:number}[];createdAt:string;lastActiveAt:string|null;statusVersion:number;published:number;pending:number;photoUrl:string|null};
type Result={users:User[];viewCounts?:Record<string,number>;roleOptions:{key:string;name:string}[];total:number;page:number;pageCount:number};
const staffRoles=new Set(['editor','moderator','admin','super_admin']);
const researchViews=new Set(['Research Writers','Reviewers']);
const researchRoles=new Set(['research_writer','academic_reviewer','psf_reviewer','reviewer']);
/* Prototype tab order. Experts, revoked invitations and permanent rejections stay reachable through the filters. */
const tabNames=['All','Article Writers','Research Writers','Reviewers','Photographers','Staff and admins','Invited','Deactivated','Banned','Deleted'];
const statuses=['active','invited','deactivated','banned','invite_revoked','permanently_rejected'];
const day=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(date);
const plain=(key:string)=>key.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const actor=await requireWorkspaceUser('users.view'),q=await searchParams,filters=new URLSearchParams();
 for(const [key,value] of Object.entries(q))if(value)for(const item of Array.isArray(value)?value:[value])if(item)filters.append(key,item);
 const dateFilters=safeWorkspaceDateFilters(filters,[['joinedFrom','joinedTo','Joined date'],['activeFrom','activeTo','Last active date']]);
 const [data,config]=await Promise.all([privateApi<Result>('/admin/users?viewCounts=true&'+dateFilters.query),publicPlatformConfig(await headers())]);
 const research=config.modules.research.enabled,now=new Date(),today=day(now),yesterday=day(new Date(now.getTime()-86400000));
 const back=(days:number)=>day(new Date(now.getTime()-days*86400000));
 const query=new URLSearchParams(dateFilters.query);query.delete('page');query.delete('viewCounts');
 const tab=filters.get('tab')||'';
 const tabs=tabNames.filter(name=>research||!researchViews.has(name)).map(name=>{const view=views.find(v=>v[0]===name)!,key=userTabKey(name),p=new URLSearchParams(query);
  if(key)p.set('tab',key);else p.delete('tab');
  const s=p.toString();return {label:name,href:'/admin/users'+(s?'?'+s:''),active:tab===key,count:data.viewCounts?.[view[1]]};});
 const lastActive=(value:string|null)=>{if(!value)return 'Never';const d=day(new Date(value)),clock=formatPakistanDateTime(value).split(', ')[1];return d===today?'Today, '+clock:d===yesterday?'Yesterday':formatShortDate(value);};
 const rank=accountRank(actor),has=(p:Parameters<typeof actor.permissions.includes>[0])=>actor.permissions.includes(p);
 const rows:UserRow[]=data.users.map(u=>{
  const manage=actor.id!==u.id&&rank>accountRank({roles:u.roles,platformRoles:u.platformRoles}),revoked=u.displayStatus==='invite_revoked',banned=u.status==='banned',live=!u.deletedAt;
  const edit=live&&manage&&has('users.edit')&&!banned&&!revoked;
  const named=u.platformRoles.map(r=>({label:r.name,staff:r.rank>=2}));
  const legacy=u.roles.filter(r=>r!=='reader'&&!named.some(n=>n.label.toLowerCase()===plain(r).toLowerCase())).map(r=>({label:plain(r),staff:staffRoles.has(r)}));
  return {id:u.id,name:u.name,email:u.email,photoUrl:u.photoUrl,roles:[...named,...legacy],status:STATUS_LABEL[u.displayStatus]||plain(u.displayStatus),
   joined:formatShortDate(u.createdAt),joinedAt:u.createdAt,last:lastActive(u.lastActiveAt),lastAt:u.lastActiveAt?formatPakistanDateTime(u.lastActiveAt)+' PKT':null,
   items:u.published+u.pending,published:u.published,pending:u.pending,version:u.statusVersion,deletedAt:u.deletedAt,suspended:u.status==='suspended',
   can:{edit,roles:live&&manage&&!revoked&&!banned&&has('users.assign_roles'),email:live&&manage&&!banned&&!revoked&&has('users.change_email'),mfa:edit&&!u.invited,
    access:live&&manage&&!revoked&&!u.invited&&!banned&&has('users.deactivate'),remove:actor.id!==u.id&&rank>accountRank(u)&&has('users.soft_delete')}};
 });
 const roleOptions=data.roleOptions.filter(r=>!r.name.endsWith('(legacy)')&&(research||!researchRoles.has(r.key))).map(r=>({label:r.name,params:{role:r.key}}));
 return <>
  <PageHead title="Users" desc="Writers, reviewers, experts and staff" actions={<>
   <QueuedExport kind="USERS" query={query.toString()} total={data.total} disabled={!data.total} label="Export to Excel" className={btn('secondary','md','rounded-full')}/>
   {has('users.create')&&<Link className={btn('primary','md','rounded-full')} href="/admin/users/new"><UserPlus className="size-4" aria-hidden/>Invite user</Link>}
  </>}/>
  {dateFilters.errors.length>0&&<p className="auth-error" role="alert">{dateFilters.errors.join(' ')} Correct the dates to apply this filter.</p>}
  <PillTabs label="User views" items={tabs}/>
  <div className="mt-4"><ListFilters search={{placeholder:'Search name, email, username or ID',maxLength:100}} count={data.total} noun={data.total===1?'user':'users'}
   selects={[
    {key:'role',label:'Role',options:roleOptions},
    {key:'status',label:'Status',options:statuses.map(s=>({label:STATUS_LABEL[s]||plain(s),params:{status:s}}))},
    {key:'joined',label:'Joined',options:[{label:'Last 30 days',params:{joinedFrom:back(29)}},{label:'Last 12 months',params:{joinedFrom:back(364)}},{label:'Over a year ago',params:{joinedTo:back(365)}}]},
   ]}
   sorts={[{label:'Last active',params:{}},{label:'Joined',params:{sort:'joined'}},{label:'Name',params:{sort:'name'}}]}/></div>
  <UsersTable rows={rows} query={query.toString()} total={data.total} canExport bulk={{change_role:has('users.assign_roles'),email:has('users.edit'),deactivate:has('users.deactivate'),delete:has('users.soft_delete')}}/>
  <Pagination path="/admin/users" query={query.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={rows.length} pageSize={Number(filters.get('pageSize'))||25}/>
 </>;
}
