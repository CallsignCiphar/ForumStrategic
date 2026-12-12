import {retentionPolicy} from "./platform-config";
import {analyticsConsented} from './analytics-privacy';
import {randomUUID} from "node:crypto";
import {isIP} from "node:net";
import {and,eq,isNull,sql} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {clientIp,bad,notFound} from "./http";
import {signValue,safeEqual} from "./crypto";
import {getUser} from "./session";
import {countryForIp} from "./geoip";
import {limit} from "./rate-limit";
import {topicAdvertisingApproved} from "./ads-registry";
import {analyticsContent} from './analytics-content';

const dayKey=(at=new Date())=>new Date(at.getTime()+5*3600000).toISOString().slice(0,10);
const binding=(req:Request)=>signValue('ad-browser',clientIp(req)+'\n'+(req.headers.get('user-agent')||'').slice(0,500));
const PagePath=z.string().max(300).regex(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
const Token=z.object({v:z.literal(1),placement:z.uuid(),slide:z.uuid(),nonce:z.uuid(),issued:z.number().int(),expires:z.number().int(),browser:z.string().length(32),page:PagePath.optional()}).strict();
export function adTrackingToken(req:Request,placement:string,slide:string,page?:string){const now=Date.now(),payload=Buffer.from(JSON.stringify({v:1,placement,slide,nonce:randomUUID(),issued:now,expires:now+3600000,browser:binding(req),page})).toString('base64url');return payload+'.'+signValue('ad-view',payload);}
function verifiedToken(req:Request,raw:string,placement:string,slide:string){
 if(raw.length>1000)return null;const [payload,sig,...extra]=raw.split('.');if(extra.length||!payload||!sig||!safeEqual(signValue('ad-view',payload),sig))return null;
 try{const value=Token.parse(JSON.parse(Buffer.from(payload,'base64url').toString('utf8')));return value.placement===placement&&value.slide===slide&&value.browser===binding(req)&&value.issued<=Date.now()&&value.expires>Date.now()&&value.expires-value.issued===3600000?value:null;}catch{return null;}
}
export {analyticsConsented} from './analytics-privacy';
const excluded=(req:Request)=>req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1'||!req.headers.get('user-agent')||/bot|crawl|spider|headless|lighthouse|slurp|preview|facebookexternalhit|curl|wget/i.test(req.headers.get('user-agent')||'')||/prefetch|prerender/i.test((req.headers.get('purpose')||'')+' '+(req.headers.get('sec-purpose')||''));

/** Report only supported public inventory. Ignore missing referrers, private routes and URL parameters. */
export async function adReportingPage(req:Request,slotKey:string){
 const raw=req.headers.get('referer');if(!raw||raw.length>8192||excluded(req))return undefined;
 let referrer:URL;try{referrer=new URL(raw);}catch{return undefined;}
 const origins=(process.env.APP_ORIGINS||'').split(',').map(value=>value.trim());
 if(referrer.username||referrer.password||!origins.includes(referrer.origin))return undefined;
 const path=referrer.pathname==='/'?'/':referrer.pathname.replace(/\/$/,'');
 if(!PagePath.safeParse(path).success)return undefined;
 const fixed={home_leaderboard_1:'/',home_sponsor_carousel:'/',reports_banner:'/reports',global_watch_banner:'/global-watch'} as Record<string,string>;
 if(fixed[slotKey]&&fixed[slotKey]!==path)return undefined;
 switch(slotKey){
  case 'topic_banner': if(!/^\/topics\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(path))return undefined;break;
  case 'article_inline': case 'article_sidebar': if(!/^\/(?:articles|reports)\/[a-z0-9-]+$/.test(path))return undefined;break;
  case 'newsroom_sidebar': if(!/^\/newsroom(?:\/[a-z0-9-]+)?$/.test(path))return undefined;break;
  default: if(!fixed[slotKey])return undefined;
 }
 if(!req.headers.get('cookie')?.includes('psf_consent=')||!await analyticsConsented(req))return undefined;
 if(fixed[slotKey]||path==='/newsroom')return path;
 return (await analyticsContent(path))?.path;
}
export const AdImpressions=z.object({events:z.array(z.object({placementId:z.uuid(),slideId:z.uuid(),token:z.string().max(1000)}).strict()).min(1).max(10)}).strict();
async function currentSlide(placementId:string,slideId:string,tx:Pick<typeof db,'select'>=db){
 const s=schema.adPlacementSlides,p=schema.adPlacements,c=schema.adCampaigns,a=schema.adSlots;
 const [row]=await tx.select({campaignId:c.id,slotKey:p.slotKey,topicScope:p.topicScope,url:s.url}).from(s).innerJoin(p,eq(s.placementId,p.id)).innerJoin(c,eq(p.campaignId,c.id)).innerJoin(a,eq(p.slotKey,a.key)).where(and(eq(s.id,slideId),eq(p.id,placementId),isNull(s.removedAt),isNull(p.removedAt),eq(c.state,'active'),isNull(c.deletedAt),isNull(c.purgedAt),eq(a.active,true),sql`${p.startsAt}<=now()`,sql`${p.endsAt}>now()`)).limit(1);
 return row&&(row.topicScope==='selected'?topicAdvertisingApproved('selected'):row.slotKey!=='topic_banner'||topicAdvertisingApproved('all'))?row:null;
}
async function record(req:Request,kind:'ad_impression'|'ad_click',placementId:string,slideId:string,raw:string){
 if(!await analyticsConsented(req)||excluded(req))return false;
 const token=verifiedToken(req,raw,placementId,slideId);if(!token||kind==='ad_impression'&&Date.now()-token.issued<1000)return false;
 const user=await getUser(req);if(user&&(user.mfaRequired||user.permissions.has('dashboard.view')||user.permissions.has('ads.view')))return false;
 await limit('ad-event:'+kind+':'+binding(req),kind==='ad_impression'?600:120,3600);
 const rawIp=clientIp(req).replace(/^::ffff:/i,''),ip=isIP(rawIp)&&!rawIp.includes('%')?rawIp:null;
 // Unknown proxy addresses cannot produce trustworthy unique counts.
 if(!ip)return false;
 const ua=(req.headers.get('user-agent')||'').slice(0,500),country=await countryForIp(ip),device=/mobile|android|iphone|ipad|tablet/i.test(ua)?'mobile':'desktop';
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);
  await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-consent-policy'))`);if(!await analyticsConsented(req,tx))return false;
  const active=await currentSlide(placementId,slideId,tx);if(!active)return false;
  const key=signValue('ad-receipt',kind+':'+token.nonce),inserted=await tx.insert(schema.analyticsReceipts).values({key,expiresAt:new Date(token.expires+3600000)}).onConflictDoNothing().returning({key:schema.analyticsReceipts.key});if(!inserted.length)return false;
  const at=new Date();await tx.insert(schema.analyticsEvents).values({kind,at,campaignId:active.campaignId,placementId,slideId,visitorHash:signValue('analytics-daily:'+dayKey(at),ip+'\n'+ua),ip,country,device});
  if(token.page){
   const stats=schema.adDailyStats,impressions=Number(kind==='ad_impression'),clicks=Number(kind==='ad_click');
   // Aggregate at ingestion, so there is never a persisted page-to-reader relation.
   await tx.insert(stats).values({day:dayKey(at),campaignId:active.campaignId,dimension:'page',key:token.page,impressions,clicks})
    .onConflictDoUpdate({target:[stats.day,stats.campaignId,stats.dimension,stats.key],set:{impressions:sql`${stats.impressions}+${impressions}`,clicks:sql`${stats.clicks}+${clicks}`}});
  }
  return true;
 });
}
export async function recordAdImpressions(req:Request,input:z.infer<typeof AdImpressions>){for(const e of input.events)await record(req,'ad_impression',e.placementId,e.slideId,e.token);return {received:true};}
export async function adClick(req:Request,placement:string,slide:string,token:string){
 const current=await currentSlide(placement,slide);if(!current?.url)throw notFound('This advertisement is no longer available.');
 const target=new URL(current.url);if(target.protocol!=='https:'||target.username||target.password)throw bad('This advertisement destination is unavailable.');
 // A measurement outage must not strand a reader or turn this into an open redirect.
 await record(req,'ad_click',placement,slide,token).catch(()=>{});
 return new Response(null,{status:302,headers:{Location:target.href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'}});
}

/** Impressions and clicks across all campaigns for an inclusive range of PKT days. */
export async function adWindowTotals(from:string,to:string){
 const today=dayKey(),boundary=new Date(today+'T00:00:00+05:00'),start=new Date(from+'T00:00:00+05:00');
 const raw=adRollupSql(sql`e.at>=${start} and (at>=${boundary} or not exists(select 1 from ad_daily_stats d where d.campaign_id=e.campaign_id and d.day=(e.at at time zone 'Asia/Karachi')::date and d.dimension='total'))`);
 const [row]=(await db.execute<{impressions:string;clicks:string}>(sql`select coalesce(sum(impressions),0)::text as impressions,coalesce(sum(clicks),0)::text as clicks from (
  select day::text as day,impressions,clicks from ad_daily_stats where dimension='total' and day>=${from}::date and day<${today}::date
  union all select day,impressions,clicks from (${raw}) r where dimension='total'
 ) counts where day::date between ${from}::date and ${to}::date`)).rows;
 return {impressions:Number(row?.impressions||0),clicks:Number(row?.clicks||0)};
}

/** SQL aggregate used by both nightly rollups and today's live reporting. Uniques are per PKT day. */
export const adRollupSql=(where:ReturnType<typeof sql>)=>sql`
 select (at at time zone 'Asia/Karachi')::date::text as day,campaign_id,
 d.dimension,d.key,count(*) filter(where kind='ad_impression')::bigint as impressions,
 count(*) filter(where kind='ad_click')::bigint as clicks,
 count(distinct visitor_hash) filter(where kind='ad_impression')::bigint as unique_viewers
 from analytics_events e cross join lateral (values
  ('total','all'),('placement',e.placement_id::text),('device',e.device),('country',coalesce(e.country,'ZZ')),('hour',extract(hour from e.at at time zone 'Asia/Karachi')::int::text)
 ) as d(dimension,key)
 where campaign_id is not null and kind in ('ad_impression','ad_click') and ${where}
 group by (at at time zone 'Asia/Karachi')::date,campaign_id,d.dimension,d.key`;
export async function maintainAdMeasurement(now=new Date()){
 await db.execute(sql`select public.psf_ensure_analytics_partitions()`);
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-analytics-rollup'))`);
  // Rebuild available historical days, making recovery after missed nightly jobs idempotent.
  const rows=adRollupSql(sql`at < ${new Date(dayKey(now)+'T00:00:00+05:00')}`);
  await tx.execute(sql`insert into ad_daily_stats(day,campaign_id,dimension,key,impressions,clicks,unique_viewers) select day::date,campaign_id,dimension,key,impressions,clicks,unique_viewers from (${rows}) x on conflict(day,campaign_id,dimension,key) do update set impressions=excluded.impressions,clicks=excluded.clicks,unique_viewers=excluded.unique_viewers`);
  const masked=await tx.execute(sql`update analytics_events set ip=host(network(set_masklen(ip::inet,case when family(ip::inet)=4 then 24 else 48 end))) where kind in ('ad_impression','ad_click') and ip is not null and at < ${new Date(now.getTime()-(await retentionPolicy(tx)).rawIpDays*86400000)} and ip<>host(network(set_masklen(ip::inet,case when family(ip::inet)=4 then 24 else 48 end)))`);
  const removed=await tx.execute(sql`delete from analytics_events where kind in ('ad_impression','ad_click') and at < ${now}::timestamptz-interval '13 months'`);
  await tx.execute(sql`delete from analytics_receipts r where r.expires_at < ${now} and (r.key not like 'reader:%' or not exists(select 1 from analytics_views v where v.id::text=split_part(r.key,':',2) and v.expires_at>${now}))`);
  return {anonymized:masked.rowCount||0,purged:removed.rowCount||0};
 });
}
export async function campaignMetricTotals(ids:string[]){
 if(!ids.length)return new Map<string,{impressions:number;clicks:number;ctr:number}>();
 const today=dayKey(),boundary=new Date(today+'T00:00:00+05:00');
 const raw=adRollupSql(sql`e.campaign_id in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)}) and (at>=${boundary} or not exists(select 1 from ad_daily_stats d where d.campaign_id=e.campaign_id and d.day=(e.at at time zone 'Asia/Karachi')::date and d.dimension='total'))`);
 const rows=(await db.execute<{campaign_id:string;impressions:string;clicks:string}>(sql`select campaign_id,sum(impressions)::text as impressions,sum(clicks)::text as clicks from (
  select campaign_id,impressions,clicks from ad_daily_stats where campaign_id in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)}) and dimension='total' and day<${today}::date
  union all select campaign_id,impressions,clicks from (${raw}) r where dimension='total'
 ) counts group by campaign_id`)).rows;
 return new Map(rows.map(r=>[r.campaign_id,{impressions:Number(r.impressions),clicks:Number(r.clicks),ctr:Number(r.impressions)?Number(r.clicks)/Number(r.impressions)*100:0}]));
}
