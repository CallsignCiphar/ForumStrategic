import {sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {PageDocument,PageStatistics} from '@psf/site-content';
import type {AnalyticsDay} from './analytics-aggregate';
import {analyticsDay} from './analytics-privacy';
import {currentPublicArticles} from './public-visibility';
import {newsroomPublic,newsroomVisible} from './newsroom';
import {coverageData} from './coverage';
const format=(n:number)=>new Intl.NumberFormat('en').format(n);
/** Only closed-day aggregates enter this projection; no identities, paths, small country cohorts or arbitrary filters. */
export function audienceStatistics(days:AnalyticsDay[],from:string,to:string):PageStatistics|null{
 const expected:string[]=[];for(let at=Date.parse(from+'T00:00:00Z');at<=Date.parse(to+'T00:00:00Z');at+=86400000)expected.push(new Date(at).toISOString().slice(0,10));
 if(expected.length!==30||new Set(days.map(d=>d.day)).size!==30||!expected.every(d=>days.some(row=>row.day===d)))return null;
 let views=0,visits=0,mobile=0,peak=0;const countries=new Map<string,{views:number;peak:number}>();
 for(const d of days){const total=d.buckets.find(b=>b.dimension==='total'&&b.key==='all');if(!total)return null;views+=total.metrics.views;visits+=total.metrics.visitors;peak=Math.max(peak,total.metrics.visitors);
  for(const b of d.buckets){if(b.dimension==='device'&&b.key==='mobile')mobile+=b.metrics.views;if(b.dimension==='country'&&/^[A-Z]{2}$/.test(b.key)&&b.key!=='ZZ'){const old=countries.get(b.key)||{views:0,peak:0};old.views+=b.metrics.views;old.peak=Math.max(old.peak,b.metrics.visitors);countries.set(b.key,old);}}
 }
 if(peak<20||views<100||visits<300)return null;
 const names=new Intl.DisplayNames(['en'],{type:'region'}),top=[...countries].filter(([,v])=>v.peak>=20).sort((a,b)=>b[1].views-a[1].views||a[0].localeCompare(b[0])).slice(0,5).map(([code])=>names.of(code)||code);
 const items=[{label:'Page views',value:format(Math.round(views/10)*10)},{label:'Average daily readers',value:format(Math.round(visits/30/10)*10)},{label:'Mobile page views',value:Math.round(100*mobile/views)+'%'}];
 if(top.length)items.push({label:'Top reader countries',value:top.join(', ')});
 return {items,period:from+' to '+to+' (PKT)',source:'Consent-based PSF analytics for 30 complete days. Counts are rounded; daily readers are deduplicated within each day, not across the month. Small country groups are omitted.'};
}
export async function pageStatistics(key:string,content:PageDocument):Promise<PageStatistics|null>{
 const f=content.fields;
 if(key==='about'&&f.showNumbers){
  const [articles,news,coverage]=await Promise.all([currentPublicArticles(),db.select().from(schema.newsroomPosts).where(newsroomVisible(new Date())).then(rows=>newsroomPublic(rows,new Date())),coverageData(new URLSearchParams({range:'all'}))]);
  const publicItems=articles.filter(a=>a.status==='full'&&!a.retraction),bylines=new Set(publicItems.flatMap(a=>a.publication?.authors.length?a.publication.authors.map(p=>p.name):[a.author.name]).map(s=>s.trim().toLocaleLowerCase()).filter(s=>s&&!['psf desk','psf newsroom','pakistan strategic forum','admin psf'].includes(s)));
  const entries=[['itemsMinimum','Items published',publicItems.length+news.length],['researchMinimum','Research papers',publicItems.filter(a=>a.publicationKind==='research').length],['countriesMinimum','Countries covered',coverage.totals.countries],['contributorsMinimum','Contributor bylines',bylines.size]] as const;
  return{items:entries.filter(([threshold,,value])=>value>=Math.max(5,Number(f[threshold]))).map(([,label,value])=>({label,value:format(value)})),source:'Current published work and confirmed coverage locations. Contributor totals count distinct published bylines.',period:''};
 }
 if(key==='advertise'&&f.showStatistics){
  if(!f.liveStatistics)return{items:f.statistics as {label:string;value:string}[],period:String(f.statisticsPeriod),source:String(f.statisticsSource)};
  const today=Date.parse(analyticsDay(new Date())+'T00:00:00Z'),from=new Date(today-30*86400000).toISOString().slice(0,10),to=new Date(today-86400000).toISOString().slice(0,10);
  const rows=await db.execute<{data:AnalyticsDay}>(sql`select data from analytics_daily_totals where day between ${from}::date and ${to}::date order by day`);
  return audienceStatistics(rows.rows.map(r=>r.data),from,to);
 }
 return null;
}
