import type {AnalyticsSection,ReaderAnalytics,ReaderMetrics} from '../backend/contracts/src/index';
type Day={day:string;buckets:{dimension:string;key:string;metrics:Partial<ReaderMetrics>}[]};
export const ANALYTICS_SERIES_COLOURS=['#04411F','#1F4A7A','#9C4A22','#755999','#55746A'] as const;
const series=(items:[string,string][])=>items.map(([key,label],i)=>({key,label,colour:ANALYTICS_SERIES_COLOURS[i%ANALYTICS_SERIES_COLOURS.length]}));
/** Use retained measured daily buckets; do not infer missing historic traffic. */
export function readerTrendSections(days:Day[],daily:ReaderAnalytics['series']):AnalyticsSection[]{
 const dates=new Map(days.map(d=>[d.day,d]));
 const trend=(tab:AnalyticsSection['tab'],id:string,title:string,keys:[string,string][],rows:AnalyticsSection['rows'],description?:string):AnalyticsSection=>({id,tab,title,description,columns:[{key:'day',label:'Day (PKT)'},...keys.map(([key,label])=>({key,label,format:'number' as const}))],rows,chart:{kind:'line',label:'day',value:keys[0][0],series:series(keys)}});
 const dimension=(name:string,metric:'reads'|'sessions',keys:string[])=>daily.map(d=>{const row:Record<string,string|number>={day:d.day};for(const key of keys)row[key]=0;for(const b of dates.get(d.day)?.buckets||[])if(b.dimension===name){const key=b.key.toLowerCase();if(keys.includes(key))row[key]=Number(row[key])+Number(b.metrics[metric]||0);}return row;});
 return [
 trend('Audience','traffic','Visitors and page views',[['visitors','Daily unique visitors'],['views','Page views']],daily),
 trend('Content','content-trend','Reads by content type',[['article','Articles'],['report','Reports'],['research','Research'],['newsroom','Newsroom']],dimension('type','reads',['article','report','research','newsroom'])),
 trend('Acquisition','acquisition-trend','Acquisition over time',[['search','Search'],['social','Social'],['direct','Direct'],['referral','Other sites'],['email','Email']],dimension('acquisition','sessions',['search','social','direct','referral','email']),'Sessions with a measured page view in each channel. A session can include more than one channel.'),
 trend('Geography','geography-trend','Visitors and reads by geography',[['visitors','Daily unique visitors'],['reads','Reads']],daily,'Selected reader country and content filters apply. Unknown locations are included when Country is All.'),
 trend('Engagement','engagement-trend','Reader interactions',[['shares','Share clicks'],['downloads','PDF downloads'],['videos','Video starts']],daily),
 ];
}
export function publishedTrend(rows:AnalyticsSection['rows']):Pick<AnalyticsSection,'rows'|'columns'|'chart'>{
 const keys:[string,string][]=[['article','Articles'],['report','Reports'],['research','Research'],['newsroom','Newsroom']],weeks=new Map<string,Record<string,string|number>>();
 for(const r of rows){const week=String(r.week),type=String(r.type);if(!keys.some(([k])=>k===type))continue;const row=weeks.get(week)||{week,article:0,report:0,research:0,newsroom:0};row[type]=Number(row[type])+Number(r.count||0);weeks.set(week,row);}
 return {rows:[...weeks.values()].sort((a,b)=>String(a.week).localeCompare(String(b.week))),columns:[{key:'week',label:'Week starting (PKT)'},...keys.map(([key,label])=>({key,label,format:'number' as const})),{key:'count',label:'Published',format:'number'}],chart:{kind:'bar',label:'week',value:'count',series:series(keys)}};
}
