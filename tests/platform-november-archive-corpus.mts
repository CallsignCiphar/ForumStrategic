/** Read-only HTTP/data crawl of the real public archive. No accounts/private media are copied. */
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs/promises';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);assert.ok(process.env.ARTICLES_DIR?.endsWith('/full-public-archive'));
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Client}=require('pg'),db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();
const api='http://127.0.0.1:4000',site='http://www.localhost:3001',failures:any[]=[],assets=new Set<string>(),pdfs=new Set<string>(),latencies:number[]=[];let checks=0,apiArticles=0,pages=0,assetCount=0,pdfCount=0,bodyImages=0;
function check(value:unknown,context:string){checks++;if(!value)failures.push({context});}
async function fingerprint(){return(await db.query("select (select md5(string_agg(row_to_json(p)::text,'' order by id)) from posts p where source='archive') archive,(select count(*)::int from posts where source='archive') count,(select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) from id_cards c) cards")).rows[0];}const before=await fingerprint();
async function each<T>(items:T[],workers:number,task:(item:T)=>Promise<void>){let next=0;await Promise.all(Array.from({length:workers},async()=>{while(next<items.length){const item=items[next++];try{await task(item);}catch(error){failures.push({context:String(item),error:(error as Error).message});}}}));}
async function get(url:string){const start=performance.now(),response=await fetch(url,{signal:AbortSignal.timeout(60000),redirect:'manual'});latencies.push(performance.now()-start);return response;}
function image(value:any){if(!value?.url)return;const url=new URL(value.url,api);if(url.origin===api&&url.pathname.startsWith('/media/'))assets.add(url.href);}
async function checkArchiveMetadataBoundary() {
 const slug = 'streamlining-smes-in-pakistan-a-path-to-success';
 const folder = '2023-07-21__' + slug;
 const article = await (await get(api + '/v1/articles/' + slug)).json();
 assert.ok(article.blocks.length);
 assert.equal(article.pdfUrl, null);
 assert.equal(article.summary, '');
 assert.deepEqual(article.tags, []);
 assert.deepEqual(article.hashtags, []);
 assert.equal(article.provenance.legacyUrl, '');
 assert.equal(article.provenance.archiveUrl, '');
 assert.equal(article.modifiedAt, article.publishedAt);
 const markdown = await get(site + '/articles/' + slug + '.md');
 assert.equal(markdown.status, 200);
 assert.doesNotMatch(await markdown.text(), /^(?:published|updated):|#TeamPakistanStrategicForum/im);
 const legacyPdf = await get(api + '/media/pdf/' + folder);
 assert.equal(legacyPdf.status, 404);
 await legacyPdf.body?.cancel();
}
function bodyImage(value:{url:string;alt?:string},slug:string){
 image(value);bodyImages++;
 check(Boolean(value?.alt?.trim()),'Body image has a description '+slug+' '+value?.url);
}
try{
 await checkArchiveMetadataBoundary();
 const rows=(await db.query("select slug,published_at from posts where source='archive' and status='published' and active and deleted_at is null and purged_at is null order by slug")).rows;check(rows.length===421,'All421 preserved original archive rows are published.');
 const first=await get(api+'/v1/articles?pageSize=50'),feed=await first.json(),slugs=new Set(feed.items.map((item:any)=>item.slug));check(first.status===200,'Public catalogue status');for(let page=2;page<=feed.pageCount;page++){const response=await get(api+'/v1/articles?pageSize=50&page='+page),data=await response.json();check(response.status===200,'Catalogue page '+page);for(const item of data.items)slugs.add(item.slug);}for(const row of rows)check(slugs.has(row.slug),'Public catalogue includes '+row.slug);
 await each(rows,3,async(row:any)=>{const route='/v1/articles/'+encodeURIComponent(row.slug),response=await get(api+route);check(response.status===200,'Article API status '+row.slug);if(response.status!==200){await response.body?.cancel();return;}const article=await response.json();apiArticles++;check(article.slug===row.slug,'Stable slug '+row.slug);check(article.status==='full','Full article body '+row.slug);check(Array.isArray(article.blocks)&&article.blocks.length>0,'Nonempty original body '+row.slug);if(row.published_at)check(Number.isFinite(Date.parse(article.publishedAt))&&Date.parse(article.publishedAt)===row.published_at.getTime(),'Original publication instant '+row.slug);image(article.image);image(article.heroImage);image(article.coverImage);for(const block of article.blocks||[]){if(block.type==='image')bodyImage(block.image||block,row.slug);if(block.type==='gallery')for(const item of block.images||[])bodyImage(item,row.slug);}if(article.pdfUrl){const url=new URL(article.pdfUrl,api);check(url.origin===api&&url.pathname.startsWith('/media/pdf/'),'Owned public PDF URL '+row.slug);if(url.origin===api&&url.pathname.startsWith('/media/pdf/'))pdfs.add(url.href);}
  let page=await get(site+'/articles/'+encodeURIComponent(row.slug));
  if(row.slug==='571'){
   const expected=new URL('/articles/exclusive-report-on-pakistans-missile-arsenal-land-air-sea-both-conventional-nuclear',site);
   const location=new URL(page.headers.get('location')||'',site);
   check(page.status===301&&location.href===expected.href,'Numeric archive permalink retains a permanent local redirect');
   if(page.status===301&&location.href===expected.href){await page.body?.cancel();page=await get(expected.href);}
  }
  check(page.status===200,'Public HTML status '+row.slug);check(/noindex/.test(page.headers.get('x-robots-tag')||''),'Indexing remains off '+row.slug);if(page.status===200){const html=await page.text();pages++;check(/<h1[\s>]/.test(html),'Actual article heading '+row.slug);check(!html.includes('This publication is no longer available')&&!html.includes('Internal Server Error'),'No error fallback '+row.slug);}else await page.body?.cancel();
 });
 await each([...assets],4,async(url:string)=>{const response=await get(url);check(response.status===200,'Public archive image '+url);check((response.headers.get('content-type')||'').startsWith('image/'),'Image response type '+url);await response.body?.cancel();assetCount++;});
 await each([...pdfs],3,async(url:string)=>{const response=await get(url);check(response.status===200,'Public archive PDF '+url+' HTTP '+response.status);check((response.headers.get('content-type')||'').startsWith('application/pdf'),'PDF response type '+url);const reader=response.body?.getReader(),first=await reader?.read();check(!!first?.value&&Buffer.from(first.value).subarray(0,5).toString()==='%PDF-','PDF file signature '+url);await reader?.cancel();pdfCount++;});
 assert.deepEqual(await fingerprint(),before);checks++;latencies.sort((a,b)=>a-b);const receipt={observedAt:new Date().toISOString(),environment:'owned loopback QA with public-only staging file copy',passed:failures.length===0,checks,archiveRows:rows.length,apiArticles,htmlPages:pages,publicImages:assetCount,bodyImages,publicPdfs:pdfCount,archiveAndCardsUnchanged:true,indexing:false,httpLatencyMs:{note:'Local '+(process.env.QA_WEB_MODE==='production'?'optimized next start':'development')+' HTTP observation, not a browser performance/production benchmark',p50:Math.round(latencies[Math.floor(latencies.length*.5)]||0),p95:Math.round(latencies[Math.floor(latencies.length*.95)]||0)},failures,limits:['Native all-article inspection, browser Lighthouse, exact-source CI and staging acceptance remain separate.','No private account, ID-card, database or media volume was copied from the VPS.'],productionChanged:false,stagingChanged:false};await fs.writeFile(new URL('../docs/platform-november-2026/ARCHIVE-CORPUS-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify({...receipt,failures:failures.slice(0,12)}));assert.equal(failures.length,0,'Full public corpus failures are recorded in ARCHIVE-CORPUS-VERIFICATION.json');
}finally{assert.deepEqual(await fingerprint(),before);await db.end();}
