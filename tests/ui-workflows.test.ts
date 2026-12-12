import type { ArticleSummary, SearchOverlay } from "../backend/contracts/src/index.ts";
import {completePageDocument,copyDocument,logoPlacement} from '../packages/site-content/src/index';
import { searchRows, searchResultsHref } from "../frontend/src/lib/source-search.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import { flushChanges, localDateTime, type QueueRefs } from '../cms/src/lib/save-queue';
import {isPsfPublicationAddress} from '../backend/src/server/inbox-publication-url';
import { safeReturnTo } from '../portal/src/lib/navigation';
import { homeComposition } from '../backend/src/server/home-composition';
import { apiUrl } from '../backend/src/lib/site';
import { publicImageSource } from '../shared/image-sources';
const refs = (patch = { title: 'First' }): QueueRefs<{title:string}> => ({ pending:{current:patch}, inflight:{current:null}, blocked:{current:null} });
test('failed save rejects publication gate and retains the newest edit for retry', async () => {
 const r=refs(); let published=false;
 await assert.rejects(async()=>{await flushChanges(r,async()=>{r.pending.current={title:'Newer'};throw Error('offline');});published=true;},/offline/);
 assert.equal(published,false); assert.equal(r.pending.current.title,'Newer'); assert.equal(r.inflight.current,null);
 const sent:unknown[]=[];await flushChanges(r,async p=>{sent.push(p)}); assert.deepEqual(sent,[{title:'Newer'}]);
});
test('concurrent flushes drain edits in sequence without duplicates', async () => {
 const r=refs(); const sent:unknown[]=[]; let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 const send=async(p:unknown)=>{sent.push(p);if(sent.length===1)await gate;};
 const first=flushChanges(r,send);r.pending.current={title:'Second'};const second=flushChanges(r,send);release();await Promise.all([first,second]);
 assert.deepEqual(sent,[{title:'First'},{title:'Second'}]);assert.deepEqual(r.pending.current,{});
});
test('409 blocks automatic retry and retains draft for recovery',async()=>{
 const r=refs();let calls=0;const send=async()=>{calls++;throw Object.assign(Error('conflict'),{status:409})};
 await assert.rejects(flushChanges(r,send),/conflict/);await assert.rejects(flushChanges(r,send),/conflict/);assert.equal(calls,1);assert.equal(r.pending.current.title,'First');
});
test('datetime-local retains local wall clock',()=>{
 const date=new Date(2026,9,9,16,45); assert.equal(localDateTime(date),'2026-10-09T16:45');
});
const portal='https://portal.forumstrategic.com';const site='https://www.forumstrategic.com';
test('sign-in keeps submission type, query, and allowed public destinations',()=>{
 for(const path of ['/submissions/new?type=brief','/submissions/new?type=scholars#form',site+'/articles/example','https://research.forumstrategic.com/papers']) assert.equal(safeReturnTo(path,portal,site),path);
 assert.equal(safeReturnTo('https://research.forumstrategic.com/',portal,'https://forumstrategic.com'),'https://research.forumstrategic.com/');
});
test('sign-in rejects external, credentialed, script and malformed redirects',()=>{
 for(const path of ['//evil.example','https://portal.forumstrategic.com.evil.example','javascript:alert(1)','https://user@www.forumstrategic.com','/\\evil.example','/login?next=/login','/signup','https://evil.example','\n/dashboard']) assert.equal(safeReturnTo(path,portal,site),'/dashboard');
});

test('publication enquiries accept original domains and the exact isolated staging origin',()=>{
 const context={production:true,siteUrl:'https://psf-stage.example.invalid'};
 for(const value of ['https://forumstrategic.com/articles/original','https://www.forumstrategic.com/reports/report','https://research.forumstrategic.com/papers/paper','https://psf-stage.example.invalid/articles/article#corrections'])assert.equal(isPsfPublicationAddress(value,context),true,value);
 for(const value of ['https://psf-stage.example.invalid.evil.invalid/articles/a','https://evil.invalid/articles/a','http://psf-stage.example.invalid/articles/a','https://psf-stage.example.invalid:8443/articles/a'])assert.equal(isPsfPublicationAddress(value,context),false,value);
});
test('publication enquiries reject credentialed, non-web, malformed and spoofed addresses',()=>{
 const context={production:true,siteUrl:'https://psf-stage.example.invalid'};
 for(const value of ['https://user@forumstrategic.com/articles/a','https://user:pass@psf-stage.example.invalid/articles/a','javascript:alert(1)','file:///articles/a','//www.forumstrategic.com/articles/a','https://www.forumstrategic.com:444/articles/a','https://www.forumstrategic.com/articles/%ZZ','https://www.forumstrategic.com.evil.invalid/articles/a','https://www.forumstrategic.com\\@evil.invalid/articles/a','https://psf-stage.example.invalid/articles/a b'])assert.equal(isPsfPublicationAddress(value,context),false,value);
 assert.equal(isPsfPublicationAddress('http://unverified.example.invalid/articles/a',{production:true,siteUrl:'http://unverified.example.invalid'}),false);
});
test('local production QA accepts only its configured loopback origin without broadening production hosts',()=>{
 const context={production:true,siteUrl:'http://www.localhost:3001'};
 assert.equal(isPsfPublicationAddress('http://www.localhost:3001/articles/a',context),true);
 for(const value of ['http://www.localhost:3002/articles/a','http://localhost:3001/articles/a','http://www.localhost.evil.invalid:3001/articles/a','https://www.localhost:3001/articles/a'])assert.equal(isPsfPublicationAddress(value,context),false,value);
 assert.equal(isPsfPublicationAddress('http://www.localhost:3001/articles/a',{production:true,siteUrl:'https://www.forumstrategic.com',localOrigins:['http://www.localhost:3001']}),false);
 assert.equal(isPsfPublicationAddress('http://www.localhost:3001/articles/a',{production:false,localOrigins:['http://www.localhost:3001']}),true);
});


test('notification date groups use the API PKT day across UTC midnight and retain each page row once',async()=>{
 const {notificationGroups}=await import('../shared/notification-groups');
 const a={id:'current',createdAt:'2026-12-31T20:01:00Z'},b={id:'prior',createdAt:'2026-12-31T18:59:59Z'},c={id:'utc-next',createdAt:'2027-01-01T01:00:00Z'};
 const groups=notificationGroups([c,a,b],'2027-01-01T01:30:00Z');
 assert.deepEqual(groups.map(g=>g.key),['today','yesterday']);assert.equal(groups[0].label,'Today');assert.deepEqual(groups.map(g=>g.items.map(x=>x.id)),[['utc-next','current'],['prior']]);
 assert.deepEqual(notificationGroups([],a.createdAt),[]);assert.deepEqual(notificationGroups([b],a.createdAt).map(g=>g.key),['yesterday']);assert.deepEqual(notificationGroups([{id:'old',createdAt:'2026-12-20T05:00:00Z'}],a.createdAt).map(g=>g.key),['earlier']);
});

test('booking recovery preserves duration and never rounds a sub-minute end back into a paused reservation',async()=>{
 const {nextWindowAfter,pktDate,overlap}=await import('../frontend/src/lib/advertising');
 const duration=7*86400000;
 for(const end of ['2026-11-01T18:59:00.000Z','2026-11-01T18:59:00.001Z','2026-11-01T18:59:59.999Z']){
  const next=nextWindowAfter(end,duration),start=pktDate(next.start),finish=pktDate(next.end);
  assert.equal(new Date(finish).getTime()-new Date(start).getTime(),duration);
  assert.equal(overlap({startsAt:'2026-10-25T00:00:00.000Z',endsAt:end},{startsAt:start,endsAt:finish}),false);
  assert.ok(new Date(start).getTime()-new Date(end).getTime()>=0&&new Date(start).getTime()-new Date(end).getTime()<60000);
 }
 assert.equal(nextWindowAfter('2026-11-01T18:59:00.000Z',duration).start,'2026-11-01T23:59');
 assert.equal(nextWindowAfter('2026-11-01T18:59:00.001Z',duration).start,'2026-11-02T00:00');
});


test('durable worker schedules tolerate startup offsets and DB timestamp latency without missing a full interval',async()=>{
 const {scheduleBackgroundJob}=await import('../backend/src/server/job-schedule');
 const {JOB_SPECS}=await import('../backend/src/server/job-specs');
 for(const spec of JOB_SPECS){
  let now=0,sequence=0,unrefs=0,lastDurableStart=-Infinity;
  const queue:{at:number;repeat:number;run:()=>void;sequence:number}[]=[],runs:number[]=[];
  const add=(run:()=>void,ms:number,repeat:number)=>{queue.push({at:now+ms,repeat,run,sequence:sequence++});return {unref(){unrefs++;}};};
  scheduleBackgroundJob(spec,()=>{if(now-lastDurableStart<spec.intervalMs)return;lastDurableStart=now+100;runs.push(now);},{setTimeout:(run,ms)=>add(run,ms,0),setInterval:(run,ms)=>add(run,ms,ms)});
  const end=spec.startAfterMs+spec.intervalMs*3+60000;
  while(queue.length){queue.sort((a,b)=>a.at-b.at||a.sequence-b.sequence);const next=queue.shift()!;if(next.at>end)break;now=next.at;next.run();if(next.repeat)queue.push({...next,at:now+next.repeat});}
  assert.equal(runs[0],spec.startAfterMs,spec.key+' preserves its initial stagger');assert.ok(runs.length>=3,spec.key+' repeats');
  for(let i=1;i<runs.length;i++)assert.ok(runs[i]-runs[i-1]<=spec.intervalMs+30000,spec.key+' cannot wait an extra full interval after a not-due poll');
  assert.equal(unrefs,2,spec.key+' timers must not keep a terminating API process alive');
 }
});


// Automatic coverage changes must preserve explicit empty selections and reject incomplete date queries.
import {changeCoverageFilters,coverageDateError,coverageQuery,coverageRevision} from '../frontend/src/lib/coverage';
import type {CoverageData,CoverageFilters} from '../backend/contracts/src/index';
const coverageFilterBase:CoverageFilters={range:'all',types:['article','report'],topic:'defence',subtopic:'air',region:'south-asia',country:'PK',from:'',to:''};
test('automatic coverage clears dependent filters without changing independent choices',()=>{
 const topic=changeCoverageFilters(coverageFilterBase,{topic:'history'});
 assert.equal(topic.subtopic,'');assert.equal(topic.country,'PK');assert.equal(coverageFilterBase.subtopic,'air');
 const region=changeCoverageFilters(topic,{region:'europe'});
 assert.equal(region.country,'');assert.equal(region.topic,'history');
 const none=changeCoverageFilters(region,{types:[]});
 assert.equal(coverageQuery(none).get('types'),'');assert.ok(coverageQuery(none).has('types'));
});
test('automatic custom dates wait for complete real dates and allow the same PKT day',()=>{
 const custom=changeCoverageFilters(coverageFilterBase,{range:'custom'});
 assert.ok(coverageDateError(custom));assert.ok(coverageDateError({...custom,from:'2026-02-30',to:'2026-03-02'}));
 assert.ok(coverageDateError({...custom,from:'2026-03-03',to:'2026-03-02'}));
 assert.equal(coverageDateError({...custom,from:'2026-03-02',to:'2026-03-02'}),'');
 const all=changeCoverageFilters({...custom,from:'2026-03-02',to:'2026-03-03'},{range:'all'});
 assert.equal(all.from,'');assert.equal(all.to,'');assert.equal(coverageQuery(all).has('from'),false);
});
test('coverage freshness ignores request time but detects an older-publication revision',()=>{
 const first={filters:coverageFilterBase,points:[],totals:{items:2,locations:0,countries:0,lastPublishedAt:null},countries:[],config:{settings:{version:1},entries:[]},revision:'first',generatedAt:'2026-10-29T00:00:00Z'} as unknown as CoverageData;
 assert.equal(coverageRevision(first),coverageRevision({...first,generatedAt:'2026-10-30T00:00:00Z'}));
 assert.notEqual(coverageRevision(first),coverageRevision({...first,revision:'changed-older-card'}));
 assert.notEqual(coverageRevision(first),coverageRevision({...first,filters:{...coverageFilterBase,types:[]}}));
});

import {globeFrame} from '../frontend/src/components/atlas/globe-layout';
test('globe frames fit phone, compact preview, wide explorer and short fullscreen containers',()=>{
 for(const size of [{w:312,h:360},{w:256,h:360},{w:620,h:460},{w:1014,h:698},{w:812,h:358},{w:286,h:487}]){
  const frame=globeFrame(size),[x,y]=frame.center;
  assert.ok(x-frame.radius>=0&&x+frame.radius<=size.w);
  assert.ok(y-frame.radius>=0&&y+frame.radius<=size.h);
  if(size.w<640&&size.h<size.w+80)assert.ok(y+frame.radius<=size.h-64,'Compact globe leaves the control row clear');
 }
 assert.deepEqual(globeFrame({w:1014,h:698}).center,[507,349]);
});

import {formatDateRange,formatPakistanDateTime,formatShortDate} from '../frontend/src/lib/format';
test('analytics date ranges have deterministic text across ICU engines and calendar boundaries',()=>{
 assert.equal(formatDateRange('2026-10-01','2026-10-30'),'1 – 30 Oct 2026');
 assert.equal(formatDateRange('2026-09-30','2026-10-01'),'30 Sept – 1 Oct 2026');
 assert.equal(formatDateRange('2025-12-31','2026-01-01'),'31 Dec 2025 – 1 Jan 2026');
 assert.equal(formatDateRange('2024-02-29','2024-02-29'),'29 Feb 2024');
 assert.equal(formatDateRange('2026-02-30','2026-03-01'),'2026-02-30 – 2026-03-01');
 assert.equal(formatDateRange('invalid','2026-03-01'),'invalid – 2026-03-01');
});


// A research-enabled dashboard must remain a valid definition list for screen readers.
import {createRequire} from 'node:module';
import {ReviewerSummary} from '../frontend/src/components/workspace/ReviewerSummary';
import type {PortalReviewSummary} from '../backend/contracts/src/index';
const reviewerReact=createRequire(import.meta.url)('../frontend/node_modules/react');
const reviewerRenderer=createRequire(import.meta.url)('../frontend/node_modules/react-dom/server');
test('reviewer summary keeps explanatory notes inside the metric definition',()=>{
 const base:PortalReviewSummary={assigned:12,pending:3,invitations:2,accepted:1,completed:9,completionDays:null,completionSamples:0,dueThisWeek:1,period:{from:'2026-11-02',to:'2026-11-09',timezone:'Asia/Karachi'},pipeline:{submitted:0,screening:0,under_review:0,changes_requested:0,awaiting_approval:0,published:0},activity:[]};
 const jsxGlobal=globalThis as typeof globalThis & {React?:typeof reviewerReact},previousReact=jsxGlobal.React;jsxGlobal.React=reviewerReact;
 try{
 for(const timing of [{completionDays:null,completionSamples:0},{completionDays:0,completionSamples:1},{completionDays:1.5,completionSamples:2}]){
  const data={...base,...timing},element=ReviewerSummary({data});
  const list=reviewerReact.Children.toArray(element.props.children).find((node:any)=>node.type==='dl');
  assert.ok(list,'Review metrics retain a semantic definition list');
  const groups=reviewerReact.Children.toArray(list.props.children);assert.equal(groups.length,5);
  for(const group of groups){
   const children=reviewerReact.Children.toArray(group.props.children);
   assert.deepEqual(children.map((node:any)=>node.type),['dt','dd'],'Each metric contains only its term and definition; explanatory notes belong inside the definition');
   assert.equal(reviewerReact.Children.toArray(children[1].props.children).filter((node:any)=>node.type==='small').length,1,'Each explanatory note is associated with its metric value');
  }
  const html=reviewerRenderer.renderToStaticMarkup(reviewerReact.createElement(ReviewerSummary,{data}));
  assert.match(html,/Your reviews/);assert.match(html,/2 invitations.*1 accepted/);assert.match(html,/PKT/);
  if(timing.completionDays===null)assert.match(html,/No timed completions yet/);
  else if(timing.completionDays===0)assert.match(html,/&lt;0\.1/);
  else assert.match(html,/1\.5/);
 }
 }finally{if(previousReact===undefined)delete jsxGlobal.React;else jsxGlobal.React=previousReact;}
});


import {workspaceDate,workspaceFullDate} from '../frontend/src/lib/workspace';
test('workspace timestamps stay identical across server and browser ICU punctuation',t=>{
 const native=Intl.DateTimeFormat;
 t.mock.method(Intl,'DateTimeFormat',function(locale:Parameters<typeof native>[0],options:Parameters<typeof native>[1]){
  const actual=new native(locale,options);
  return {format:(value:Date)=>actual.format(value).replace(', ',' at '),formatToParts:(value:Date)=>actual.formatToParts(value)};
 });
 assert.equal(workspaceDate('2026-11-03T04:56:00Z'),'3 Nov 2026, 09:56 PKT');
 assert.equal(workspaceDate('2026-12-31T20:05:00Z'),'1 Jan 2027, 01:05 PKT');
 assert.equal(workspaceDate(new Date('2024-02-29T18:59:00Z')),'29 Feb 2024, 23:59 PKT');
 assert.equal(workspaceDate('2024-09-01T00:00:00Z'),'1 Sept 2024, 05:00 PKT');
 assert.equal(workspaceDate(null),'None');
});

import type {CoverageHealthData} from '../backend/contracts/src/index';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('coverage health navigation and filters keep the selected management tab',()=>{
 const data={filters:{kind:'article',source:'archive',state:'missing',q:'Pakistan'},counts:{total:421,missing:421,mapped:0,archiveMissing:421},total:41,page:2,pageCount:3,topLocations:[],items:[]} as unknown as CoverageHealthData;
 // Render through the app's own tsconfig/React/router context; do not replace its links or form.
 const render=`import {createRequire} from 'node:module';const require=createRequire(import.meta.url),React=require('react'),renderer=require('react-dom/server'),{AppRouterContext}=require('next/dist/shared/lib/app-router-context.shared-runtime'),{SearchParamsContext,PathnameContext}=require('next/dist/shared/lib/hooks-client-context.shared-runtime');globalThis.React=React;const mod=await import('./src/components/workspace/CoverageHealth.tsx'),CoverageHealth=mod.CoverageHealth??mod.default.CoverageHealth,data=JSON.parse(process.argv[1]);process.stdout.write(JSON.stringify(renderer.renderToStaticMarkup(React.createElement(AppRouterContext.Provider,{value:{refresh(){}}},React.createElement(PathnameContext.Provider,{value:'/admin/global-watch/health'},React.createElement(SearchParamsContext.Provider,{value:new URLSearchParams('view=health&kind=article&source=archive&state=missing&q=Pakistan')},React.createElement(CoverageHealth,{data,countries:[]})))))));`;
 const html=JSON.parse(execFileSync(process.execPath,['--import',fileURLToPath(new URL('../backend/node_modules/tsx/dist/loader.mjs',import.meta.url)),'--input-type=module','--eval',render,JSON.stringify(data)],{cwd:fileURLToPath(new URL('../frontend',import.meta.url)),encoding:'utf8',timeout:30000,maxBuffer:1024*1024}));
 // The supplied filter bar writes to the current address, so it must reflect that address on first render.
 assert.match(html,/<input\b[^>]*value="Pakistan"/,'Search reflects the current address');
 for(const label of ['Content type','Article','Location status','Unmapped','Source','Archive'])assert.ok(html.includes(label),'Coverage filter bar shows '+label);
 const internal=[...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([,href])=>new URL(href.replaceAll('&amp;','&'),'https://psf.test')).filter(url=>url.pathname==='/admin/global-watch');
 assert.ok(internal.length>=3,'Empty-state and both pagination links are exercised');
 for(const url of internal)assert.equal(url.searchParams.get('view'),'health','Every coverage-health navigation remains in the selected tab');
 for(const page of [null,'3']){const url=internal.find(url=>url.searchParams.get('page')===page&&url.searchParams.get('q')===data.filters.q);assert.ok(url,'Pagination preserves both directions');for(const[key,value]of Object.entries(data.filters))assert.equal(url.searchParams.get(key),value,'Pagination preserves independent filters');}
});


test('workspace calendar headings ignore ICU punctuation and use the supplied snapshot date',t=>{
 const Native=Intl.DateTimeFormat;
 t.mock.method(Intl,'DateTimeFormat',function(locale:Parameters<typeof Native>[0],options:Parameters<typeof Native>[1]){
  const actual=new Native(locale,options);
  return {format:(value:Date)=>actual.format(value).replace(', ',' '),formatToParts:(value:Date)=>actual.formatToParts(value)};
 });
 assert.equal(workspaceFullDate('2026-11-05T21:30:00Z'),'Friday, 6 November 2026');
 assert.equal(workspaceFullDate('2026-12-31T20:05:00Z'),'Friday, 1 January 2027');
 assert.equal(workspaceFullDate(new Date('2024-02-29T18:59:00Z')),'Thursday, 29 February 2024');
 assert.equal(workspaceFullDate('2024-09-01T00:00:00Z'),'Sunday, 1 September 2024');
 assert.equal(workspaceFullDate(null),'None');
});

const publications: SearchOverlay["groups"] = (["article", "report", "research", "newsroom", "author", "topic"] as const).map((kind) => ({
  kind, label: kind, total: 1, items: [{ key: kind, title: kind, description: "PSF Desk", href: "/" + kind, label: "PSF" }],
}));

test("the prototype tabs show the corresponding real API records", () => {
  assert.deepEqual(searchRows(publications, [{ title: "Wings", slug: "wings", location: "Pakistan" }], "all", false).map((row) => row.kind), ["articles", "reports", "newsroom", "gallery", "authors", "topics"]);
  assert.deepEqual(searchRows(publications.filter(group => group.kind === "author" || group.kind === "topic"), [], "all", true).map(row => row.href), ["/author", "/topic"]);
  assert.deepEqual(searchRows(publications, [], "research", false), []);
  assert.deepEqual(searchRows(publications, [], "research", true).map((row) => row.kind), ["research"]);
  assert.deepEqual(searchRows(publications, [], "reports", true).map((row) => row.title), ["report"]);
});

test("the source footer keeps scope and query on an existing results route", () => {
  assert.equal(searchResultsHref("defence & diplomacy", "articles"), "/search?q=defence+%26+diplomacy&kind=article");
  assert.equal(searchResultsHref("defence", "all"), "/search?q=defence");
  assert.equal(searchResultsHref("air", "gallery"), "/gallery?q=air");
});

test('staging public assets use the PSF site with bounded archive source validation', () => {
  const site = process.env.SITE_URL, api = process.env.API_PUBLIC_URL;
  process.env.SITE_URL = 'https://staging.forumstrategic.com';
  process.env.API_PUBLIC_URL = 'https://psf-api-test.103.73.102.156.sslip.io';
  try {
    const image = '/media/posts/2026-11-01__example/featured.jpg';
    const link = apiUrl(image);
    assert.equal(link, 'https://staging.forumstrategic.com/api' + image);
    assert.deepEqual(publicImageSource(link), {path: image});
    assert.equal(publicImageSource('https://external.invalid/api' + image), null);
    assert.equal(publicImageSource('https://staging.forumstrategic.com/api/media/anything/else'), null);
    assert.equal(apiUrl('/media/pdf/example'), 'https://staging.forumstrategic.com/api/media/pdf/example');
    assert.equal(apiUrl('/v1/health'), process.env.API_PUBLIC_URL + '/v1/health');
  } finally {
    if (site === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = site;
    if (api === undefined) delete process.env.API_PUBLIC_URL;
    else process.env.API_PUBLIC_URL = api;
  }
});

test('the home edition does not repeat an archived headline already in the featured slots', () => {
  const story = {slug: 'older', title: 'The Story of the Blown Up Generation', publishedAt: '2023-12-31',
    topic: {slug: 'history'}, provenance: {source: 'pakstrategic-archive'}} as ArticleSummary;
  const featured = {...story, slug: 'newer', publishedAt: '2024-05-30'};
  assert.deepEqual(homeComposition([story, featured], [], {home_hero_lead: [featured]}).justPublished, []);
});

test('homepage social action stays optional and preserves an editor’s legacy destination or label', () => {
 const original=copyDocument('home');
 assert.equal(original.fields.showSocialLink,false);
 assert.equal(original.fields.socialTitle,'Follow Pakistan Strategic Forum');
 const saved=structuredClone(original);
 delete saved.fields.showSocialLink;
 assert.equal(completePageDocument('home',saved).fields.showSocialLink,false);
 for(const action of [{label:'Our official channels',href:'/contact?tab=social'},{label:'Meet PSF',href:'/contact'}]){
  saved.fields.socialLink=action;
  const restored=completePageDocument('home',saved);
  assert.equal(restored.fields.showSocialLink,true);
  assert.deepEqual(restored.fields.socialLink,action);
 }
 saved.fields.showSocialLink=false;
 assert.equal(completePageDocument('home',saved).fields.showSocialLink,false);
 assert.deepEqual(saved.fields.socialLink,{label:'Meet PSF',href:'/contact'});
});

test('collaborator framing fits square, tall and wide art and pans an enlarged logo to either edge', () => {
  for (const [w,h] of [[1600,481],[1080,1080],[300,1200],[1200,100],[480,160]]) {
    const placed = logoPlacement(w,h);
    const width = parseFloat(placed.width), height = parseFloat(placed.height);
    assert.ok(width <= 100 && height <= 100);
    assert.ok(Math.abs(3*width/height - w/h) < 1e-8);
    assert.ok(Math.abs(parseFloat(placed.left)*2 + width - 100) < 1e-8);
    assert.ok(Math.abs(parseFloat(placed.top)*2 + height - 100) < 1e-8);
  }
  assert.deepEqual(logoPlacement(480,160,{zoom:200,x:100,y:0}),{width:'200%',height:'200%',left:'-100%',top:'0%'});
});

test('protected timestamps use the same date, punctuation and midnight across rendering engines',()=>{
 const time='2026-12-01T19:04:09Z';
 assert.equal(formatPakistanDateTime(time),'2 Dec 2026, 00:04');
 assert.equal(formatShortDate('2026-08-31T20:04:00Z',true),'1 Sept');
 assert.equal(formatShortDate('2026-12-31T20:04:00Z'),'1 Jan 2027');
 assert.equal(formatPakistanDateTime(time,{seconds:true}),'02 Dec 2026, 00:04:09');
 assert.equal(formatPakistanDateTime(time,{omitYear:true}),'2 Dec, 00:04');
 assert.equal(formatPakistanDateTime(new Date('2026-08-31T20:22:00Z')),'1 Sept 2026, 01:22');
});

test('the invitation alias redirects before rendering the authenticated workspace',async()=>{
 const {GET,HEAD}=await import('../frontend/src/app/admin/users/invite/route');
 for(const method of [GET,HEAD]){
  const response=method();
  assert.equal(response.status,308);
  assert.equal(response.headers.get('Location'),'/admin/users/new');
  assert.match(response.headers.get('X-Robots-Tag')||'',/noindex/);
  assert.match(response.headers.get('Cache-Control')||'',/no-store/);
  assert.equal(await response.text(),'');
 }
});
