import {applicationInformation} from './application-information';
import {activeTopics} from './taxonomy';
import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {and,asc,desc,eq,inArray,sql,type SQL} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bad,forbidden,notFound} from './http';
import {requireUser,type AuthUser} from './session';
import {publicApplication} from './contributor-applications';
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Choose a valid date.');
export const ApplicationQuery=z.object({q:z.string().trim().max(100).default(''),pageSize:TablePageSize,status:z.enum(['draft','pending','info','info_requested','returned','approved','temporarily_rejected','permanently_rejected','withdrawn','all']).default('pending'),direction:z.enum(['asc','desc']).optional(),track:z.enum(['','article','research','photographer']).default(''),kind:z.enum(['','signup','role_upgrade']).default(''),country:z.string().regex(/^(?:[A-Z]{2}|ZZ)?$/).default(''),institution:z.string().trim().max(160).default(''),from:day.optional(),to:day.optional(),page:z.coerce.number().int().min(1).max(100000).default(1)}).strict();
async function expertiseLabels(){const topics=await activeTopics();return new Map(topics.flatMap(t=>[[t.slug,t.name],...t.subtopics.map(s=>[t.slug+'/'+s.slug,t.name+' / '+s.name])] as [string,string][]));}
const expertiseName=(labels:Map<string,string>,key:string)=>labels.get(key)||key.split('/').map(part=>part.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())).join(' / ');
const escape=(s:string)=>s.replace(/[\\%_]/g,'\\$&');
export async function applicationList(req:Request,exportAll=false){
 let actor=await requireUser(req,'applications.view');const q=ApplicationQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
 if(q.country&&!actor.permissions.has('users.view_ip'))throw forbidden();
 if(q.from&&q.to&&q.from>q.to)throw bad('The end date must follow the start date.','to');
 const a=schema.contributorApplications,country=sql<string>`coalesce(${a.signupContext}->>'country','ZZ')`,conditions:SQL[]=[];
 if(q.track)conditions.push(eq(a.track,q.track));if(q.kind)conditions.push(eq(a.kind,q.kind));if(q.country)conditions.push(sql`${country}=${q.country}`);
 if(q.q){
  const reference=q.q.toUpperCase();
  if(/^APP-\d{4}-[0-9A-F]{12}$/.test(reference)) conditions.push(sql`concat('APP-',to_char(${a.createdAt} at time zone 'Asia/Karachi','YYYY'),'-',upper(left(replace(${a.id}::text,'-',''),12)))=${reference}`);
  else conditions.push(sql`(exists(select 1 from users u where u.id=${a.userId} and (strpos(lower(u.name),${q.q.toLowerCase()})>0 or strpos(lower(u.email::text),${q.q.toLowerCase()})>0)) or ${a.id}::text=${q.q})`);
 }
 if(q.institution)conditions.push(sql`coalesce(${a.details}->>'institution',${a.profile}->>'institution','') ilike ${'%'+escape(q.institution)+'%'}`);
 if(q.from)conditions.push(sql`${a.submittedAt}>=${new Date(q.from+'T00:00:00+05:00')}`);if(q.to)conditions.push(sql`${a.submittedAt}<${new Date(Date.parse(q.to+'T00:00:00+05:00')+86400000)}`);
 const tally=await db.select({status:a.status,n:sql<number>`count(*)::int`}).from(a).where(and(...conditions)).groupBy(a.status);
 if(q.status==='info')conditions.push(inArray(a.status,['info_requested','returned']));else if(q.status!=='all')conditions.push(eq(a.status,q.status));
 const where=and(...conditions),pageSize=exportAll?(LIST_EXPORT_ROW_LIMIT+1):q.pageSize;const [total]=await db.select({n:sql<number>`count(*)::int`}).from(a).where(where);const page=Math.min(q.page,Math.max(1,Math.ceil(total.n/pageSize)));
 const rows=await db.select({id:a.id,name:schema.users.name,email:schema.users.email,track:a.track,kind:a.kind,status:a.status,submittedAt:a.submittedAt,attempt:a.attempt,institution:sql<string>`coalesce(${a.details}->>'institution',${a.profile}->>'institution','')`,designation:sql<string>`coalesce(${a.details}->>'designation',${a.profile}->>'designation','')`,expertise:sql<string[]>`coalesce(${a.profile}->'expertise','[]'::jsonb)`,signupCountry:country,emailVerified:sql<boolean>`${schema.users.emailVerifiedAt} is not null`,hasId:sql<boolean>`exists(select 1 from private_files f where f.id::text=${a.details}->>'idFileId' and f.purpose='application_id' and f.deleted_at is null and (f.delete_after is null or f.delete_after>now()))`}).from(a).innerJoin(schema.users,eq(schema.users.id,a.userId)).where(where).orderBy(q.direction?(q.direction==='asc'?asc(a.submittedAt):desc(a.submittedAt)):q.status==='pending'?asc(a.submittedAt):desc(a.updatedAt),asc(a.id)).limit(pageSize).offset((page-1)*pageSize);
 const countries=actor.permissions.has('users.view_ip')?(await db.selectDistinct({code:country}).from(a)).map(r=>r.code).filter(code=>/^[A-Z]{2}$/.test(code)).sort():[];
 const topicNames=await expertiseLabels();
 actor=await requireUser(req,'applications.view');if(q.country&&!actor.permissions.has('users.view_ip'))throw forbidden();
 return {...actor.permissions.has('users.view_ip')?{countries}: {},items:rows.map(row=>{const {signupCountry,...safe}=row;return {...safe,expertise:(Array.isArray(row.expertise)?row.expertise:[]).filter((key):key is string=>typeof key==="string").map(key=>expertiseName(topicNames,key)),...actor.permissions.has('users.view_ip')?{signupCountry}:{}};}),counts:tally,total:total.n,page,pageSize,pageCount:Math.ceil(total.n/pageSize)};
}
const institutionDomains=z.array(z.object({institution:z.string().trim().min(2).max(160),domains:z.array(z.string().toLowerCase().regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/)).min(1).max(20)})).max(500);
async function domainIndicator(email:string,institution:string){
 const domain=email.split('@')[1]?.toLowerCase()||'', [setting]=await db.select({value:schema.platformSettings.value}).from(schema.platformSettings).where(eq(schema.platformSettings.key,'institution_domains'));
 const parsed=institutionDomains.safeParse(setting?.value),expected=parsed.success?parsed.data.find(r=>r.institution.toLocaleLowerCase('en')===institution.trim().toLocaleLowerCase('en')):null;
 return {domain,temporaryPattern:/(?:^|[.-])(?:temp(?:orary)?mail|disposable|10minutemail|throwaway)(?:[.-]|$)/i.test(domain),institutionMatch:expected?expected.domains.some(d=>domain===d||domain.endsWith('.'+d)):null};
}
export async function reviewApplication(req:Request,id:string){
 let actor=await requireUser(req,'applications.view');
 const [row]=await db.select({item:schema.contributorApplications,user:{id:schema.users.id,name:schema.users.name,email:schema.users.email,emailVerifiedAt:schema.users.emailVerifiedAt}}).from(schema.contributorApplications).innerJoin(schema.users,eq(schema.users.id,schema.contributorApplications.userId)).where(eq(schema.contributorApplications.id,id));if(!row)throw notFound();
 const events=await db.select({id:schema.auditLog.id,at:schema.auditLog.createdAt,actorName:schema.auditLog.actorName,action:schema.auditLog.action,after:schema.auditLog.after}).from(schema.auditLog).where(and(eq(schema.auditLog.targetType,'application'),eq(schema.auditLog.targetId,id))).orderBy(desc(schema.auditLog.id)).limit(100);
 const history=events.filter(e=>['application.submitted','application.info_requested','application.info_replied','application.approved','application.returned','application.temporarily_rejected','application.reapplied','application.withdrawn','application.permanently_rejected'].includes(e.action)).map(e=>{const value=e.after as {note?:unknown;attempt?:unknown}|null;return {id:e.id,at:e.at,actorName:e.actorName,action:e.action.slice(12),note:typeof value?.note==='string'?value.note:null,attempt:typeof value?.attempt==='number'?value.attempt:null};});
 const institution=String(row.item.details.institution||row.item.profile.institution||''),domain=await domainIndicator(row.user.email,institution),ip=row.item.submissionContext?.ip||row.item.ip;
 const duplicateRows=(await db.execute<{id:string;name:string;same_name:boolean;same_ip:boolean}>(sql`select u.id,u.name,lower(regexp_replace(trim(u.name),'\\s+',' ','g'))=lower(regexp_replace(trim(${row.user.name}),'\\s+',' ','g')) same_name,${!!ip&&actor.permissions.has('users.view_ip')} and exists(select 1 from contributor_applications a where a.user_id=u.id and (a.ip=${ip} or a.signup_context->>'ip'=${ip})) same_ip from users u where u.id<>${row.user.id} and (lower(regexp_replace(trim(u.name),'\\s+',' ','g'))=lower(regexp_replace(trim(${row.user.name}),'\\s+',' ','g')) or (${!!ip&&actor.permissions.has('users.view_ip')} and exists(select 1 from contributor_applications a where a.user_id=u.id and (a.ip=${ip} or a.signup_context->>'ip'=${ip})))) order by u.name,u.id limit 26`)).rows;
 const [photo]=await db.select({id:schema.profilePhotos.id,alt:schema.profilePhotos.alt,credit:schema.profilePhotos.credit}).from(schema.profiles).innerJoin(schema.profilePhotos,eq(schema.profilePhotos.id,schema.profiles.photoId)).where(eq(schema.profiles.userId,row.user.id));
 const topicNames=await expertiseLabels(),profileExpertise=Array.isArray(row.item.profile.expertise)?row.item.profile.expertise:[];
 actor=await requireUser(req,'applications.view');const seeIp=actor.permissions.has('users.view_ip'),seeUsers=actor.permissions.has('users.view');
 const visibleMatches=duplicateRows.filter(d=>d.same_name||seeIp&&d.same_ip);const duplicates=visibleMatches.slice(0,25).map(d=>({...(seeUsers?{id:d.id,name:d.name}:{}),sameName:d.same_name,...seeIp?{sameIp:d.same_ip}:{}}));
 return {...await applicationInformation(id),...row,profileLabels:{expertise:profileExpertise.filter((key):key is string=>typeof key==="string").map(key=>expertiseName(topicNames,key))},photo:photo&&!actor.permissions.has('research.review')?{alt:photo.alt,credit:photo.credit,url:'/api/v1/admin/contributor-applications/'+id+'/photo'}:null,item:seeIp?{...row.item,reapplication:publicApplication(row.item).reapplication}:publicApplication(row.item),history,checks:{...domain,duplicates,moreMatches:visibleMatches.length>25,identitiesVisible:seeUsers,completionSeconds:row.item.completionSeconds,notice:'Review indicators only. Shared networks, matching names and fast completion do not establish identity or misconduct.'}};
}
