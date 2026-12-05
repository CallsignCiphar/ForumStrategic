import {USER_DIRECTORY_VIEWS,userTabKey} from '../../../shared/user-directory-views';
import {freshAdmin} from './admin-overview';
import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {and,desc,isNull,eq,ilike,inArray,or,sql,type SQL} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {accountIsAvailable,revokedInvitationSql} from './account-state';
import {bad,forbidden} from './http';
import {requireUser} from './session';
import {ADMIN_PERMISSIONS,legacyPlatformPermissions,isRetiredSystemRole} from './platform-permissions';
import {visibleUserSubmissions,userPublicationCount} from './user-directory';
export const signupCountrySql=(id:SQL)=>sql<string>`coalesce((select a.signup_context->>'country' from contributor_applications a where a.user_id=${id} and a.kind='signup' order by a.created_at,a.id limit 1),'ZZ')`;
export const applicationStatusSql=(id:SQL)=>sql<string|null>`(select a.status::text from contributor_applications a where a.user_id=${id} and a.kind='signup' order by a.created_at desc,a.id desc limit 1)`;
export const lastActiveSql=(id:SQL)=>sql<Date|null>`(select max(s.last_seen_at) from sessions s where s.user_id=${id})`;
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Choose a valid date.');
const querySchema=z.object({q:z.string().trim().max(100).default(''),status:z.enum(['','active','pending','returned','temporarily_rejected','invited','invite_revoked','deactivated','suspended','banned','deleted','permanently_rejected']).default(''),access:z.enum(['','staff']).default(''),institution:z.string().trim().max(160).default(''),expertise:z.string().max(200).default(''),mfa:z.enum(['','yes','no']).default(''),published:z.enum(['','yes','no']).default(''),country:z.string().regex(/^(?:[A-Z]{2})?$/).default(''),joinedFrom:day.optional(),joinedTo:day.optional(),activeFrom:day.optional(),activeTo:day.optional(),tab:z.string().max(40).refine(v=>USER_DIRECTORY_VIEWS.some(([name])=>userTabKey(name)===v),'Choose a listed view.').default(''),sort:z.enum(['','active','joined','name']).default(''),page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:TablePageSize,role:z.array(z.string().min(1).max(100)).max(10).default([])}).strict();
const legacyDirectoryRoles=['contributor','reviewer','editor','moderator','admin','super_admin'];
function viewCondition(status:string,roles:string[],access:string,deleted=status==='deleted'){
 const conditions:SQL[]=[deleted?sql`${schema.users.deletedAt} is not null`:isNull(schema.users.deletedAt)];
 const application=applicationStatusSql(sql`${schema.users.id}`);
 const revoked=revokedInvitationSql(sql`${schema.users.id}`);
 if(status==='active')conditions.push(or(eq(schema.users.status,'active'),and(eq(schema.users.status,'suspended'),sql`${schema.users.suspendedUntil} <= now()`))!,sql`${schema.users.passwordHash} <> '!invited'`,sql`coalesce(${application},'approved') not in('pending','info_requested','returned','temporarily_rejected','permanently_rejected')`);
 if(status==='deactivated')conditions.push(eq(schema.users.status,'suspended'),sql`(${schema.users.suspendedUntil} is null or ${schema.users.suspendedUntil} > now())`);
 if(status==='suspended'||status==='banned')conditions.push(eq(schema.users.status,status));
 if(status==='invited')conditions.push(eq(schema.users.passwordHash,'!invited'),eq(schema.users.status,'active'),sql`not ${revoked}`);
 if(status==='invite_revoked')conditions.push(eq(schema.users.passwordHash,'!invited'),revoked);
 if(['pending','returned','temporarily_rejected','permanently_rejected'].includes(status))conditions.push(status==='pending'?sql`${application} in('pending','info_requested')`:sql`${application}=${status}`);
 if(roles.length){
  const legacy=roles.filter(key=>legacyDirectoryRoles.includes(key));
  conditions.push(sql`(exists(
   select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id
   where g.user_id=${schema.users.id} and r.key = any(array[${sql.join(roles.map(key=>sql`${key}`),sql`, `)}]::text[])
  ) or exists(
   select 1 from user_roles r where r.user_id=${schema.users.id}
   and r.role::text = any(array[${sql.join(legacy.map(key=>sql`${key}`),sql`, `)}]::text[])
  ))`);
 }
 if(access==='staff'){
  const legacy=legacyDirectoryRoles.filter(key=>legacyPlatformPermissions([key]).some(permission=>ADMIN_PERMISSIONS.has(permission)));
  conditions.push(sql`(exists(
   select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id
   where g.user_id=${schema.users.id} and r.permissions && array[${sql.join([...ADMIN_PERMISSIONS].map(permission=>sql`${permission}`),sql`, `)}]::text[]
  ) or exists(
   select 1 from user_roles r where r.user_id=${schema.users.id}
   and r.role::text = any(array[${sql.join(legacy.map(key=>sql`${key}`),sql`, `)}]::text[])
  ))`);
 }
 return and(...conditions)!;
}
const directoryCounts=Object.fromEntries(USER_DIRECTORY_VIEWS.map(([,query],index)=>{
 const preset=new URLSearchParams(query),condition=viewCondition(preset.get('status')||'',preset.getAll('role'),preset.get('access')||'');
 return ['view'+index,sql<number>`count(*) filter(where ${condition})::int`];
}));

export async function userDirectory(req:Request,exportAll=false){
 const actor=await requireUser(req,'users.view'),sp=new URL(req.url).searchParams,raw:Record<string,unknown>={};
 for(const [key,value] of sp){if(['columns','view','viewCounts'].includes(key)||key==='role'||!value)continue;raw[key]=value;}
 const q=querySchema.parse({...raw,role:sp.getAll('role').filter(Boolean)}),tab=new URLSearchParams(USER_DIRECTORY_VIEWS.find(([name])=>userTabKey(name)===q.tab)?.[1]||''),deleted=q.status==='deleted'||tab.get('status')==='deleted',conds:SQL[]=[viewCondition(q.status,q.role,q.access,deleted)];
 if(q.tab)conds.push(viewCondition(tab.get('status')||'',tab.getAll('role'),tab.get('access')||'',deleted));
 if(q.country&&!actor.permissions.has('users.view_ip'))throw forbidden();
 for(const [from,to] of [[q.joinedFrom,q.joinedTo],[q.activeFrom,q.activeTo]])if(from&&to&&from>to)throw bad('The end date must not precede the start date.');
 const term=(v:string)=>'%'+v.replace(/[%_\\]/g,'\\$&')+'%';
 if(q.q)conds.push(or(ilike(schema.users.email,term(q.q)),ilike(schema.users.name,term(q.q)),ilike(schema.profiles.slug,term(q.q)),sql`${schema.users.id}::text ilike ${term(q.q)}`)!);
 if(q.institution)conds.push(ilike(schema.profiles.affiliation,term(q.institution)));
 if(q.expertise)conds.push(sql`${q.expertise} = any(${schema.profiles.expertise})`);
 if(q.mfa)conds.push(eq(schema.users.mfaEnabled,q.mfa==='yes'));
 for(const [value,column,end] of [[q.joinedFrom,schema.users.createdAt,false],[q.joinedTo,schema.users.createdAt,true],[q.activeFrom,lastActiveSql(sql`${schema.users.id}`),false],[q.activeTo,lastActiveSql(sql`${schema.users.id}`),true]] as const)if(value){const d=new Date(value+(end?'T23:59:59.999+05:00':'T00:00:00+05:00'));conds.push(end?sql`${column} <= ${d}`:sql`${column} >= ${d}`);}
 if(q.published){const found=sql`${userPublicationCount(sql`${schema.users.id}`)}>0`;conds.push(q.published==='yes'?found:sql`not ${found}`);}
 if(q.country)conds.push(sql`${signupCountrySql(sql`${schema.users.id}`)}=${q.country}`);
 const where=and(...conds),pageSize=exportAll?LIST_EXPORT_ROW_LIMIT+1:q.pageSize;
 const [total]=await db.select({n:sql<number>`count(*)::int`}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(where),pageCount=Math.max(1,Math.ceil(total.n/pageSize)),page=Math.min(pageCount,q.page);
 const invitationRevoked=revokedInvitationSql(sql`${schema.users.id}`);
 const rows=await db.select({id:schema.users.id,email:schema.users.email,name:schema.users.name,status:schema.users.status,deletedAt:schema.users.deletedAt,applicationStatus:applicationStatusSql(sql`${schema.users.id}`),statusVersion:schema.users.statusVersion,statusChangedAt:schema.users.statusChangedAt,statusReason:schema.users.statusReason,banRemovedCount:schema.users.banRemovedCount,suspendedUntil:schema.users.suspendedUntil,emailVerifiedAt:schema.users.emailVerifiedAt,mfaEnabled:schema.users.mfaEnabled,lastLoginAt:schema.users.lastLoginAt,lastActiveAt:lastActiveSql(sql`${schema.users.id}`),createdAt:schema.users.createdAt,lockedUntil:schema.users.lockedUntil,institution:schema.profiles.affiliation,designation:schema.profiles.title,programme:schema.profiles.programme,graduationStatus:schema.profiles.graduationStatus,graduationYear:schema.profiles.graduationYear,orcid:schema.profiles.orcid,isPublic:schema.profiles.isPublic,publicListingApproved:schema.profiles.publicListingApproved,slug:schema.profiles.slug,photoId:schema.profiles.photoId,signupCountry:actor.permissions.has('users.view_ip')?signupCountrySql(sql`${schema.users.id}`):sql<string|null>`null`,statusChangedByName:sql<string|null>`(select changer.name from users changer where changer.id=${schema.users.statusChangedBy})`,invited:sql<boolean>`${schema.users.status} = 'active' AND ${schema.users.passwordHash} = '!invited' AND NOT ${invitationRevoked}`,inviteRevoked:sql<boolean>`${schema.users.passwordHash} = '!invited' AND ${invitationRevoked}`}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(where).orderBy(...q.sort==='name'?[sql`lower(${schema.users.name})`]:q.sort==='joined'?[desc(schema.users.createdAt)]:[sql`${lastActiveSql(sql`${schema.users.id}`)} desc nulls last`,desc(schema.users.createdAt)],schema.users.id).limit(pageSize).offset((page-1)*pageSize);
 const ids=rows.map(r=>r.id),roles=ids.length?await db.select().from(schema.userRoles).where(inArray(schema.userRoles.userId,ids)):[];
 const grants=ids.length?await db.select({userId:schema.platformRoleGrants.userId,id:schema.platformRoles.id,key:schema.platformRoles.key,name:schema.platformRoles.name,color:schema.platformRoles.color,rank:schema.platformRoles.rank}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(inArray(schema.platformRoleGrants.userId,ids)):[];
 const counts=ids.length?await db.select({userId:schema.submissions.authorId,status:schema.submissions.status,n:sql<number>`count(*)::int`}).from(schema.submissions).where(and(inArray(schema.submissions.authorId,ids),visibleUserSubmissions(actor))).groupBy(schema.submissions.authorId,schema.submissions.status):[];
 const published=ids.length?await db.select({userId:schema.users.id,n:userPublicationCount(sql`${schema.users.id}`)}).from(schema.users).where(inArray(schema.users.id,ids)):[];
 const workloads=ids.length&&actor.permissions.has('research.assign')&&!actor.permissions.has('research.review')?(await db.execute<{user_id:string;open:number;completed:number;overdue:number;average_days:number|null}>(sql`select r.reviewer_id user_id,count(*) filter(where r.status in('invited','accepted') and r.version=s.current_version and s.status in('submitted','desk_review','in_review'))::int open,count(*) filter(where r.status='submitted')::int completed,count(*) filter(where r.status in('invited','accepted') and r.version=s.current_version and s.status in('submitted','desk_review','in_review') and r.due_at<now())::int overdue,round(avg(extract(epoch from(r.submitted_at-coalesce(r.accepted_at,r.created_at)))/86400) filter(where r.status='submitted'),1)::float average_days from review_assignments r join submissions s on s.id=r.submission_id where r.reviewer_id in(${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)}) group by r.reviewer_id`)).rows:[];
 const roleOptions=(await db.select({key:schema.platformRoles.key,name:schema.platformRoles.name}).from(schema.platformRoles).orderBy(schema.platformRoles.rank,schema.platformRoles.name)).filter(r=>!isRetiredSystemRole(r.key));
 for(const key of ['contributor','reviewer','editor','moderator','admin','super_admin'])if(!roleOptions.some(r=>r.key===key))roleOptions.push({key,name:key.replaceAll('_',' ')+' (legacy)'});
 const countryOptions=actor.permissions.has('users.view_ip')?(await db.selectDistinct({code:signupCountrySql(sql`${schema.users.id}`)}).from(schema.users)).map(r=>r.code).filter(c=>/^[A-Z]{2}$/.test(c)).sort():[];
 const viewCounts=sp.get('viewCounts')==='true'&&!exportAll?(await db.select(directoryCounts).from(schema.users))[0]:undefined;
 const current=await freshAdmin(req,actor);if(current.permissions.has('research.review')!==actor.permissions.has('research.review'))throw forbidden('Your access changed. Reload the directory.');
 return {viewCounts:viewCounts?Object.fromEntries(USER_DIRECTORY_VIEWS.map(([,query],index)=>[query,viewCounts['view'+index]])):undefined,users:rows.map(({signupCountry,photoId,...r})=>({...r,status:accountIsAvailable(r)?'active':r.status,displayStatus:r.deletedAt?'deleted':r.applicationStatus==='permanently_rejected'?'permanently_rejected':r.status==='banned'?'banned':r.inviteRevoked?'invite_revoked':r.invited?'invited':r.status==='suspended'&&!accountIsAvailable(r)?'suspended':['pending','info_requested','returned','temporarily_rejected'].includes(r.applicationStatus||'')?r.applicationStatus==='info_requested'?'pending':r.applicationStatus:'active',photoUrl:photoId&&!actor.permissions.has('research.review')?'/api/v1/admin/users/'+r.id+'/photo':null,roles:r.inviteRevoked?[]:['reader',...roles.filter(x=>x.userId===r.id).map(x=>x.role)],platformRoles:r.inviteRevoked?[]:grants.filter(x=>x.userId===r.id).map(({userId:_id,...role})=>role),published:published.find(c=>c.userId===r.id)?.n||0,pending:counts.filter(c=>c.userId===r.id&&['submitted','desk_review','in_review','awaiting_approval','approved','revisions_requested','returned_formatting','minor_edits','editor_decision'].includes(c.status)).reduce((n,c)=>n+c.n,0),...actor.permissions.has('users.view_ip')?{signupCountry}:{},...actor.permissions.has('research.assign')&&!actor.permissions.has('research.review')?{reviewWorkload:workloads.find(w=>w.user_id===r.id)||{open:0,completed:0,overdue:0,average_days:null}}:{}})),roleOptions,...actor.permissions.has('users.view_ip')?{countries:countryOptions}:{},total:total.n,page,pageCount,pageSize};
}
