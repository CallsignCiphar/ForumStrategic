import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {copyDocument,completePageDocument,PAGE_TEMPLATES} from '../packages/site-content/src/index.ts';
import {validatePage} from '../backend/src/server/page-content.ts';
import {audienceStatistics} from '../backend/src/server/public-page-statistics.ts';
import {emptyMetrics} from '../backend/src/server/analytics-aggregate.ts';
import {pool} from '../backend/src/db/client.ts';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
let checks=0;const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},reject=(key:string,v:unknown)=>{assert.throws(()=>validatePage(key,v));checks++;};
try{
 for(const t of PAGE_TEMPLATES)eq(validatePage(t.key,t.defaults),t.defaults);
 const old={seo:copyDocument('about').seo,fields:{eyebrow:'Original',title:'Original about',accent:'',lede:'Original introduction',pillars:[{title:'Original heading',body:'Original copy'}],showTimeline:true,timeline:[{date:'2020',title:'Verified event',body:'Original milestone'}]}};
 const untouched=structuredClone(old),completed=completePageDocument('about',old);
 eq(old,untouched);eq(completed.fields.pillars,old.fields.pillars);eq((completed.fields.timeline as any[])[0].image,null);eq(validatePage('about',completed),completed);
 // New landing-page fields must complete historical pages without replacing editorial copy or saved actions.
 const savedResearch=copyDocument('research');
 savedResearch.fields.title='A saved research heading';
 savedResearch.fields.steps=[{title:'Saved review stage',body:'Saved editorial review guidance.'}];
 savedResearch.fields.bottomPrimary={label:'Existing contributor action',href:'/research/submit'};
 for(const key of ['standardsTitle','standardsLink','ctaTitle','ctaBody'])delete savedResearch.fields[key];
 const originalResearch=structuredClone(savedResearch),currentResearch=completePageDocument('research',savedResearch);
 eq(savedResearch,originalResearch);eq(currentResearch.fields.title,savedResearch.fields.title);
 eq(currentResearch.fields.steps,savedResearch.fields.steps);eq(currentResearch.fields.bottomPrimary,savedResearch.fields.bottomPrimary);
 eq(validatePage('research',currentResearch),currentResearch);
 for(const invalid of [-1,0,4,5.1,1000001,'5',null]){const doc=copyDocument('about');doc.fields.itemsMinimum=invalid;reject('about',doc);}
 const funding=copyDocument('about');funding.fields.showFunding=true;reject('about',funding);funding.fields.fundingBody='Approved statement with a verified funding source.';eq(validatePage('about',funding),funding);
 const lengths=copyDocument('publish-with-us');lengths.fields.showLengths=true;reject('publish-with-us',lengths);lengths.fields.lengths=[{format:'Analysis',length:'Owner-approved guidance'}];eq(validatePage('publish-with-us',lengths),lengths);
 const ad=copyDocument('advertise');ad.fields.showStatistics=true;ad.fields.liveStatistics=false;reject('advertise',ad);ad.fields.statistics=[{label:'Page views',value:'1,000'}];reject('advertise',ad);ad.fields.statisticsPeriod='September 2026';reject('advertise',ad);ad.fields.statisticsSource='Verified editorial analytics report';eq(validatePage('advertise',ad),ad);
 const d=(day:number,visitors=30)=>({day:'2026-09-'+String(day).padStart(2,'0'),buckets:[{dimension:'total',key:'all',metrics:{...emptyMetrics(),views:100,visitors}},{dimension:'device',key:'mobile',metrics:{...emptyMetrics(),views:60}},{dimension:'country',key:'PK',metrics:{...emptyMetrics(),views:80,visitors}},{dimension:'country',key:'US',metrics:{...emptyMetrics(),views:20,visitors:1}},{dimension:'country',key:'ZZ',metrics:{...emptyMetrics(),views:5,visitors:30}},{dimension:'city',key:'private city',metrics:{...emptyMetrics(),views:5,visitors:30}}]});
 const days=Array.from({length:30},(_,i)=>d(i+1)),stats=audienceStatistics(days,'2026-09-01','2026-09-30');
 eq(stats?.items,[{label:'Page views',value:'3,000'},{label:'Average daily readers',value:'30'},{label:'Mobile page views',value:'60%'},{label:'Top reader countries',value:'Pakistan'}]);
 eq(JSON.stringify(stats).includes('private city'),false);eq(JSON.stringify(stats).includes('United States'),false);eq(audienceStatistics(days.slice(1),'2026-09-01','2026-09-30'),null);eq(audienceStatistics([...days.slice(1),days[1]],'2026-09-01','2026-09-30'),null);eq(audienceStatistics(Array.from({length:30},(_,i)=>d(i+1,1)),'2026-09-01','2026-09-30'),null);eq(audienceStatistics(days,'2026-09-01','2026-10-01'),null);
 const researchEnabled=(await(await fetch('http://localhost:4000/v1/platform/config')).json()).modules.research.enabled;
 for(const key of ['about','publish-with-us','contact','advertise']){const r=await fetch('http://localhost:4000/v1/pages/'+key),p=await r.json();eq(r.status,200);eq(validatePage(key,p.content),p.content);const web=await fetch('http://www.localhost:3001'+(key==='publish-with-us'?'/write-for-psf':'/'+key));eq(web.status,200);eq((web.headers.get('x-robots-tag')||'').includes('noindex'),true);const html=await web.text();eq(html.includes(String(p.content.fields.title)),true);if(key==='about'){eq(html.includes('Our journey'),p.content.fields.showTimeline);eq(html.includes('Independence and funding'),false);eq(html.includes('Our desks'),true);}if(key==='publish-with-us'){eq(html.includes('Formats and lengths'),true);eq(html.includes('40–300 character summary'),true);eq(html.includes('Two reviewers: an academic and a PSF reviewer'),researchEnabled);eq(html.includes('From application to publication'),true);}if(key==='contact'){eq(html.includes('We aim to reply within 3 working days.'),false);eq(p.content.fields.responseNote,'');}if(key==='advertise')eq(p.statistics,null);}
 const report={passed:true,checkedAt:new Date().toISOString(),checks,productionChanged:false,coverage:['all CMS default schemas','version-compatible timeline images without historical mutation','strict numeric threshold boundaries','funding/length/manual-data publication guards','complete-period aggregate suppression','country privacy cohorts and rounded truthful labels','actual canonical public page responses/noindex/current timeline and research-module visibility']};await fs.writeFile(new URL('../docs/platform-november-2026/INSTITUTIONAL-LEGACY-REGRESSION.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await pool.end();}
