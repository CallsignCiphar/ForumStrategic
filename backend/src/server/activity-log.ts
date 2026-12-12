import {AUDIT_SEARCH_EXPRESSION} from '../../../shared/audit-search';
import {TablePageSize} from './list-controls';
import { and, asc, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { isIP } from 'node:net';
import { db, schema } from '@/db/client';
import { audit, safeAuditDetails } from './audit';
import { bad, forbidden } from './http';
import { requireUser } from './session';
import { isSuperAdmin } from './publication-authors';
import { limit } from './rate-limit';
export const LOG_GROUPS={auth:['auth.'],users:['users.','user.','account.','role.','invitation.'],applications:['application.','signup.'],content:['post.','submission.','publication.','document.'],research:['research.','review.'],newsroom:['newsroom.'],featured:['featured.'],taxonomy:['taxonomy.'],globe:['globe.','coverage.'],ads:['ad.'],inbox:['inbox.'],cards:['card.'],cms:['cms.','media.','navigation.'],settings:['settings.','notifications.'],analytics:['analytics.'],security:['security.']} as const;
const escapeLike=(v:string)=>v.replace(/[\\%_]/g,'\\$&');
const filterSchema=z.object({q:z.string().trim().max(150).default(''),pageSize:TablePageSize,user:z.union([z.literal(''),z.uuid()]).default(''),actor:z.string().trim().max(150).default(''),role:z.string().trim().max(100).default(''),action:z.string().trim().max(100).default(''),group:z.enum(['',...Object.keys(LOG_GROUPS)]).default(''),targetType:z.string().trim().max(80).default(''),targetId:z.string().trim().max(200).default(''),result:z.enum(['','success','failed','unknown']).default(''),ip:z.string().trim().max(45).default(''),country:z.string().regex(/^(?:[A-Z]{2}|unknown)?$/).default(''),from:z.string().default(''),to:z.string().default(''),before:z.string().default(''),page:z.coerce.number().int().min(1).max(100000).default(1),direction:z.enum(['asc','desc']).default('desc')});
export async function requireLogUser(req:Request,exporting=false){const u=await requireUser(req,'logs.view');if(!isSuperAdmin(u)||exporting&&!u.permissions.has('logs.export'))throw forbidden();return u;}
export function logFilters(req:Request){
 const entries=Object.fromEntries(new URL(req.url).searchParams);const f=filterSchema.parse(entries);const a=schema.auditLog,where:SQL[]=[];
 if(f.q)where.push(sql`(${sql.raw(AUDIT_SEARCH_EXPRESSION)}) ilike ${'%'+escapeLike(f.q)+'%'}`);
 for(const key of ['from','to'] as const){if(f[key]){const date=new Date(f[key]+'T00:00:00+05:00');if(!/^\d{4}-\d{2}-\d{2}$/.test(f[key])||isNaN(+date)||new Date(+date+5*3600000).toISOString().slice(0,10)!==f[key])throw bad('Choose a valid date.',key);where.push(key==='from'?gte(a.createdAt,date):lt(a.createdAt,new Date(+date+86400000)));}}
 if(f.from&&f.to&&f.from>f.to)throw bad('End date must be on or after start date.','to');
 if(f.user)where.push(or(eq(a.actorId,f.user),and(eq(a.targetType,'user'),eq(a.targetId,f.user)),sql`(${a.targetType}='application' and ${a.targetId} in(select ca.id::text from contributor_applications ca where ca.user_id=${f.user}::uuid))`)!);
 if(f.actor)where.push(or(ilike(a.actorEmail,'%'+escapeLike(f.actor)+'%'),ilike(a.actorName,'%'+escapeLike(f.actor)+'%'),eq(a.actorType,f.actor.toLowerCase()))!);
 if(f.role)where.push(sql`exists(select 1 from jsonb_array_elements(coalesce(${a.actorRoles},'[]'::jsonb)) r where r->>'key'=${f.role} or r->>'name'=${f.role})`);
 if(f.group)where.push(or(...LOG_GROUPS[f.group as keyof typeof LOG_GROUPS].map(prefix=>ilike(a.action,escapeLike(prefix)+'%')))!);
 if(f.action)where.push(ilike(a.action,escapeLike(f.action)+'%'));
 if(f.targetType)where.push(eq(a.targetType,f.targetType));if(f.targetId)where.push(eq(a.targetId,f.targetId));
 if(f.result)where.push(f.result==='unknown'?sql`${a.result} is null`:eq(a.result,f.result));
 if(f.ip){if(!isIP(f.ip))throw bad('Enter a valid IP address.','ip');where.push(eq(a.ip,f.ip));}
 if(f.country)where.push(f.country==='unknown'?sql`${a.country} is null`:eq(a.country,f.country));
 if(f.before){if(!/^\d+$/.test(f.before)||!Number.isSafeInteger(+f.before)||+f.before<=0)throw bad('Invalid page cursor.','before');where.push(lt(a.id,+f.before));}
 return {filters:f,where:and(...where)};
}
const ACTIONS:Record<string,string>={
 'users.bulk_roles_changed':'Changed roles for selected accounts',
 'users.bulk_soft_deleted':'Moved selected accounts to Deleted',
 'user.password_reset_queued':'Queued password reset',
 'featured.reordered':'Reordered Featured placements',
 'newsroom.archived':'Archived Newsroom post',
 'newsroom.returned_to_feed':'Returned Newsroom post to feed',
 'export.users_requested':'Requested users export',
 'export.users_downloaded':'Downloaded users export',
 'export.logs_requested':'Requested activity log export',
 'export.logs_downloaded':'Downloaded activity log export',
 'export.ready':'Prepared staff export',
 'auth.login':'Signed in','auth.logout':'Signed out','auth.login_failed':'Sign-in failed','auth.account_locked':'Sign-in temporarily locked','auth.email_verified':'Verified email','application.approved':'Approved application','application.returned':'Returned application','application.temporarily_rejected':'Temporarily rejected application','application.reapplied':'Reopened application after waiting period','application.permanently_rejected':'Permanently rejected application','user.banned':'Permanently restricted account','user.deactivated':'Deactivated account','user.reactivated':'Reactivated account','security.permission_denied':'Denied protected request','security.rate_limited':'Blocked excessive requests','security.verification_failed':'Browser verification failed','analytics.logs_exported':'Exported activity log'};
export function actionLabel(action:string){return ACTIONS[action]||action.split('.').map((v,i)=>v.replace(/_/g,' ').replace(/^./,c=>i?c:c.toUpperCase())).join(': ');}
export function safeLogEntry(row:typeof schema.auditLog.$inferSelect){return {...row,logId:'LOG-'+String(row.id).padStart(7,'0'),actionLabel:actionLabel(row.action),before:safeAuditDetails(row.before),after:safeAuditDetails(row.after)};}
async function contentLinks(rows:(typeof schema.auditLog.$inferSelect)[]){
 const uuid=(id:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
 const ids=(type:string)=>[...new Set(rows.filter(r=>r.targetType===type&&r.targetId).map(r=>r.targetId!))];
 const subIds=ids('submission').filter(uuid),postIds=ids('post'),reviewIds=ids('review').filter(uuid),links=new Map<string,string>();
 const family=(t:string)=>['Research paper','Policy brief','Emerging Scholars'].includes(t)?'research':['Report','OSINT report'].includes(t)?'reports':'articles';
 if(subIds.length)for(const s of await db.select({id:schema.submissions.id,type:schema.submissions.type}).from(schema.submissions).where(inArray(schema.submissions.id,subIds)))links.set('submission:'+s.id,`/admin/${family(s.type)}/${s.id}`);
 if(reviewIds.length)for(const r of await db.select({id:schema.reviewAssignments.id,submissionId:schema.submissions.id,type:schema.submissions.type}).from(schema.reviewAssignments).innerJoin(schema.submissions,eq(schema.submissions.id,schema.reviewAssignments.submissionId)).where(inArray(schema.reviewAssignments.id,reviewIds)))links.set('review:'+r.id,`/admin/${family(r.type)}/${r.submissionId}`);
 if(postIds.length){const keys=postIds.filter(uuid);for(const p of await db.select({id:schema.posts.id,slug:schema.posts.slug,format:schema.posts.format,kind:sql<string>`coalesce(${schema.posts.publication}->>'kind',${schema.posts.live}->'publication'->>'kind')`,type:sql<string>`(select type from submissions where published_post_id=${schema.posts.id} order by updated_at desc limit 1)`}).from(schema.posts).where(or(keys.length?inArray(schema.posts.id,keys):undefined,inArray(schema.posts.slug,postIds)))){const f=p.kind==='research'?'research':p.kind==='report'?'reports':family(p.type||p.format);links.set('post:'+p.id,`/admin/${f}/published/${p.id}`);links.set('post:'+p.slug,`/admin/${f}/published/${p.id}`);}}
 return links;
}
export async function listActivity(req:Request){
 await requireLogUser(req);const {filters,where}=logFilters(req),a=schema.auditLog;
 const [count]=await db.select({n:sql<number>`count(*)::int`}).from(a).where(where),pageCount=Math.max(1,Math.ceil(count.n/filters.pageSize)),page=Math.min(filters.page,pageCount);
 const rows=await db.select().from(a).where(where).orderBy(filters.direction==='asc'?asc(a.id):desc(a.id)).limit(filters.pageSize+1).offset((page-1)*filters.pageSize);
 const actors=await db.execute<{id:string;name:string}>(sql`select actor_id as id,coalesce(max(actor_name),max(actor_email::text),'Unnamed account') as name from audit_log where actor_id is not null group by actor_id order by max(id) desc limit 500`);
 const facets=await db.select({targetType:a.targetType,country:a.country}).from(a).groupBy(a.targetType,a.country).limit(3000);
 const roles=await db.execute<{key:string;name:string}>(sql`select distinct r->>'key' as key,r->>'name' as name from audit_log cross join lateral jsonb_array_elements(coalesce(actor_roles,'[]'::jsonb)) r order by name limit 200`);
 const links=await contentLinks(rows.slice(0,filters.pageSize));const [selectedUser]=filters.user?await db.select({id:schema.users.id,name:schema.users.name,email:schema.users.email}).from(schema.users).where(eq(schema.users.id,filters.user)):[];const fresh=await requireLogUser(req);
 return {entries:rows.slice(0,filters.pageSize).map(r=>({...safeLogEntry(r),targetHref:links.get(r.targetType+":"+r.targetId)||null})),pageSize:filters.pageSize,next:filters.direction==='desc'&&rows.length>filters.pageSize?String(rows[filters.pageSize-1].id):null,total:count.n,page,pageCount,filters,canExport:fresh.permissions.has('logs.export'),selectedUser:selectedUser||null,facets:{actors:actors.rows,roles:roles.rows,countries:[...new Set(facets.map(x=>x.country).filter(Boolean))].sort(),targetTypes:[...new Set(facets.map(x=>x.targetType).filter(Boolean))].sort()}};
}
export const pktSeconds=(d:Date)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(d)+' PKT';
const csvCell=(value:unknown)=>{let s=value==null?'':String(value);if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export async function exportActivity(req:Request){
 const u=await requireLogUser(req,true);await limit('audit-export:'+u.id,10,3600);const {filters,where}=logFilters(req);
 const rows=await db.select().from(schema.auditLog).where(where).orderBy(desc(schema.auditLog.id)).limit(10001);
 // Authority may change while the SELECT waits. Recheck before any data-dependent response.
 await requireLogUser(req,true);
 if(rows.length>10000)throw bad('This export exceeds 10,000 records. Narrow the date range or filters.');
 const headings=['Log ID','Date and time (PKT)','Actor type','Actor name','Actor email','Actor roles at action','Action','Target type','Target ID','Target label','URL path','Method','IP','Country','City','Browser','OS','Result','Before','After'];
 const csv='\uFEFF'+[headings,...rows.map(raw=>{const r=safeLogEntry(raw);return [r.logId,pktSeconds(r.createdAt),r.actorType||'Not recorded',r.actorName,r.actorEmail,r.actorRoles?.map(x=>x.name).join('; '),r.action,r.targetType,r.targetId,r.targetLabel,r.url,r.method,r.ip,r.country,r.city,r.browser,r.os,r.result||'Not recorded',JSON.stringify(r.before),JSON.stringify(r.after)];})].map(r=>r.map(csvCell).join(',')).join('\r\n');
 const fresh=await requireLogUser(req,true);await audit(req,fresh,'analytics.logs_exported',undefined,undefined,{filters,count:rows.length});await requireLogUser(req,true);
 return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="psf-activity-log.csv"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}

/** Super-Admin-only bounded typeahead includes retained accounts for historical actions. */
export async function activityUserOptions(req:Request){
 await requireLogUser(req);const query=z.object({q:z.string().trim().max(100).default('')}).strict().parse(Object.fromEntries(new URL(req.url).searchParams));
 if(query.q.length<2)return {items:[]};const term='%'+escapeLike(query.q)+'%';
 const items=await db.select({id:schema.users.id,name:schema.users.name,email:schema.users.email}).from(schema.users).where(or(ilike(schema.users.name,term),ilike(schema.users.email,term))).orderBy(schema.users.name,schema.users.id).limit(25);
 await requireLogUser(req);return {items};
}
