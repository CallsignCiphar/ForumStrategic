import {sql} from 'drizzle-orm';
import {db} from '@/db/client';
import {currentPublicArticles} from './public-visibility';
import {toSummary} from '@/lib/content';
import {analyticsDay} from './analytics-privacy';
import type {AuthUser} from './session';
import {forbidden,HttpError} from './http';

export async function mostRead(limit=5){
 const today=analyticsDay(),from=new Date(new Date(today+'T00:00:00+05:00').getTime()-6*86400000),boundary=new Date(today+'T00:00:00+05:00');
 const ranked=(await db.execute<{item_id:string;reads:string}>(sql`select item_id,sum(reads)::text reads from(select item_id,reads from daily_item_stats where day>=${analyticsDay(from)}::date and day<${today}::date union all select item_id,count(*)::bigint from analytics_events e where kind='read' and item_id is not null and at>=${from} and (at>=${boundary} or not exists(select 1 from daily_item_stats d where d.item_id=e.item_id and d.day=(e.at at time zone 'Asia/Karachi')::date)) group by item_id) r group by item_id having sum(reads)>0 order by sum(reads) desc,item_id limit 100`)).rows;
 if(!ranked.length)return [];
 const publicItems=await currentPublicArticles(),ids=(await db.execute<{id:string;slug:string}>(sql`select id,slug from posts where id in(${sql.join(ranked.map(r=>sql`${r.item_id}::uuid`),sql`,`)})`)).rows,map=new Map(ids.map(r=>[r.id,r.slug])),bySlug=new Map(publicItems.filter(p=>!p.retraction).map(p=>[p.slug,p]));
 return ranked.flatMap(r=>{const item=bySlug.get(map.get(r.item_id)||'');return item?[toSummary(item)]:[];}).slice(0,Math.max(1,Math.min(10,limit)));
}
export const readCountSql=(id:ReturnType<typeof sql>)=>sql<number>`coalesce((select sum(rc.reads)::bigint from item_read_counts rc where rc.item_id=${id}),0)`.mapWith(Number);
export async function contributorReadership(user:AuthUser){
 if(user.mfaRequired&&!user.mfaEnabled)throw new HttpError(403,'mfa_setup_required','Set up two-factor authentication before using your workspace.');
 if(!['articles.submit','reports.submit','research.submit','submission.own'].some(p=>user.permissions.has(p as never)))throw forbidden();
 const to=analyticsDay(),start=new Date(new Date(to+'T00:00:00+05:00').getTime()-29*86400000),from=analyticsDay(start);
 const owned=sql`(p.author_id=${user.id}::uuid or exists(select 1 from post_authors a where a.post_id=p.id and a.user_id=${user.id}::uuid and a.removed_at is null)) and p.status not in('deleted','removed_ban')`;
 const items=(await db.execute<{id:string;title:string;reads:string;slug:string;kind:string}>(sql`select p.id,coalesce(p.live->>'title',p.title) title,${readCountSql(sql`p.id`)}::text reads,p.slug,coalesce(case when p.source='archive' then 'article' end,p.live->'publication'->>'kind',p.publication->>'kind',case when p.format='Report' then 'report' else 'article' end) kind from posts p where ${owned} order by ${readCountSql(sql`p.id`)} desc,p.id`)).rows;
 const daily=(await db.execute<{day:string;reads:string;shares:string;downloads:string}>(sql`select day,sum(reads)::text reads,sum(shares)::text shares,sum(downloads)::text downloads from (
 select d.day::text as day,d.reads,d.shares,d.downloads from daily_item_stats d join posts p on p.id=d.item_id where ${owned} and d.day>=${from}::date and d.day<${to}::date
 union all select (e.at at time zone 'Asia/Karachi')::date::text,count(*) filter(where e.kind='read')::bigint,count(*) filter(where e.kind='share_click')::bigint,count(*) filter(where e.kind='pdf_download')::bigint from analytics_events e join posts p on p.id=e.item_id where ${owned} and e.at>=${start} and not exists(select 1 from daily_item_stats d where d.item_id=e.item_id and d.day=(e.at at time zone 'Asia/Karachi')::date and d.day<${to}::date) group by 1
 ) r group by day order by day`)).rows;
 const lookup=new Map(daily.map(r=>[r.day,r])),series=[];for(let d=start;analyticsDay(d)<=to;d=new Date(d.getTime()+86400000)){const day=analyticsDay(d),r=lookup.get(day);series.push({day,reads:Number(r?.reads||0),shares:Number(r?.shares||0),downloads:Number(r?.downloads||0)});}
 // A byline can be revoked while the aggregate query is running. Do not return its prior totals.
 const current=(await db.execute<{id:string}>(sql`select p.id from posts p where ${owned}`)).rows;const allowed=new Set(current.map(p=>p.id));if(items.some(p=>!allowed.has(p.id)))throw forbidden();
 return {from,to,totalReads:items.reduce((n,r)=>n+Number(r.reads),0),series,items:items.map(r=>({...r,reads:Number(r.reads)})),measurement:'Consented readership only. Your own reads and staff visits are excluded.'};
}
