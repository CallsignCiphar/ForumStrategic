import fs from 'node:fs/promises';
import path from 'node:path';
import {PDFDocument,rgb,type PDFPage,type PDFFont} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type {AdAnalytics} from '@psf/contracts';
import {bad,HttpError} from './http';
import {adCampaignStateLabel,adCtr,adDay} from '../../../shared/ad-report-presentation';
const fmt=(n:number)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(n);
let running=0;
/** No HTML, external URLs, remote fonts or executable assets enter the report. */
export async function adReportPdf(report:AdAnalytics){
 if(running>=2)throw new HttpError(503,'report_busy','Reports are being prepared. Please try again shortly.');running++;
 try{
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const dir=path.join(process.cwd(),'assets/pdf');
 const [regular,bold,logo]=await Promise.all([pdf.embedFont(await fs.readFile(path.join(dir,'Inter-Regular.ttf')),{subset:false}),pdf.embedFont(await fs.readFile(path.join(dir,'Inter-SemiBold.ttf')),{subset:false}),pdf.embedPng(await fs.readFile(path.join(dir,'psf-emblem-300.png')))]);
 const green=rgb(4/255,65/255,31/255),blue=rgb(.13,.35,.6),ink=rgb(.08,.09,.1),muted=rgb(.36,.38,.41),line=rgb(.88,.88,.86);let page!:PDFPage,y=0;
 const clean=(value:string)=>value.replace(/[\u0000-\u001f\u007f]/g,' ');
 const supported=new Set(regular.getCharacterSet());for(const value of [report.campaign.brand,report.campaign.name,report.campaign.number])if([...clean(value)].some(c=>!/[\s]/.test(c)&&!supported.has(c.codePointAt(0)!)))throw bad('This campaign contains characters the PDF typeface cannot render. Download the CSV for complete results.');
 const wrap=(value:string,font:PDFFont,size:number,width=499)=>{const out:string[]=[];let current='';for(const word of clean(value).split(/\s+/)){if(font.widthOfTextAtSize(current+(current?' ':'')+word,size)<=width){current+=(current?' ':'')+word;continue;}if(current)out.push(current);current='';for(const char of word){if(font.widthOfTextAtSize(current+char,size)>width){out.push(current);current='';}current+=char;}}if(current)out.push(current);return out;};
 const newPage=()=>{page=pdf.addPage([595.28,841.89]);page.drawImage(logo,{x:48,y:758,width:38,height:38});page.drawText('PAKISTAN STRATEGIC FORUM',{x:100,y:780,font:bold,size:10,color:green});page.drawText('CAMPAIGN RESULTS',{x:100,y:761,font:regular,size:9,color:muted});page.drawLine({start:{x:48,y:739},end:{x:547,y:739},thickness:1,color:line});y=711;};
 const text=(value:string,size=10,font=regular,color=ink)=>{for(const row of wrap(value,font,size)){if(y<85)newPage();page.drawText(row,{x:48,y,font,size,color});y-=size*1.55;}y-=8;};
 const heading=(value:string)=>{if(y<125)newPage();y-=10;text(value,14,bold,green);};
 const table=(columns:{label:string;width:number}[],rows:string[][])=>{
  const header=()=>{if(y<130)newPage();page.drawRectangle({x:48,y:y-24,width:499,height:26,color:rgb(.96,.96,.94)});let x=48;for(const c of columns){page.drawText(c.label,{x:x+5,y:y-14,size:8,font:bold,color:ink});x+=c.width;}y-=34;};header();
  for(const cells of rows){const lines=cells.map((v,i)=>wrap(v,regular,9,columns[i].width-10)),height=Math.max(...lines.map(l=>l.length))*14+16;if(y-height<80){newPage();header();}let x=48;lines.forEach((list,i)=>{list.forEach((v,j)=>page.drawText(v,{x:x+5,y:y-j*14,font:regular,size:9,color:ink}));x+=columns[i].width;});y-=height;page.drawLine({start:{x:48,y:y+8},end:{x:547,y:y+8},color:line,thickness:.5});}
  y-=12;
 };
 newPage();text(report.campaign.number,24,bold);text(report.campaign.brand,16,bold);text(report.campaign.name,12);text(`${adDay(report.period.from)} to ${adDay(report.period.to)} · PKT · ${adCampaignStateLabel(report.campaign.status)}`,10,regular,muted);
 heading('Results');text(`Viewable impressions: ${fmt(report.totals.impressions)}   ·   Clicks: ${fmt(report.totals.clicks)}   ·   CTR: ${adCtr(report.totals.impressions,report.totals.ctr)}`,11,bold);text(`Daily unique viewers: ${fmt(report.totals.uniqueViewers)}   ·   Days live: ${fmt(report.totals.daysLive)}`);text(`Average daily impressions: ${fmt(report.totals.averageDailyImpressions)}`);text(report.measurement,9,regular,muted);
 if(report.campaign.impressionGoal)text(`Viewable impression goal: ${fmt(report.totals.impressions)} of ${fmt(report.campaign.impressionGoal)}`);
 heading('Daily impressions and clicks');
 if(!report.totals.impressions&&!report.totals.clicks)text('No data for this period',11,regular,muted);
 else{
  if(y<270)newPage();const chartTop=y,max=Math.max(4,Math.ceil(Math.max(1,...report.daily.flatMap(d=>[d.impressions,d.clicks]))/4)*4),height=130,width=467;
  for(let i=0;i<=4;i++){const yy=chartTop-i*height/4;page.drawLine({start:{x:80,y:yy},end:{x:547,y:yy},color:line,thickness:.5});page.drawText(fmt(max*(1-i/4)),{x:48,y:yy-3,size:8,font:regular,color:muted});}
  for(const [key,color] of [['impressions',green],['clicks',blue]] as const){report.daily.forEach((d,i)=>{const x=report.daily.length===1?80+width/2:80+i/(report.daily.length-1)*width,yy=chartTop-height+d[key]/max*height;page.drawCircle({x,y:yy,size:report.daily.length>100?1.4:2.5,color});if(i){const prev=report.daily[i-1];page.drawLine({start:{x:80+(i-1)/Math.max(1,report.daily.length-1)*width,y:chartTop-height+prev[key]/max*height},end:{x,y:yy},thickness:1.3,color});}});}
  y=chartTop-height-20;text(`${adDay(report.daily[0]?.day||report.period.from)} to ${adDay(report.daily.at(-1)?.day||report.period.to)} (PKT)`,8,regular,muted);text('Green: impressions · Blue: clicks',9,regular,muted);
 }
 heading('Placements');const pkt=(d:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(new Date(d));table([{label:'Slot / window (PKT)',width:259},{label:'Impressions',width:90},{label:'Clicks',width:70},{label:'CTR',width:80}],report.placements.map(p=>[p.slot+(p.removed?' · Removed':'')+' · '+pkt(p.startsAt)+' to '+pkt(p.endsAt),fmt(p.impressions),fmt(p.clicks),adCtr(p.impressions,p.ctr)]));
 heading('Devices');table([{label:'Device',width:259},{label:'Impressions',width:90},{label:'Clicks',width:70},{label:'CTR',width:80}],report.devices.map(d=>[d.key==='mobile'?'Mobile and tablet':'Desktop',fmt(d.impressions),fmt(d.clicks),adCtr(d.impressions,d.ctr)]));
 heading('Top countries');if(!report.countries.length)text('No data for this period',10,regular,muted);if(report.countries.length)table([{label:'Country',width:259},{label:'Impressions',width:90},{label:'Clicks',width:70},{label:'CTR',width:80}],report.countries.map(c=>[c.key==='ZZ'?'Unknown country':new Intl.DisplayNames(['en'],{type:'region'}).of(c.key)||c.key,fmt(c.impressions),fmt(c.clicks),adCtr(c.impressions,c.ctr)]));
 heading('Top pages');
 if(report.pages.items.length)table([{label:'Public page',width:309},{label:'Viewable impressions',width:115},{label:'Clicks',width:75}],report.pages.items.map(p=>[p.path,fmt(p.impressions),fmt(p.clicks)]));
 else text('No measured visits with a page available',10,regular,muted);
 if(report.pages.unattributedImpressions||report.pages.unattributedClicks)text(`Page unavailable for ${fmt(report.pages.unattributedImpressions)} viewable impressions and ${fmt(report.pages.unattributedClicks)} clicks.`,9,regular,muted);
 heading('Report details');text('Generated '+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'}).format(new Date(report.asOf))+' PKT',9,regular,muted);text('Prepared by Pakistan Strategic Forum',10,bold,green);
 pdf.getPages().forEach((p,i)=>{p.drawLine({start:{x:48,y:62},end:{x:547,y:62},color:line,thickness:1});p.drawText(`PSF · ${report.campaign.number} · ${i+1} / ${pdf.getPageCount()}`,{x:48,y:43,font:regular,size:8,color:muted});});pdf.setTitle('Campaign results · '+report.campaign.number);pdf.setAuthor('Pakistan Strategic Forum');pdf.setProducer('Pakistan Strategic Forum');pdf.setCreationDate(new Date(report.asOf));return Buffer.from(await pdf.save());
 }finally{running--;}
}
