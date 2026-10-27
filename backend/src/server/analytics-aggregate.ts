import {retentionPolicy} from "./platform-config";
import {sql,type SQL} from 'drizzle-orm';
import {db} from '@/db/client';
import {analyticsDay} from './analytics-privacy';

export const metricKeys=['views','visitors','sessions','reads','duration','readDuration','newVisitors','returningVisitors','shares','downloads','videos','globeClicks','globeFilters','tickerClicks','searches','zeroSearches','forms','scroll25','scroll50','scroll75','scroll100','firstWeekReads'] as const;
export type MetricKey=typeof metricKeys[number];
export type Metrics=Record<MetricKey,number>;
export type Bucket={dimension:string;key:string;metrics:Metrics};
export type AnalyticsDay={day:string;buckets:Bucket[]};
export const emptyMetrics=():Metrics=>Object.fromEntries(metricKeys.map(k=>[k,0])) as Metrics;
const totals=sql`count(*) filter(where kind='page_view')::bigint as views,
 count(distinct visitor_hash) filter(where kind='page_view')::bigint as visitors,
 case when d.dimension in('total','hour','weekday') then count(*) filter(where kind='page_view' and session_start) else count(distinct session_id) filter(where kind='page_view') end::bigint as sessions,
 count(*) filter(where kind='read')::bigint as reads,
 count(*) filter(where kind='read' and at>=publication_at and at<publication_at+interval '7 days')::bigint as "firstWeekReads",
 coalesce(sum(duration) filter(where kind='page_view'),0)::bigint as duration,
 coalesce(sum(duration) filter(where kind='read'),0)::bigint as "readDuration",
 count(distinct visitor_hash) filter(where kind='page_view' and not "returning")::bigint as "newVisitors",
 count(distinct visitor_hash) filter(where kind='page_view' and "returning")::bigint as "returningVisitors",
 count(*) filter(where kind='share_click')::bigint as shares,
 count(*) filter(where kind='pdf_download')::bigint as downloads,
 count(*) filter(where kind='video_play')::bigint as videos,
 count(*) filter(where kind='globe_point_click')::bigint as "globeClicks",
 count(*) filter(where kind='globe_filter')::bigint as "globeFilters",
 count(*) filter(where kind='ticker_click')::bigint as "tickerClicks",
 count(*) filter(where kind='search')::bigint as searches,
 count(*) filter(where kind='search' and result_count=0)::bigint as "zeroSearches",
 count(*) filter(where kind='form_submit')::bigint as forms,
 count(*) filter(where kind='read' and scroll_depth>=25)::bigint as "scroll25",
 count(*) filter(where kind='read' and scroll_depth>=50)::bigint as "scroll50",
 count(*) filter(where kind='read' and scroll_depth>=75)::bigint as "scroll75",
 count(*) filter(where kind='read' and scroll_depth>=100)::bigint as "scroll100"`;
/** Daily uniques are counted independently within each dimension; never add across rows to infer people. */
export async function aggregateReaderEvents(where:SQL):Promise<AnalyticsDay[]>{
 const result=await db.execute<Record<string,unknown>>(sql`
 with selected as materialized(select e.*,p.published_at publication_at,(e.at at time zone 'Asia/Karachi')::date::text as day,
 row_number() over(partition by session_id,(e.at at time zone 'Asia/Karachi')::date,kind order by e.at,e.id) as first_page,
 row_number() over(partition by session_id,(e.at at time zone 'Asia/Karachi')::date,kind order by e.at desc,e.id desc) as last_page
 from analytics_events e left join posts p on p.id=e.item_id where kind not in('ad_impression','ad_click') and ${where})
 select day,d.dimension,d.key,${totals} from selected e cross join lateral(values
 ('total','all'),('device',device),('browser',browser),('os',os),('screen',screen),('type',item_kind),('topic',topic),('subtopic',subtopic),('label',content_label),
 ('acquisition',acquisition),('referrer',coalesce(referrer,'Direct')),('utm',case when utm_source is not null or utm_medium is not null or utm_campaign is not null then jsonb_build_array(utm_source,utm_medium,utm_campaign)::text end),
 ('country',coalesce(country,'ZZ')),('region',jsonb_build_array(coalesce(country,'ZZ'),coalesce(region,''))::text),('city',jsonb_build_array(coalesce(country,'ZZ'),coalesce(region,''),coalesce(city,'Unknown'))::text),('country_topic',case when topic is not null then jsonb_build_array(coalesce(country,'ZZ'),topic)::text end),
 ('hour',extract(hour from at at time zone 'Asia/Karachi')::int::text),('weekday',extract(isodow from at at time zone 'Asia/Karachi')::int::text),
 ('item',case when item_id is not null then item_id::text end),('page',path),
 ('landing',case when kind='page_view' and first_page=1 then path end),('exit',case when kind='page_view' and last_page=1 then path end),
 ('share',case when kind='share_click' then value end),('search',case when kind='search' then value end),
 ('interaction',case when kind in('video_play','globe_point_click','globe_filter','ticker_click','form_submit') then jsonb_build_array(kind,value)::text end)
 ) d(dimension,key) where d.key is not null and d.key<>'' group by day,d.dimension,d.key order by day,d.dimension,d.key`);
 const days=new Map<string,AnalyticsDay>();for(const row of result.rows){const day=String(row.day);let record=days.get(day);if(!record){record={day,buckets:[]};days.set(day,record);}const metrics=emptyMetrics();for(const key of metricKeys)metrics[key]=Number(row[key]||0);record.buckets.push({dimension:String(row.dimension),key:String(row.key),metrics});}return [...days.values()];
}
/** Rebuild only days still represented by raw data; older retained aggregates are never overwritten with zero. */
export async function maintainReaderMeasurement(now=new Date()){
 await db.execute(sql`select public.psf_ensure_analytics_partitions()`);
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-reader-rollup'))`);
  const boundary=new Date(analyticsDay(now)+'T00:00:00+05:00');
  // Reads can arrive late on an open page. Recomputing retained days is idempotent after missed jobs.
  const days=await aggregateReaderEvents(sql`at<${boundary}`);
  for(const day of days){
   await tx.execute(sql`insert into analytics_daily_totals(day,data,updated_at) values(${day.day}::date,${JSON.stringify(day)}::jsonb,${now}) on conflict(day) do update set data=excluded.data,updated_at=excluded.updated_at`);
   const pages=day.buckets.filter(b=>b.dimension==='page').map(b=>({path:b.key,...b.metrics}));
   if(pages.length)await tx.execute(sql`insert into daily_page_stats(day,path,views,visitors,sessions,duration) select ${day.day}::date,path,views,visitors,sessions,duration from jsonb_to_recordset(${JSON.stringify(pages)}::jsonb) x(path text,views bigint,visitors bigint,sessions bigint,duration bigint) on conflict(day,path) do update set views=excluded.views,visitors=excluded.visitors,sessions=excluded.sessions,duration=excluded.duration`);
   const items=day.buckets.filter(b=>b.dimension==='item').map(b=>({item_id:b.key,...b.metrics,first_week_reads:b.metrics.firstWeekReads}));
   if(items.length)await tx.execute(sql`insert into daily_item_stats(day,item_id,item_kind,reads,views,shares,downloads,duration,first_week_reads) select ${day.day}::date,x.item_id,coalesce(case when p.source='archive' then 'article' end,p.live->'publication'->>'kind',p.publication->>'kind',case when p.format='Report' then 'report' when p.id is not null then 'article' else 'newsroom' end),x.reads,x.views,x.shares,x.downloads,x.duration,x.first_week_reads from jsonb_to_recordset(${JSON.stringify(items)}::jsonb) x(item_id uuid,reads bigint,views bigint,shares bigint,downloads bigint,duration bigint,first_week_reads bigint) left join posts p on p.id=x.item_id on conflict(day,item_id,item_kind) do update set reads=excluded.reads,views=excluded.views,shares=excluded.shares,downloads=excluded.downloads,duration=excluded.duration,first_week_reads=excluded.first_week_reads`);
   const geo=day.buckets.filter(b=>b.dimension==='city').map(b=>{const [country,region,city]=JSON.parse(b.key);return {country,region,city,...b.metrics};});
   if(geo.length)await tx.execute(sql`insert into daily_geo_stats(day,country,region,city,views,reads,visitors) select ${day.day}::date,country,region,city,views,reads,visitors from jsonb_to_recordset(${JSON.stringify(geo)}::jsonb) x(country text,region text,city text,views bigint,reads bigint,visitors bigint) on conflict(day,country,region,city) do update set views=excluded.views,reads=excluded.reads,visitors=excluded.visitors`);
   const hours=day.buckets.filter(b=>b.dimension==='hour').map(b=>({hour:Number(b.key),...b.metrics}));
   if(hours.length)await tx.execute(sql`insert into hourly_traffic(day,hour,views,reads,visitors,sessions) select ${day.day}::date,hour,views,reads,visitors,sessions from jsonb_to_recordset(${JSON.stringify(hours)}::jsonb) x(hour integer,views bigint,reads bigint,visitors bigint,sessions bigint) on conflict(day,hour) do update set views=excluded.views,reads=excluded.reads,visitors=excluded.visitors,sessions=excluded.sessions`);
  }
  // Restrict cleanup to reader events. Advertising has a separate independently successful rollup.
  const masked=await tx.execute(sql`update analytics_events set ip=host(network(set_masklen(ip::inet,case when family(ip::inet)=4 then 24 else 48 end))) where kind not in('ad_impression','ad_click') and ip is not null and at<${new Date(now.getTime()-(await retentionPolicy(tx)).rawIpDays*86400000)} and ip<>host(network(set_masklen(ip::inet,case when family(ip::inet)=4 then 24 else 48 end)))`);
  const removed=await tx.execute(sql`delete from analytics_events where kind not in('ad_impression','ad_click') and at<${now}::timestamptz-interval '13 months'`);
  await tx.execute(sql`delete from analytics_views where expires_at<${now}`);
  await tx.execute(sql`delete from analytics_sessions where expires_at<${now}`);
  await tx.execute(sql`delete from analytics_read_locks where expires_at<${now}`);
  return {days:days.length,anonymized:masked.rowCount||0,purged:removed.rowCount||0};
 });
}
