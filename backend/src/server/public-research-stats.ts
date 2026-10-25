import {sql} from 'drizzle-orm';
import {db} from '@/db/client';
/** Aggregate only. Small cohorts and missing/invalid histories never produce invented turnaround figures. */
export async function publicResearchStats(papers:number){
 if(papers<5)return null;
 const result=await db.execute(sql`with timings as (
  select s.id,min(e.created_at) filter(where e.kind='submitted') started,
    min(e.created_at) filter(where e.kind in ('approved','rejected','desk_rejected')) decided
  from submissions s join submission_events e on e.submission_id=s.id join users u on u.id=s.author_id
  where s.type in ('Research paper','Policy brief','Emerging Scholars') and s.deleted_at is null
    and s.status not in ('draft','deleted','removed_ban','withdrawn') and u.status='active'
  group by s.id
 ), valid as (select extract(epoch from (decided-started))/86400.0 days from timings where decided>=started and decided<=now())
 select count(*)::int sample,percentile_cont(0.5) within group(order by days) median from valid`);
 const row=result.rows[0] as {sample:number;median:number|null};
 return{papers,medianDecisionDays:row.sample>=5&&row.median!==null?Math.round(Number(row.median)*10)/10:null,decisionSample:row.sample>=5?row.sample:0};
}
