import {asc,eq,sql} from "drizzle-orm";
import {db,schema} from "@/db/client";
import {campaignDetail} from "./ads";
import {adRollupSql} from "./ad-measurement";
import {AD_SLOTS} from "./ads-registry";
import type {AdAnalytics,AdMetric} from "@psf/contracts";
const date=(d:Date)=>new Date(d.getTime()+5*3600000).toISOString().slice(0,10);
const metric=():AdMetric=>({impressions:0,clicks:0,uniqueViewers:0,ctr:0});
function sum(rows:AdMetric[]){const m=rows.reduce((a,b)=>({impressions:a.impressions+b.impressions,clicks:a.clicks+b.clicks,uniqueViewers:a.uniqueViewers+b.uniqueViewers,ctr:0}),metric());m.ctr=m.impressions?m.clicks/m.impressions*100:0;return m;}
function unionSeconds(windows:{start:number;end:number}[]){let seconds=0,last=0;for(const w of windows.sort((a,b)=>a.start-b.start)){if(w.end>Math.max(last,w.start))seconds+=(w.end-Math.max(last,w.start))/1000;last=Math.max(last,w.end);}return seconds;}
async function liveSeconds(id:string,now:Date){
 const rows=await db.select({at:schema.auditLog.createdAt,action:schema.auditLog.action,after:schema.auditLog.after}).from(schema.auditLog).where(sql`${schema.auditLog.targetId}=${id} and ${schema.auditLog.targetType}='ad_campaign' and ${schema.auditLog.action} in ('ad.campaign_created','ad.campaign_updated','ad.campaign_activate','ad.campaign_resume','ad.campaign_pause','ad.campaign_archive','ad.campaign_delete','ad.campaign_restore')`).orderBy(asc(schema.auditLog.createdAt),asc(schema.auditLog.id));
 let state='draft',placements:{startsAt:string;endsAt:string}[]=[],seconds=0;
 for(let i=0;i<rows.length;i++){const row=rows[i],after=row.after as {state?:string;placements?:{startsAt:string;endsAt:string}[]}|null;if(after?.state)state=after.state;if(Array.isArray(after?.placements))placements=after.placements;
  if(state!=='active')continue;const start=row.at.getTime(),end=Math.min(now.getTime(),rows[i+1]?.at.getTime()??now.getTime());if(end<=start)continue;
  seconds+=unionSeconds(placements.map(p=>({start:Math.max(start,new Date(p.startsAt).getTime()),end:Math.min(end,new Date(p.endsAt).getTime())})).filter(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start));
 }return seconds;
}
export async function campaignAnalytics(id:string):Promise<AdAnalytics>{
 const c=await campaignDetail(id),now=new Date(),today=date(now),boundary=new Date(today+'T00:00:00+05:00');
 const raw=adRollupSql(sql`e.campaign_id=${id} and (at>=${boundary} or not exists(select 1 from ad_daily_stats d where d.campaign_id=e.campaign_id and d.day=(e.at at time zone 'Asia/Karachi')::date and d.dimension='total'))`);
 const rows=(await db.execute<{day:string;dimension:string;key:string;impressions:string;clicks:string;unique_viewers:string}>(sql`
 with page_counts as (
  select key,sum(impressions)::bigint impressions,sum(clicks)::bigint clicks
  from ad_daily_stats where campaign_id=${id} and dimension='page' group by key
 ), top_pages as (
  select * from page_counts where impressions>0 or clicks>0 order by impressions desc,clicks desc,key limit 10
 )
 select day::text,dimension,key,impressions,clicks,unique_viewers from ad_daily_stats where campaign_id=${id} and day<${today}::date and dimension<>'page'
 union all select day,dimension,key,impressions,clicks,unique_viewers from (${raw}) r
 union all select '', 'page',key,impressions,clicks,0::bigint from top_pages
 union all select '', 'page_attributed','all',coalesce(sum(impressions),0)::bigint,coalesce(sum(clicks),0)::bigint,0::bigint from page_counts
 `)).rows.map(r=>({...r,impressions:Number(r.impressions),clicks:Number(r.clicks),uniqueViewers:Number(r.unique_viewers),ctr:Number(r.impressions)?Number(r.clicks)/Number(r.impressions)*100:0}));
 const grouped=(dimension:string)=>{const map=new Map<string,AdMetric[]>();for(const r of rows.filter(r=>r.dimension===dimension))map.set(r.key,[...(map.get(r.key)||[]),r]);return [...map].map(([key,values])=>({key,...sum(values)}));};
 const totals=sum(rows.filter(r=>r.dimension==='total')),byDay=new Map(rows.filter(r=>r.dimension==='total').map(r=>[r.day,r]));
 const placements=await db.select().from(schema.adPlacements).where(eq(schema.adPlacements.campaignId,id)).orderBy(asc(schema.adPlacements.startsAt));
 const first=placements.length?date(new Date(Math.min(...placements.map(p=>p.startsAt.getTime())))):date(c.createdAt),end=placements.length?new Date(Math.max(...placements.map(p=>p.endsAt.getTime()))):now;
 const from=[first,...byDay.keys()].sort()[0],to=date(new Date(Math.min(end.getTime(),now.getTime()))),daily=[];
 // Very long booked windows cannot allocate an unbounded response. Event-bearing older days remain available.
 const start=Math.max(Date.parse(from+'T00:00:00Z'),Date.parse(to+'T00:00:00Z')-3659*86400000);
 for(let at=start;at<=Date.parse(to+'T00:00:00Z');at+=86400000){const day=new Date(at).toISOString().slice(0,10);daily.push({day,...(byDay.get(day)||metric())});}
 const byPlacement=grouped('placement'),seconds=await liveSeconds(id,now);
 const attributed=rows.find(row=>row.dimension==='page_attributed');
 const pages={
  items:rows.filter(row=>row.dimension==='page')
   .sort((a,b)=>b.impressions-a.impressions||b.clicks-a.clicks||a.key.localeCompare(b.key))
   .map(row=>({path:row.key,impressions:row.impressions,clicks:row.clicks})),
  unattributedImpressions:Math.max(0,totals.impressions-(attributed?.impressions??0)),
  unattributedClicks:Math.max(0,totals.clicks-(attributed?.clicks??0)),
 };
 return {campaign:{id:c.id,number:c.number,brand:c.brand,name:c.name,impressionGoal:c.impressionGoal,status:c.status as AdAnalytics['campaign']['status']},asOf:now.toISOString(),period:{from,to:date(end),endsAt:placements.length?end.toISOString():null},totals:{...totals,daysLive:Math.ceil(seconds/86400),averageDailyImpressions:seconds?totals.impressions/Math.ceil(seconds/86400):0},daily,placements:placements.map(p=>({id:p.id,slot:AD_SLOTS.find(s=>s.key===p.slotKey)?.name||p.slotKey,startsAt:p.startsAt.toISOString(),endsAt:p.endsAt.toISOString(),removed:!!p.removedAt,...(byPlacement.find(m=>m.key===p.id)||metric())})),devices:['desktop','mobile'].map(key=>({key,...(grouped('device').find(m=>m.key===key)||metric())})),countries:grouped('country').sort((a,b)=>b.impressions-a.impressions||b.clicks-a.clicks).slice(0,10),pages,hours:Array.from({length:24},(_,i)=>({key:String(i),...(grouped('hour').find(m=>m.key===String(i))||metric())})),measurement:'Counts include consenting readers only. Bots, prefetches and signed-in staff are excluded. Unique viewers are summed daily uniques, not distinct people over the whole period. No historical audience figures are imported.',dailyTruncated:Date.parse(from+'T00:00:00Z')<start};
}
export function campaignCsv(report:AdAnalytics){return '\uFEFFDay (PKT),Impressions,Clicks,CTR (%),Daily unique viewers\r\n'+report.daily.map(d=>[d.day,d.impressions,d.clicks,d.impressions?d.ctr.toFixed(4):'',d.uniqueViewers].join(',')).join('\r\n')+'\r\n';}
