import {manageableRequestUsers} from './account-requests';
import {sql,type SQL} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {PAGE_TEMPLATES,customTemplate,pageEditPermission} from '@psf/site-content';
import {z} from 'zod';
import type {AdminAction,AdminOverview,OverviewTraffic,AdminSearchResult,AdminSearchItem} from '@psf/contracts';
import type {AuthUser} from './session';
import {requireUser} from './session';
import {ADMIN_PERMISSIONS,type PlatformPermission} from './platform-permissions';
import {lockRoleManagement} from './role-management';
import {forbidden} from './http';
import {revokedInvitationSql} from './account-state';
import {researchEnabled} from './research-module';
import {isSuperAdmin} from './publication-authors';
import {contentRows} from './content-management';
import {AnalyticsQuery,reportRange,reportDays} from './analytics-report';
import {analyticsDay} from './analytics-privacy';
import {type AnalyticsDay,emptyMetrics,metricKeys} from './analytics-aggregate';

const families=['articles','reports','research'] as const;
function adminFamilies(user:AuthUser,research:boolean){return user.permissions.has('research.review')?[]:families.filter(f=>(f!=='research'||research)&&user.permissions.has(`${f}.view_all`));}
export function assertAdmin(user:AuthUser){if(![...user.permissions].some(p=>ADMIN_PERMISSIONS.has(p as PlatformPermission)))throw forbidden();}
const allowed=(family:SQL,scope:readonly string[])=>scope.length?sql`${family} in (${sql.join(scope.map(f=>sql`${f}`),sql`,`)})`:sql`false`;
const subFamily=sql`case when s.type in ('Research paper','Policy brief','Emerging Scholars') then 'research' when s.type in('Report','OSINT report') then 'reports' else 'articles' end`;
const postFamily=sql`case when p.source='archive' then 'articles' when coalesce(p.live->'publication'->>'kind',p.publication->>'kind')='research' then 'research' when coalesce(p.live->'publication'->>'kind',p.publication->>'kind')='report' or p.format in('Report','OSINT report') then 'reports' else 'articles' end`;
const shift=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const itemHref=(r:{family:string;id:string;kind?:string})=>'/admin/'+r.family+(r.kind==='publication'?'/published':'')+'/'+r.id;
/** Never reuse an earlier permission snapshot after waiting for a query. */
export async function freshAdmin(req:Request,earlier:AuthUser,permission?:'dashboard.view'){
 const current=await requireUser(req,permission);assertAdmin(current);
 return db.transaction(async tx=>{const locked=await lockRoleManagement(tx,current,permission||'account.self');assertAdmin(locked);if([...earlier.permissions].some(p=>!locked.permissions.has(p)))throw forbidden('Your access changed. Refresh your workspace.');return locked;});
}
export async function adminActions(actor:AuthUser):Promise<AdminAction[]>{return db.transaction(async tx=>{
 const user=await lockRoleManagement(tx,actor,'account.self');assertAdmin(user);const actions:AdminAction[]=[];
 async function add(permission:string,key:string,label:string,href:string,query:SQL){if(!user.permissions.has(permission as never))return;const row=(await tx.execute<{count:number;oldest_at?:string|null}>(query)).rows[0];actions.push({key,label,href,count:Number(row?.count||0),oldestAt:row?.oldest_at||null});}
 if(user.permissions.has('users.view'))await add('users.edit','deletion-requests','Account deletion requests','/admin/users/requests',sql`select count(*)::int count,min(created_at)::text oldest_at from account_requests where state in('pending','in_review','waiting_owner') and ${manageableRequestUsers(user,sql`account_requests.user_id`)}`);
 await add('applications.view','applications','Pending applications','/admin/applications?status=pending',sql`select count(*)::int count,min(submitted_at)::text oldest_at from contributor_applications where status='pending'`);
 for(const family of adminFamilies(user,await researchEnabled(tx))){
  if(family!=='research'||user.permissions.has('research.see_identities'))await add(family==='research'?'research.final_decide':family+'.edit_any',family+'-updates',family==='articles'?'Article update requests':family==='reports'?'Report update requests':'Research update requests','/admin/'+family+'?status=&updates=yes',sql`select count(*)::int count,min(ur.created_at)::text oldest_at from publication_update_requests ur join posts p on p.id=ur.post_id where ${postFamily}=${family} and p.purged_at is null and p.status not in('removed_ban','deleted') and p.retraction is null and ur.state in('open','in_progress')`);

  if(family==='research'){
   for(const [key,label,status] of [['research-new','Research: new submissions','submitted'],['research-decisions','Research: editor decisions','editor_decision'],['research-approval','Research: final approval','awaiting_approval']])await add('research.view_all',key,label,'/admin/research?status='+status,sql`select count(*)::int count,min(s.submitted_at)::text oldest_at from submissions s where ${subFamily}='research' and s.status=${status}`);
   await add('research.view_all','overdue','Overdue reviews','/admin/research?status=&review=overdue',sql`select count(*)::int count,min(r.due_at)::text oldest_at from review_assignments r join submissions s on s.id=r.submission_id where ${subFamily}='research' and r.version=s.current_version and r.status in('invited','accepted') and r.due_at<now() and s.status in('submitted','desk_review','in_review')`);
  }else await add(family+'.view_all',family,family==='articles'?'Articles pending review':'Reports pending review','/admin/'+family+'?status=submitted,desk_review,in_review',sql`select count(*)::int count,min(s.submitted_at)::text oldest_at from submissions s where ${subFamily}=${family} and s.status in('submitted','desk_review','in_review')`);
 }
 if(user.permissions.has('gallery.view_all'))await add('gallery.decide','gallery','Photographs awaiting review','/admin/gallery?status=pending_review',sql`select count(*)::int count,min(submitted_at)::text oldest_at from gallery_photos where status in ('pending_review','pending_reactivation') and deleted_at is null`);
 await add('inbox.view','inbox','Unread inbox','/admin/inbox?status=new',sql`select count(*)::int count,min(created_at)::text oldest_at from inbox_threads where status='new'`);
 await add('featured.manage','featured','Featured items awaiting replacement','/admin/featured',sql`select count(*)::int count from featured_placements f join posts p on p.id=f.post_id where f.ended_at is null and f.state not in('ended','cancelled') and f.starts_at<=now() and f.ends_at<=now() and p.status='published' and p.retraction is null and not exists(select 1 from featured_placements n where n.slot_key=f.slot_key and n.position=f.position and n.id<>f.id and n.ended_at is null and n.starts_at<=now() and (n.starts_at>f.starts_at or (n.starts_at=f.starts_at and n.created_at>f.created_at)))`);
 await add('ads.view','campaigns','Campaigns ending in 7 days','/admin/ads/campaigns?ending=7',sql`select count(*)::int count from ad_campaigns c where c.state='active' and (select max(p.ends_at) from ad_placements p where p.campaign_id=c.id and p.removed_at is null)>now() and (select max(p.ends_at) from ad_placements p where p.campaign_id=c.id and p.removed_at is null)<=now()+interval '7 days'`);
 await add('globe.manage','globe','Globe entries past review date','/admin/global-watch?view=status&review=overdue',sql`select count(*)::int count,min(review_by)::text oldest_at from globe_status_entries where ended_at is null and starts_at<=now() and review_by<now()`);
 return actions;
});}
function total(days:AnalyticsDay[]){const out=emptyMetrics();for(const d of days)for(const b of d.buckets)if(b.dimension==='total')for(const k of metricKeys)out[k]+=b.metrics[k]||0;return out;}
function dimensions(days:AnalyticsDay[],dimension:string){const out=new Map<string,number>();for(const d of days)for(const b of d.buckets)if(b.dimension===dimension)out.set(b.key,(out.get(b.key)||0)+b.metrics.visitors);return [...out].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));}
async function overviewTraffic(from:string,to:string):Promise<OverviewTraffic>{
 const today=analyticsDay(),asOf=new Date(),start=new Date(today+'T00:00:00+05:00'),pastStart=new Date(start.getTime()-7*86400000),pastEnd=new Date(asOf.getTime()-7*86400000);
 const days=await reportDays(AnalyticsQuery.parse({}),from,to),summary=async(a:Date,b:Date)=>{const r=(await db.execute<{visitors:number;views:number;reads:number;duration:number}>(sql`select count(distinct visitor_hash) filter(where kind='page_view')::int visitors,count(*) filter(where kind='page_view')::int views,count(*) filter(where kind='read')::int reads,coalesce(sum(duration) filter(where kind='page_view'),0)::float8 duration from analytics_events where at>=${a} and at<${b} and kind in('page_view','read')`)).rows[0];return {visitors:r.visitors,views:r.views,reads:r.reads,averageTime:r.views?r.duration/r.views:0};};
 const [current,previous]=await Promise.all([summary(start,asOf),summary(pastStart,pastEnd)]);
 const byDay=new Map(days.map(d=>[d.day,total([d])])),series=[];for(let day=from;day<=to;day=shift(day,1)){const m=byDay.get(day);series.push({day,visitors:m?.visitors||0,views:m?.views||0});}
 const heatStart=shift(today,-27),heatDays=from===heatStart&&to===today?days:await reportDays(AnalyticsQuery.parse({}),heatStart,today),hourMap=new Map<string,number>();for(const d of heatDays){const js=new Date(d.day+'T12:00:00Z').getUTCDay(),weekday=js||7;for(const b of d.buckets)if(b.dimension==='hour'){const key=weekday+':'+Number(b.key);hourMap.set(key,(hourMap.get(key)||0)+b.metrics.visitors);}}
 const hours=[];for(let weekday=1;weekday<=7;weekday++)for(let hour=0;hour<24;hour++)hours.push({weekday,hour,visitors:hourMap.get(weekday+':'+hour)||0});
 const countries=dimensions(days,'country').map(([code,visitors])=>({code,visitors})),cities=dimensions(days,'city').slice(0,10).map(([key,visitors])=>{const [country,region,city]=JSON.parse(key);return {country,region,city,visitors};});
 const week=await reportDays(AnalyticsQuery.parse({}),shift(today,-6),today),reads=new Map<string,number>();for(const d of week)for(const b of d.buckets)if(b.dimension==='item')reads.set(b.key,(reads.get(b.key)||0)+b.metrics.reads);
 const ids=[...reads].filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id])=>id),posts=ids.length?(await db.execute<{id:string;title:string;type:string;author:string;slug:string;family:string}>(sql`select p.id,coalesce(p.live->>'title',p.title) title,p.format type,coalesce(p.live->>'byline',p.byline,'PSF') author,p.slug,${postFamily} family from posts p where p.id in(${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)}) and p.status='published' and p.published_at<=now() and p.retraction is null`)).rows:[],byId=new Map(posts.map(p=>[p.id,p]));
 const top=ids.flatMap(id=>{const p=byId.get(id);return p?[{id,title:p.title,type:p.type,author:p.author,reads:reads.get(id)!,href:(p.family==='articles'?'/articles':p.family==='reports'?'/reports':'/research/papers')+'/'+p.slug}]:[];}).slice(0,10);
 const live=await overviewLive();
 return {from,to,asOf:asOf.toISOString(),today:current,previous,series,hours,countries,cities,top,live,notes:['Only consented first-party traffic is measured; bots, staff and self-reads are excluded.','Today is compared with the same elapsed time on the same weekday last week.','Period visitor totals sum PKT daily unique visitors. Approximate geography can be unknown.','Live now uses each measured browser’s most recently active page within five minutes. No IP addresses or browser identifiers are returned.']};
}
export const OverviewQuery=z.object({from:z.string().optional(),to:z.string().optional()}).strict();
export async function adminOverview(actor:AuthUser,q:z.infer<typeof OverviewQuery>):Promise<AdminOverview>{
 if(!actor.permissions.has('dashboard.view'))throw forbidden();const {from,to}=reportRange(AnalyticsQuery.parse(q)),scope=adminFamilies(actor,await researchEnabled()),now=new Date(),month=analyticsDay().slice(0,7)+'-01',monthStart=new Date(month+'T00:00:00+05:00');
 const actions=await adminActions(actor);const content=scope.length?(await db.execute<{family:string;published:number;live:number;submitted:number;approved:number;decided:number}>(sql`with publications as(select ${postFamily} family,count(*)::int live,count(*) filter(where p.published_at>=${monthStart})::int published from posts p where p.status='published' and p.published_at<=now() and ${allowed(postFamily,scope)} group by 1),submitted as(select ${subFamily} family,count(*)::int submitted,count(*) filter(where s.status in('approved','published'))::int approved,count(*) filter(where s.status in('approved','published','rejected'))::int decided from submissions s where s.submitted_at>=${monthStart} and ${allowed(subFamily,scope)} group by 1) select coalesce(p.family,s.family) family,coalesce(p.published,0)::int published,coalesce(p.live,0)::int live,coalesce(s.submitted,0)::int submitted,coalesce(s.approved,0)::int approved,coalesce(s.decided,0)::int decided from publications p full join submitted s on s.family=p.family order by 1`)).rows:[];
 const counts=scope.map(f=>content.find(c=>c.family===f)||{family:f,published:0,live:0,submitted:0,approved:0,decided:0});
 const recent=scope.length?(await db.execute<{id:string;code:string;title:string;type:string;status:string;submittedAt:string;country:string|null;family:string}>(sql`select s.id,s.code,s.title,s.type,s.status,s.submitted_at::text as "submittedAt",${actor.permissions.has('users.view_ip')?sql`s.submission_context->>'country'`:sql`null::text`} country,${subFamily} family from submissions s where s.submitted_at is not null and s.status<>'deleted' and ${allowed(subFamily,scope)} order by s.submitted_at desc,s.id desc limit 10`)).rows.map(r=>({...r,href:itemHref(r)})):[];
 const contributors=actor.permissions.has('users.view')?(await db.execute<{count:number}>(sql`select count(*)::int count from users u where u.status='active' and (u.last_login_at>=${monthStart} or exists(select 1 from submissions activity where activity.author_id=u.id and activity.submitted_at>=${monthStart})) and (exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=u.id and r.permissions && array['articles.submit','reports.submit','research.submit']::text[]) or exists(select 1 from user_roles r where r.user_id=u.id and r.role in('contributor','editor','super_admin','admin')))`)).rows[0].count:null;
 return {asOf:now.toISOString(),from,to,actions,traffic:actor.permissions.has('analytics.view')?await overviewTraffic(from,to):null,content:counts,contributors,recent};
}
export const AdminSearch=z.object({query:z.string().trim().min(2).max(100).refine(v=>!/[\u0000-\u001f\u007f]/.test(v),'Use plain search text.')}).strict();
export async function searchAdmin(actor:AuthUser,query:string):Promise<AdminSearchResult>{return db.transaction(async tx=>{
 const user=await lockRoleManagement(tx,actor,'account.self');assertAdmin(user);const groups:AdminSearchResult['groups']=[],term=query.toLowerCase();
 async function group(permission:string,key:string,label:string,href:string,q:SQL){if(!user.permissions.has(permission as never))return;const items=(await tx.execute<AdminSearchItem>(q)).rows;groups.push({key,label,items:items.slice(0,5).map(item=>key==='cards'?{...item,href:'/admin/id-cards?q='+encodeURIComponent(item.label)}:item),hasMore:items.length>5,href});}
 await group('users.view','users','Users','/admin/users?q='+encodeURIComponent(query),sql`select id,name label,email detail,case when deleted_at is not null then 'deleted' when status='banned' then 'banned' when password_hash='!invited' and ${revokedInvitationSql(sql`users.id`)} then 'invite_revoked' when password_hash='!invited' and status='active' then 'invited' when status='suspended' and suspended_until<=now() then 'active' else status::text end status,'/admin/users/'||id::text href from users where strpos(lower(name||' '||email||' '||id::text),${term})>0 order by lower(name),id limit 6`);
 const scope=adminFamilies(user,await researchEnabled(tx));for(const family of scope){const identity=family!=='research'||user.permissions.has('research.see_identities');await group(family+'.view_all',family,family==='research'?'Research papers':family==='reports'?'Reports':'Articles','/admin/'+family+'?status=&q='+encodeURIComponent(query),sql`${contentRows} select id,title label,code detail,status,'/admin/'||family||case when kind='publication' then '/published/' else '/' end||id::text href from content where family=${family} and (${isSuperAdmin(user)} or status<>'removed_ban') and strpos(lower(title||' '||code||' '||id::text||' '||coalesce(slug,'')${identity?sql`||' '||coalesce(author,'')`:sql``}),${term})>0 order by updated_at desc,id limit 6`);}
 await group('ads.view','campaigns','Campaigns','/admin/ads/campaigns?q='+encodeURIComponent(query),sql`select id,name label,number||' · '||brand detail,state status,'/admin/ads/campaigns/'||id::text href from ad_campaigns where strpos(lower(name||' '||number||' '||brand),${term})>0 order by updated_at desc,id limit 6`);
 await group('cards.view','cards','ID cards','/admin/id-cards?q='+encodeURIComponent(query),sql`select id,card_id label,designation detail,case when active then 'active' else 'inactive' end status,'/admin/id-cards?q='||card_id href from id_cards where strpos(lower(designation||' '||card_id),${term})>0 order by created_at desc,id limit 6`);
 await group('inbox.view','inbox','Inbox','/admin/inbox?q='+encodeURIComponent(query),sql`select id,subject label,'MSG-'||lpad(number::text,6,'0')||' · '||source detail,status,'/admin/inbox/'||id::text href from inbox_threads where strpos(lower(name||' '||email||' '||subject||' MSG-'||lpad(number::text,6,'0')),${term})>0 order by created_at desc,id limit 6`);
 await group('gallery.view_all','gallery','Gallery','/admin/gallery?status=all&q='+encodeURIComponent(query),sql`select g.id,g.title label,g.reference detail,case when g.status='published' and not g.active then 'inactive' else g.status end status,'/admin/gallery/'||g.id::text href from gallery_photos g join users u on u.id=g.owner_id where g.deleted_at is null and (${isSuperAdmin(user)} or g.status<>'removed_ban') and strpos(lower(g.title||' '||g.reference||' '||u.name),${term})>0 order by g.updated_at desc,g.id limit 6`);
 await group('newsroom.manage','newsroom','Newsroom','/admin/newsroom?status=all&q='+encodeURIComponent(query),sql`select id,headline label,type detail,case when status='published' and not active then 'inactive' else status end status,'/admin/newsroom/'||id::text href from newsroom_posts where deleted_at is null and purged_at is null and strpos(lower(headline||' '||slug),${term})>0 order by updated_at desc,id limit 6`);
 if(user.permissions.has('cms.edit')||user.permissions.has('navigation.manage')){
  const rows=await tx.select().from(schema.sitePages),byKey=new Map(rows.map(r=>[r.key,r]));
  const candidates=[...PAGE_TEMPLATES,...rows.flatMap(r=>{const t=customTemplate(r.key);return t?[t]:[]})];
  const items=candidates.flatMap(t=>{
   const r=byKey.get(t.key);
   if(!user.permissions.has(pageEditPermission(t.key))||r?.deletedAt||r?.purgedAt)return [];
   const label=t.custom?String((r?.draft||r?.published)?.fields.title||t.name):t.name;
   if(![label,t.path].join(' ').toLowerCase().includes(term))return [];
   return {id:t.key,label,detail:t.path,status:r?.isActive===false?'inactive':r?.draft||t.custom&&!r?.publishedAt?'draft':'published',href:'/admin/cms/pages/'+encodeURIComponent(t.key)};
  }).sort((a,b)=>a.label.localeCompare(b.label));
  groups.push({key:'cms',label:'CMS pages',items:items.slice(0,5),hasMore:items.length>5,href:'/admin/cms/pages?q='+encodeURIComponent(query)});
 }
 return {query,groups};
});}

export async function overviewLive():Promise<OverviewTraffic['live']>{const rows=(await db.execute<{path:string;visitors:number}>(sql`with current_views as(select distinct on(binding) binding,path from analytics_views where updated_at>=now()-interval '5 minutes' and expires_at>now() order by binding,updated_at desc,id desc) select path,count(*)::int visitors from current_views group by path order by count(*) desc,path`)).rows;return {visitors:rows.reduce((n,r)=>n+r.visitors,0),pages:rows.slice(0,5)};}
