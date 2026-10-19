import type {AdminOverview,AnalyticsSection,OverviewExportSection} from '@psf/contracts';
import sharp from 'sharp';
import {forbidden} from './http';
import {analyticsChartPng} from './analytics-chart';
const shift=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const pkt=(at:string)=>new Date(new Date(at).getTime()+5*3600000).toISOString().replace('T',' ').replace(/\.\d{3}Z$/,' +05:00');
const country=(code:string)=>code==='ZZ'?'Unknown':new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code;
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const escape=(value:unknown)=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
/** Export only the existing permission-filtered overview projection, never raw events or identities. */
export function overviewExport(data:AdminOverview,id:OverviewExportSection){
 const today=pkt(data.traffic?.asOf||data.asOf).slice(0,10);let from=data.from,to=data.to;
 const section:AnalyticsSection={id,tab:'Audience',title:'',columns:[],rows:[]};
 if(id==='recent-submissions'){
  section.title='Recent submissions';section.columns=[{key:'code',label:'Reference'},{key:'title',label:'Title'},{key:'type',label:'Type'},{key:'status',label:'Status'},{key:'submittedAt',label:'Submitted (PKT)'},{key:'country',label:'IP country (if authorized)'}];
  section.rows=data.recent.map(row=>({code:row.code,title:row.title,type:row.type,status:row.status,submittedAt:pkt(row.submittedAt),country:row.country}));from=to=today;
 }else{
  const t=data.traffic;if(!t)throw forbidden();
  if(id==='traffic'){
   section.title='Visitors and page views';section.columns=[{key:'day',label:'Day (PKT)'},{key:'visitors',label:'Daily unique visitors'},{key:'views',label:'Page views'}];section.rows=t.series;section.chart={label:'day',value:'visitors'};
  }else if(id==='heatmap'){
   from=shift(today,-27);to=today;section.title='Visitors by hour and day';section.columns=[{key:'day',label:'Weekday (PKT)'},{key:'hour',label:'Hour (PKT)'},{key:'visitors',label:'Daily unique visitors'},{key:'from',label:'Period start (PKT)'},{key:'to',label:'Period end (PKT)'}];section.rows=t.hours.map(h=>({day:days[h.weekday-1],hour:String(h.hour).padStart(2,'0')+':00',visitors:h.visitors,from,to}));section.chart={label:'hour',value:'visitors'};
  }else if(id==='countries'||id==='country-map'){
   section.title=id==='countries'?'Top 10 countries':'Visitors by country';section.columns=[{key:'code',label:'Country code'},{key:'country',label:'Country'},{key:'visitors',label:'Daily unique visitors'}];section.rows=(id==='countries'?t.countries.slice(0,10):t.countries).map(c=>({...c,country:country(c.code)}));if(id==='country-map')section.chart={label:'country',value:'visitors'};
  }else if(id==='cities'){
   section.title='Top 10 cities';section.columns=[{key:'city',label:'City'},{key:'country',label:'Country'},{key:'region',label:'Region'},{key:'visitors',label:'Daily unique visitors'}];section.rows=t.cities.map(c=>({...c,country:country(c.country)}));
  }else if(id==='top-content'){
   from=shift(today,-6);to=today;section.title='Top content by reads';section.columns=[{key:'title',label:'Title'},{key:'author',label:'Public author'},{key:'type',label:'Type'},{key:'reads',label:'Measured reads'}];section.rows=t.top.map(row=>({title:row.title,author:row.author,type:row.type,reads:row.reads}));
  }else if(id==='live'){
   from=to=today;section.title='Live now';section.columns=[{key:'path',label:'Current public page'},{key:'visitors',label:'Measured active browsers (last 5 minutes)'},{key:'observedAt',label:'Observed (PKT)'}];section.rows=t.live.pages.map(row=>({...row,observedAt:pkt(data.asOf)}));
  }
 }
 return {section,from,to};
}
/** Fixed local SVG only. No remote fonts, image references or user-authored SVG. */
export async function overviewExportPng(data:AdminOverview,id:OverviewExportSection){
 const {section,from,to}=overviewExport(data,id),t=data.traffic!;
 if(id==='country-map')return analyticsChartPng({...section,id:'country'},from,to);
 let body='',height=580;
 if(id==='traffic'){
  const rows=t.series,left=80,right=1020,top=160,bottom=430,max=Math.max(4,...rows.map(r=>Math.max(r.visitors,r.views))),x=(i:number)=>left+(rows.length===1?.5:i/Math.max(1,rows.length-1))*(right-left),y=(v:number)=>bottom-v/max*(bottom-top);
  body=[0,.25,.5,.75,1].map(f=>`<line x1="${left}" x2="${right}" y1="${y(max*f)}" y2="${y(max*f)}" stroke="#E4E2DC"/><text x="65" y="${y(max*f)+5}" text-anchor="end" font-size="13">${escape((max*f).toLocaleString('en-GB',{maximumFractionDigits:1}))}</text>`).join('');
  for(const [key,color,dash] of [['views','#1F4A7A','6 4'],['visitors','#04411F','']] as const){body+=`<polyline points="${rows.map((r,i)=>x(i)+','+y(r[key])).join(' ')}" fill="none" stroke="${color}" stroke-width="3"${dash?' stroke-dasharray="'+dash+'"':''}/>`;if(rows.length===1)body+=`<circle cx="${x(0)}" cy="${y(rows[0][key])}" r="4" fill="${color}"/>`;}
  body+=[0,Math.floor((rows.length-1)/2),rows.length-1].filter((n,i,a)=>n>=0&&a.indexOf(n)===i).map(i=>`<text x="${x(i)}" y="455" font-size="13" text-anchor="${i===0?'start':i===rows.length-1?'end':'middle'}">${escape(rows[i].day)}</text>`).join('');
  body+='<line x1="80" x2="115" y1="490" y2="490" stroke="#04411F" stroke-width="3"/><text x="125" y="495" font-size="14">Visitors</text><line x1="260" x2="295" y1="490" y2="490" stroke="#1F4A7A" stroke-width="3" stroke-dasharray="6 4"/><text x="305" y="495" font-size="14">Page views</text>';
  if(!rows.some(r=>r.views||r.visitors))body+='<text x="550" y="280" font-size="18" text-anchor="middle">No measured visits in this period.</text>';
 }else if(id==='heatmap'){
  const peak=Math.max(1,...t.hours.map(h=>h.visitors));
  body=t.hours.map(h=>{const value=h.visitors/peak,x=115+h.hour*37,y=172+(h.weekday-1)*37;return `<rect x="${x}" y="${y}" width="32" height="30" rx="2" fill="${h.visitors?'#04411F':'#F5F1E8'}"${h.visitors?' fill-opacity="'+(.18+.82*value)+'"':''}/>`;}).join('');
  body+=days.map((day,i)=>`<text x="100" y="${193+i*37}" text-anchor="end" font-size="14">${day.slice(0,3)}</text>`).join('');
  body+=Array.from({length:24},(_,h)=>`<text x="${131+h*37}" y="155" text-anchor="middle" font-size="12">${String(h).padStart(2,'0')}</text>`).join('');
  body+=`<text x="115" y="472" font-size="14">Daily unique visitors · PKT · Values range from 0 to ${Math.max(0,...t.hours.map(h=>h.visitors))}</text><text x="115" y="498" font-size="13">Darker green indicates more measured visits. Exact values are available in CSV.</text>`;
 }else throw new Error('This overview table has no chart.');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="${height}"><rect width="1100" height="${height}" fill="#fff"/><g font-family="Arial,sans-serif" fill="#14171A"><text x="40" y="40" font-size="15">PAKISTAN STRATEGIC FORUM · OVERVIEW</text><text x="40" y="78" font-size="25">${escape(section.title)}</text><text x="40" y="110" font-size="14">${escape(from)} – ${escape(to)} · PKT</text>${body}<text x="40" y="548" font-size="12">Consented first-party measurement only. Generated ${escape(pkt(data.asOf))}.</text></g></svg>`;
 return sharp(Buffer.from(svg),{limitInputPixels:20_000_000}).png().toBuffer();
}
