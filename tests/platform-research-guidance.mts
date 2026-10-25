import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {copyDocument,completePageDocument,richTextToBlocks} from '../packages/site-content/src/index.ts';
import {validatePage} from '../backend/src/server/page-content.ts';
import {FILE_RULES} from '../backend/src/server/document-format.ts';
import {pool} from '../backend/src/db/client.ts';
let checks=0;const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown)=>{assert.ok(v);checks++;};
try{
 const page=copyDocument('submit-paper');eq(validatePage('submit-paper',page),page);
 const sections=page.fields.sections as {title:string;body:string}[],faqs=page.fields.faqs as {title:string;body:string}[];
 eq(sections.map(s=>s.title),['Manuscript requirements','Anonymisation and files','Before you submit','The process']);
 eq(faqs.map(s=>s.title),['Do I need an account?','Can I write both articles and research?','How long does peer review take?','Can I publish anonymously?']);
 const fileBody=sections[1].body,blocks=richTextToBlocks(fileBody),table=blocks.find(b=>typeof b!=='string'&&'table'in b) as any;yes(table);eq(table.table.rows.length,5);
 yes(fileBody.includes('PDF · Up to '+FILE_RULES.research_manuscript.maxMB+' MB'));yes(fileBody.includes('PDF · Up to '+FILE_RULES.research_title_page.maxMB+' MB'));yes(fileBody.includes(FILE_RULES.research_supplement.extensions.filter((x:string)=>x!=='jpeg').map((x:string)=>x.toUpperCase()).join(', ')));eq(page.fields.showLengths,false);eq(page.fields.lengths,[]);
 const old={seo:page.seo,fields:{eyebrow:'Retained eyebrow',title:'Retained title',accent:'',lede:'Retained description',sections:[{title:'Retained guidance',body:'Published editorial copy remains intact.'}],primary:{label:'Apply',href:'/join/research'},secondary:{label:'Sign in',href:'/sign-in'}}},before=structuredClone(old),completed=completePageDocument('submit-paper',old);
 eq(old,before);eq(completed.fields.sections,old.fields.sections);eq(completed.fields.title,old.fields.title);eq(completed.fields.faqs,page.fields.faqs);eq(validatePage('submit-paper',completed),completed);
 const unsafe=structuredClone(page);(unsafe.fields.faqs as any[])[0].body='[Follow](javascript:alert(1))';assert.throws(()=>validatePage('submit-paper',unsafe));checks++;
 const unapproved=structuredClone(page);unapproved.fields.showLengths=true;assert.throws(()=>validatePage('submit-paper',unapproved));checks++;
 const api=await fetch('http://localhost:4000/v1/pages/submit-paper'),actual=await api.json();eq(api.status,200);eq(actual.content,page);eq(api.headers.get('cache-control'),'no-store');
 const web=await fetch('http://www.localhost:3001/research/submit'),html=await web.text();eq(web.status,200);yes((web.headers.get('x-robots-tag')||'').includes('noindex'));
 for(const title of [...sections.map(x=>x.title),'Frequently asked questions',...faqs.map(x=>x.title)])yes(html.includes(title));
 eq((html.match(/<details/g)||[]).length,4);yes(html.includes('scope="row"'));yes(html.includes('Related research guidance'));yes(html.includes('href="/join/research"'));yes(html.includes('Sign in'));
 yes(!/CC BY|4 to 8 weeks|3,000–12,000|\[CONFIRM\]/.test(html));
 const report={schemaVersion:1,journeyId:'research.prepare-submission',observedAt:new Date().toISOString(),environment:'isolated-local-production-builds',passed:true,checks,productionChanged:false,coverage:['all four supplied guidance sections and four FAQs','actual file rules and accessible table headers','safe FAQ links and optional unapproved-length guard','historical page copy retained without input mutation','CMS/public responses and noindex','correct research signup and related links']};await fs.writeFile('../docs/platform-v1/research-guidance-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await pool.end();}
