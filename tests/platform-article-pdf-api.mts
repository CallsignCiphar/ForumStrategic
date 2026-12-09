/** Branded article and report PDFs: public download, safe image paths, and nothing for pages that are not live. */
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
const require=createRequire(path.resolve('package.json'));
const {PDFDocument}=require('pdf-lib');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const {inlineRuns,readPublicImage}=await import('../backend/src/server/article-pdf');
const base='http://localhost:4000/v1',ip='127.69.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250);let checks=0;
const get=(p:string)=>fetch(base+p,{headers:{Origin:'http://www.localhost:3001','x-forwarded-for':ip}});

// Inline markup becomes styled runs; entities decode and unknown tags are dropped.
const runs=inlineRuns('Plain <strong>bold</strong> and <a href="https://example.com">a link</a> &amp; more<br>next &#8211; &lt;tag&gt;');
assert.deepEqual(runs.map(r=>[r.text,r.bold,r.link]),[['Plain ',false,false],['bold',true,false],[' and ',false,false],['a link',false,true],[' & more',false,false],['\n',false,false],['next – <tag>',false,false]]);checks++;

// Image paths are limited to the two public media roots; traversal and other schemes read nothing.
for(const url of ['/media/posts/../../etc/passwd','/media/posts/..%2f..%2fetc/passwd','/media/uploads/../../.env','file:///etc/passwd','/etc/passwd','/media/uploads/2026/12/not-a-real-key.png','/media/posts/folder/file.svg'])assert.equal(await readPublicImage(url),null,url);checks++;

// A live article downloads as a branded PDF with its title, and repeat requests give the same file.
const list=await (await get('/articles?pageSize=5')).json();
const article=list.items.find((a:{publicationKind?:string})=>!a.publicationKind||a.publicationKind==='article')||list.items[0];
assert.ok(article,'The disposable database needs at least one published article.');
const first=await get('/articles/'+article.slug+'/pdf');assert.equal(first.status,200);
assert.equal(first.headers.get('content-type'),'application/pdf');assert.match(first.headers.get('content-disposition')||'',/^attachment; filename="psf-[a-z0-9-]+\.pdf"$/);assert.equal(first.headers.get('x-content-type-options'),'nosniff');
const bytes=Buffer.from(await first.arrayBuffer());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
const pdf=await PDFDocument.load(bytes,{updateMetadata:false});assert.ok(pdf.getPageCount()>=1);assert.equal(pdf.getTitle(),article.title);assert.equal(pdf.getProducer(),'Pakistan Strategic Forum');checks++;
const second=Buffer.from(await (await get('/articles/'+article.slug+'/pdf')).arrayBuffer());assert.ok(second.equals(bytes),'The cached file is returned unchanged.');checks++;

// Unknown or malformed slugs get no PDF.
assert.equal((await get('/articles/no-such-article-'+Date.now()+'/pdf')).status,404);
assert.equal((await get('/articles/'+'x'.repeat(300)+'/pdf')).status,404);checks++;
console.log(JSON.stringify({passed:true,checks}));
process.exit(0);
