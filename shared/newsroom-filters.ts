/** Public newsroom filters use calendar dates in Pakistan Standard Time. */
export type NewsroomQuery={q?:string;type?:string;topic?:string;region?:string;country?:string;range?:string;from?:string;to?:string;breaking?:string;page?:string};
export const NEWSROOM_RANGES=[['all','All time'],['today','Today'],['7','Last 7 days'],['30','Last 30 days'],['12m','Last 12 months'],['custom','Custom dates']] as const;
export function validCalendarDay(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
export function newsroomDateError(q:NewsroomQuery){if(q.range!=='custom'&&!q.from&&!q.to)return '';if(!q.from||!q.to)return 'Choose both dates to update the results.';if(!validCalendarDay(q.from)||!validCalendarDay(q.to))return 'Choose valid calendar dates.';return q.from>q.to?'The end date must be on or after the start date.':'';}
export function newsroomParams(q:NewsroomQuery){const p=new URLSearchParams();for(const key of ['q','region','country','topic','type','range','breaking','page'] as const){const v=q[key]?.trim();if(v&&!(key==='range'&&v==='all')&&!(key==='breaking'&&v!=='true')&&!(key==='page'&&v==='1'))p.set(key,v);}if(q.range==='custom'||!q.range&&(q.from||q.to)){p.set('range','custom');if(q.from)p.set('from',q.from);if(q.to)p.set('to',q.to);}return p;}
export function newsroomBounds(q:NewsroomQuery,now=new Date()){
 const range=q.range||(q.from||q.to?'custom':'all');
 if(!NEWSROOM_RANGES.some(([key])=>key===range))return {error:'Choose a valid date range.',field:'range'} as const;
 const error=range==='custom'?newsroomDateError({...q,range}):'';if(error)return {error,field:q.from&&q.to?'to':'from'} as const;
 const today=new Date(now.getTime()+5*3600000).toISOString().slice(0,10),dayStart=new Date(today+'T00:00:00+05:00');
 let from:Date|undefined,to:Date|undefined;
 if(range==='custom'){from=new Date(q.from+'T00:00:00+05:00');to=new Date(new Date(q.to+'T00:00:00+05:00').getTime()+86400000);}
 else if(range==='12m'){const [year,month,day]=today.split('-').map(Number),lastDay=new Date(Date.UTC(year-1,month,0)).getUTCDate();from=new Date(String(year-1)+'-'+String(month).padStart(2,'0')+'-'+String(Math.min(day,lastDay)).padStart(2,'0')+'T00:00:00+05:00');from=new Date(from.getTime()+86400000);}
 else if(range!=='all')from=new Date(dayStart.getTime()-(range==='today'?0:Number(range)-1)*86400000);
 return {from,to,dayStart,error:'',field:''} as const;
}

/** Comma-separated canonical URLs also accept repeated form fields without JavaScript. */
export function newsroomSelections(params:URLSearchParams,key:string){return [...new Set(params.getAll(key).flatMap(v=>v.split(',')).map(v=>v.trim()).filter(Boolean))];}

export function hasNewsroomFilters(q:NewsroomQuery){const p=newsroomParams(q);p.delete('page');return p.size>0;}
