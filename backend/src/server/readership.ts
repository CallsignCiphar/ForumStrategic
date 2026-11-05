import {sql} from 'drizzle-orm';
import type {ContributorReadership} from '@psf/contracts';
import {db} from '@/db/client';
import {currentPublicArticles,researchPublicSql} from './public-visibility';
import {toSummary,type Internal} from '@/lib/content';
import {analyticsDay} from './analytics-privacy';
import type {AuthUser} from './session';
import {forbidden,HttpError} from './http';

export async function mostRead(limit=5, scope:{topic?:string;subtopic?:string;kind?:'article'|'report'|'research';category?:string}={}){
 const matches=(p:Internal)=>!p.retraction&&(!scope.topic||p.topic.slug===scope.topic)&&(!scope.subtopic||p.topic.subtopic?.slug===scope.subtopic)&&(!scope.kind||(p.publicationKind||'article')===scope.kind)&&(!scope.category||(p.publication?.category||p.sectionCategory)?.slug===scope.category);
 const publicItems=(await currentPublicArticles()).filter(matches);
 if(!publicItems.length)return [];
 const scoped=!!scope.topic||!!scope.subtopic||!!scope.kind||!!scope.category;
 const ids=(await db.execute<{id:string;slug:string}>(sql`select id,slug from posts where slug in (${sql.join(publicItems.map(p=>sql`${p.slug}`),sql`,`)} )`)).rows;
 if(!ids.length)return [];
 const itemScope=scoped?sql`and item_id in (${sql.join(ids.map(r=>sql`${r.id}::uuid`),sql`,`)})`:sql``;
 const today=analyticsDay(),from=new Date(new Date(today+'T00:00:00+05:00').getTime()-6*86400000),boundary=new Date(today+'T00:00:00+05:00');
 const ranked=(await db.execute<{item_id:string;reads:string}>(sql`select item_id,sum(reads)::text reads from(select item_id,reads from daily_item_stats where day>=${analyticsDay(from)}::date and day<${today}::date ${itemScope} union all select item_id,count(*)::bigint from analytics_events e where kind='read' and item_id is not null ${itemScope} and at>=${from} and (at>=${boundary} or not exists(select 1 from daily_item_stats d where d.item_id=e.item_id and d.day=(e.at at time zone 'Asia/Karachi')::date)) group by item_id) r group by item_id having sum(reads)>0 order by sum(reads) desc,item_id limit 100`)).rows;
 if(!ranked.length)return [];
 // Recheck visibility and classification after waiting for ranking data.
 const latest=(await currentPublicArticles()).filter(matches);
 const map=new Map(ids.map(r=>[r.id,r.slug])),bySlug=new Map(latest.map(p=>[p.slug,p]));
 return ranked.flatMap(r=>{const item=bySlug.get(map.get(r.item_id)||'');return item?[toSummary(item)]:[];}).slice(0,Math.max(1,Math.min(10,limit)));
}
export const readCountSql=(id:ReturnType<typeof sql>)=>sql<number>`coalesce((select sum(rc.reads)::bigint from item_read_counts rc where rc.item_id=${id}),0)`.mapWith(Number);
export async function contributorReadership(user:AuthUser,range:30|90=30):Promise<ContributorReadership>{
 if(user.mfaRequired&&!user.mfaEnabled)throw new HttpError(403,'mfa_setup_required','Set up two-factor authentication before using your workspace.');
 if(!['articles.submit','reports.submit','research.submit','submission.own'].some(p=>user.permissions.has(p as never)))throw forbidden();
 if(range!==30&&range!==90)throw new HttpError(400,'bad_request','Choose a 30-day or 90-day readership period.');
 const now=new Date(),to=analyticsDay(now),today=new Date(to+'T00:00:00+05:00'),dayBefore=(days:number)=>new Date(today.getTime()-days*86400000);
 const start=dayBefore(range-1),from=analyticsDay(start),currentStart=dayBefore(29),previousStart=dayBefore(59),earliest=range===90?start:previousStart;
 const owned=sql`${researchPublicSql()} and (posts.author_id=${user.id}::uuid or exists(select 1 from post_authors a where a.post_id=posts.id and a.user_id=${user.id}::uuid and a.removed_at is null)) and posts.status='published' and posts.published_at<=${now}`;
 const items=(await db.execute<{id:string;title:string;reads:string;slug:string;kind:string;published_at:Date}>(sql`select posts.id,coalesce(posts.live->>'title',posts.title) title,${readCountSql(sql`posts.id`)}::text reads,posts.slug,posts.published_at,coalesce(case when posts.source='archive' then 'article' end,posts.live->'publication'->>'kind',posts.publication->>'kind',case when posts.format='Report' then 'report' when posts.format in ('Research paper','Policy brief','Emerging Scholars') then 'research' else 'article' end) kind from posts where ${owned} order by ${readCountSql(sql`posts.id`)} desc,posts.id`)).rows;
 const daily=(await db.execute<{day:string;item_id:string;reads:string;shares:string;downloads:string}>(sql`select day,item_id,sum(reads)::text reads,sum(shares)::text shares,sum(downloads)::text downloads from (
 select d.day::text as day,d.item_id,d.reads,d.shares,d.downloads from daily_item_stats d join posts on posts.id=d.item_id where ${owned} and d.day>=${analyticsDay(earliest)}::date and d.day<${to}::date
 union all select (e.at at time zone 'Asia/Karachi')::date::text,e.item_id,count(*) filter(where e.kind='read')::bigint,count(*) filter(where e.kind='share_click')::bigint,count(*) filter(where e.kind='pdf_download')::bigint from analytics_events e join posts on posts.id=e.item_id where ${owned} and e.at>=${earliest} and e.at<=${now} and not exists(select 1 from daily_item_stats d where d.item_id=e.item_id and d.day=(e.at at time zone 'Asia/Karachi')::date and d.day<${to}::date) group by 1,2
 ) r group by day,item_id order by day,item_id`)).rows;
 const lookup=new Map<string,{reads:number;shares:number;downloads:number}>(),periodItems=new Map<string,number>();let readsLast30=0,readsPrevious30=0;
 for(const row of daily){const values={reads:Number(row.reads),shares:Number(row.shares),downloads:Number(row.downloads)},prior=lookup.get(row.day)||{reads:0,shares:0,downloads:0};lookup.set(row.day,{reads:prior.reads+values.reads,shares:prior.shares+values.shares,downloads:prior.downloads+values.downloads});
  if(row.day>=analyticsDay(currentStart))readsLast30+=values.reads;else if(row.day>=analyticsDay(previousStart))readsPrevious30+=values.reads;
  if(row.day>=from)periodItems.set(row.item_id,(periodItems.get(row.item_id)||0)+values.reads);
 }
 const series=[];for(let d=start;analyticsDay(d)<=to;d=new Date(d.getTime()+86400000)){const day=analyticsDay(d);series.push({day,...lookup.get(day)||{reads:0,shares:0,downloads:0}});}
 // Country estimates are scoped to this retained 30/90-day period. Older totals are never presented as geographic history.
 const countryRows=(await db.execute<{code:string;reads:string}>(sql`select coalesce(nullif(e.country,''),'ZZ') code,count(*)::text reads from analytics_events e join posts on posts.id=e.item_id where ${owned} and e.kind='read' and e.at>=${start} and e.at<=${now} group by 1 order by count(*) desc,1`)).rows;
 const regionNames=new Intl.DisplayNames(['en'],{type:'region'}),countryReads=countryRows.reduce((sum,row)=>sum+Number(row.reads),0);
 const countries=countryRows.slice(0,5).map(row=>({code:row.code,name:row.code==='ZZ'||!(/^[A-Z]{2}$/.test(row.code))?'Unknown':regionNames.of(row.code)||row.code,reads:Number(row.reads)}));
 // A publication or accepted byline can be revoked while either aggregate query waits.
 const current=(await db.execute<{id:string}>(sql`select posts.id from posts where ${owned}`)).rows;const allowed=new Set(current.map(p=>p.id));if(items.some(p=>!allowed.has(p.id)))throw forbidden();
 return {from,to,range,generatedAt:now.toISOString(),comparison:{from:analyticsDay(previousStart),to:analyticsDay(dayBefore(30))},readsLast30,readsPrevious30,changePercent:readsPrevious30?Math.round((readsLast30-readsPrevious30)/readsPrevious30*1000)/10:readsLast30===0?0:null,totalReads:items.reduce((n,r)=>n+Number(r.reads),0),series,items:items.map(r=>({id:r.id,title:r.title,slug:r.slug,kind:r.kind,publishedAt:new Date(r.published_at).toISOString(),reads:Number(r.reads),periodReads:periodItems.get(r.id)||0})),countries,countryReads,measurement:'Consented readership only. Your own reads and staff visits are excluded.'};
}
