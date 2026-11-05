/** HTTP render acceptance, including streamed error boundaries that can retain status 200. */
import assert from 'node:assert/strict';
import {PAGE_TEMPLATES,richTextToBlocks} from '../packages/site-content/src/index.ts';
const plain=(s:string)=>s.replace(/<[^>]*>/g,'').replace(/&#(?:x([\da-f]+)|(\d+));/gi,(_,h,d)=>String.fromCodePoint(parseInt(h||d,h?16:10))).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;|&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
function localBase(value:string){const url=new URL(value);assert(['localhost','127.0.0.1','www.localhost'].includes(url.hostname));assert(url.protocol==='http:');return url.origin;}
export async function verifyPublicPageRendering(apiBase:string,webBase:string,options:{removedSlug?:string}={}){
 const api=localBase(apiBase),web=localBase(webBase),results:{key:string;path:string;status:number;heading:string}[]=[];
 let documentBodyChecks=0;
 const inline=(value:string)=>value.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\[([^\]]+)\]\(([^)]+)\)/g,'$1').replace(/\s+/g,' ').trim();
 const blockTexts=(block:any):string[]=>typeof block==='string'?[block]:block.list?block.list:block.note?[block.note]:[...block.table.head,...block.table.rows.flat()];
 const templates=PAGE_TEMPLATES.filter(p=>p.path!=='/'&&!p.path.startsWith('/cms-state/')&&!['verification','maintenance'].includes(p.key));
 for(const template of templates){
  const response=await fetch(api+'/v1/pages/'+template.key,{signal:AbortSignal.timeout(10000)});assert.equal(response.status,200,'API '+template.key);const page=await response.json();
  // Corrections intake and its preserved policy now have distinct public routes.
  const renderPath=template.key==='corrections'?'/corrections-policy':template.path;
  const r=await fetch(web+renderPath,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(20000)}),html=await r.text();assert.equal(r.status,200,template.path);
  const headings=[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m=>plain(m[1]));assert.equal(headings.length,1,template.path+' heading count');
  // November About uses the editable title plus accent; lede remains body copy.
  const expected=plain(page.content.fields.title);assert(headings[0].includes(expected),template.path+' rendered error/fallback or wrong title: '+headings[0]);
  assert.equal((html.match(/<main\b/gi)||[]).length,1,template.path+' main landmark');
  assert((r.headers.get('x-robots-tag')||'').includes('noindex')||/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html),template.path+' indexing guard');
  assert(!/Error reference:|We couldn.t load this page|This page is temporarily unavailable/.test(plain(html)),template.path+' error boundary');
  if(template.key==='peer-review'||template.key==='collaborations')assert(!html.includes('Frequently asked questions'),template.key+' must not require optional FAQ fields');
  if(template.policy||template.key==='peer-review'){
   const article=html.match(/<article\b[^>]*class="pol-body"[^>]*>([\s\S]*?)<\/article>/i)?.[1];assert(article,template.key+' reading body');const body=plain(article);
   for(const [index,section] of page.content.fields.sections.entries()){
    assert(body.includes(inline(section.title)),template.key+' section heading');documentBodyChecks++;
    for(const block of richTextToBlocks(section.body))for(const text of blockTexts(block)){assert(body.includes(inline(text)),template.key+' missing policy/process text: '+JSON.stringify(inline(text).slice(0,180)));documentBodyChecks++;}
    const id=template.policy?section.id:'review-section-'+(index+1);assert(html.includes('href="#'+id+'"')&&html.includes('id="'+id+'"'),template.key+' working contents target');documentBodyChecks++;
   }
   if(template.policy){const structured=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(m=>{const doc=JSON.parse(m[1]);return doc['@graph']||[doc];});assert(structured.some(node=>node['@type']==='WebPage'&&node.genre===page.content.fields.kicker),template.key+' editable metadata category');documentBodyChecks++;const summary=html.match(/<p class="pol-summary">([\s\S]*?)<\/p>/)?.[1];assert(summary&&plain(summary).includes(inline(page.content.fields.summary)),template.key+' preserved rendered summary in the V2 header');for(const point of page.content.fields.inShort){assert(body.includes(inline(point.text)),template.key+' preserved summary point');documentBodyChecks++;}}
   if(template.key==='peer-review'&&!page.publishedAt){const header=html.match(/<header class="pol-header">([\s\S]*?)<\/header>/)?.[1]||'';assert(!header.includes('Last updated'),'unpublished default must not invent an update date');documentBodyChecks++;}
  }
  results.push({key:template.key,path:renderPath,status:r.status,heading:headings[0]});
 }
 const notFound=await(await fetch(api+'/v1/pages/not-found')).json(),failureStates=[];
 for(const path of ['/__psf_qa_missing_route__','/articles/psf-qa-missing-article']){
  const response=await fetch(web+path,{headers:{Accept:'text/html'},redirect:'manual',signal:AbortSignal.timeout(20000)}),html=await response.text();if(response.status!==404){let availability:unknown=null;if(path.startsWith('/articles/'))availability=await(await fetch(api+'/v1/articles/'+path.split('/').at(-1)+'/availability')).json();throw Error(JSON.stringify({path,status:response.status,headers:Object.fromEntries([...response.headers].filter(([key])=>['location','x-middleware-rewrite','x-nextjs-rewritten-path','x-robots-tag'].includes(key))),headings:[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m=>plain(m[1])),availability}));}
  const headings=[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m=>plain(m[1]));assert.deepEqual(headings,[notFound.content.fields.title],path+' real404 heading');
  assert.equal((html.match(/<main\b/gi)||[]).length,1,path+' single main');assert(html.includes('public-failure-document')&&html.includes('aria-label="Explore PSF"')&&html.includes('href="/newsroom"')&&html.includes('action="/search"'),path+' independent recovery navigation/search');
  assert((response.headers.get('x-robots-tag')||'').includes('noindex')||/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html),path+' noindex');
  failureStates.push({path,status:response.status});
 }
 if(options.removedSlug){
  assert(/^[a-z0-9-]+$/.test(options.removedSlug));const path='/articles/'+options.removedSlug,response=await fetch(web+path,{headers:{Accept:'text/html'},redirect:'manual',signal:AbortSignal.timeout(20000)}),html=await response.text(),gone=await(await fetch(api+'/v1/pages/gone')).json();assert.equal(response.status,410,path+' removed publication');assert.deepEqual([...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m=>plain(m[1])),[gone.content.fields.title]);assert.equal((html.match(/<main\b/gi)||[]).length,1);assert(!html.includes('CI removed publication fixture'),'removed private title must not leak into navigation or body');assert((response.headers.get('x-robots-tag')||'').includes('noindex'));failureStates.push({path:'/articles/:removed-fixture',status:410,kind:'removed-publication'});
 }
 for(const path of ['/cms-state/gone','/maintenance']){
  const denied=await fetch(web+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});assert.equal(denied.status,404,path+' anonymous/inactive denial');const deniedBody=await denied.text();assert.equal((deniedBody.match(/<main\b/gi)||[]).length,1,path+' readable denial document');assert.equal((deniedBody.match(/<h1\b/gi)||[]).length,1,path+' recovery heading');assert(!deniedBody.includes('id=\"__next_error__\"'),path+' must not produce an empty streamed error');assert(!deniedBody.includes('Saved draft preview')&&!deniedBody.includes('data-cms-preview'),'denied preview must not render private content');failureStates.push({path,status:denied.status,kind:'guarded-route-denial'});
 }
 assert(results.some(r=>r.key==='peer-review'));assert(results.some(r=>r.key==='collaborations'));assert(results.some(r=>r.key==='submit-paper'));
 return{passed:true,pages:results.length,results,failureStates,documentBodyChecks,scope:'Actual server-rendered public template headings, no streamed error fallback, one main landmark and noindex; browser states are separate'};
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
 const result=await verifyPublicPageRendering(process.env.QA_API_BASE||'http://localhost:4000',process.env.QA_WEB_BASE||'http://www.localhost:3001');
 console.log(JSON.stringify(result));
}
