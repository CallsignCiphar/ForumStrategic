import {sql} from 'drizzle-orm';
import {db} from '@/db/client';
import type {Permission} from './permissions';
import {researchPublicSql} from './public-visibility';

type Reader=Pick<typeof db,'execute'>;
export function canReadSummary(permissions:ReadonlySet<Permission>){return ['articles.submit','reports.submit','research.submit','submission.own'].some(p=>permissions.has(p as Permission));}
/** Fixed PKT calendar; the month sent is complete before the first-Monday boundary. */
export function monthlyReadPeriod(now=new Date()){
 if(!Number.isFinite(now.getTime()))return null;
 const pkt=new Date(now.getTime()+5*3600000),year=pkt.getUTCFullYear(),month=pkt.getUTCMonth(),firstWeekday=new Date(Date.UTC(year,month,1)).getUTCDay();
 const day=1+(8-firstWeekday)%7,due=new Date(Date.UTC(year,month,day,3));
 const queueMonth=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10),previous=new Date(Date.UTC(year,month-1,1));
 return {due,queueMonth,month:previous.toISOString().slice(0,7)};
}
export async function readSummaryMessage(tx:Reader,userId:string,month:string,now=new Date()){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||Number(month.slice(0,4))<2020||!Number.isFinite(now.getTime()))return null;
 const [year,m]=month.split('-').map(Number),from=new Date(Date.UTC(year,m-1,1,-5)),to=new Date(Date.UTC(year,m,1,-5));
 if(to>now)return null;
 const fromDay=month+'-01',toDay=new Date(Date.UTC(year,m,1)).toISOString().slice(0,10);
 const owned=sql`${researchPublicSql()} and (posts.author_id=${userId}::uuid or exists(select 1 from post_authors a where a.post_id=posts.id and a.user_id=${userId}::uuid and a.removed_at is null)) and posts.status='published' and posts.published_at<=${now}`;
 const result=(await tx.execute<{publications:number;reads:string}>(sql`with owned as (select posts.id from posts where ${owned})
 select (select count(*)::int from owned) publications,coalesce(sum(reads),0)::text reads from (
  select d.reads from daily_item_stats d join owned on owned.id=d.item_id where d.day>=${fromDay}::date and d.day<${toDay}::date
  union all
  select count(*)::bigint reads from analytics_events e join owned on owned.id=e.item_id where e.kind='read' and e.at>=${from} and e.at<${to}
   and not exists(select 1 from daily_item_stats d where d.item_id=e.item_id and d.day=(e.at at time zone 'Asia/Karachi')::date)
 ) counts`)).rows[0];
 const reads=Number(result.reads),publications=result.publications;if(!Number.isSafeInteger(reads)||reads<0)throw Error('Invalid aggregate readership.');
 const label=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'Asia/Karachi'}).format(from);
 return {title:'Monthly reads summary · '+label,body:`Your currently published work received ${reads.toLocaleString('en-GB')} consented ${reads===1?'read':'reads'} in ${label}.\n\nThis summary includes ${publications.toLocaleString('en-GB')} currently published ${publications===1?'publication':'publications'} linked to your account. Private, inactive and unavailable research are excluded. Counts reflect readers who allowed Analytics; your own reads and staff visits are excluded.\n\nView your current readership in your contributor dashboard.`,reads,publications,month};
}
