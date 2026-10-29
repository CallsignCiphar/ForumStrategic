/** Publishing a V2 document must retain both editable eyebrow copy and update metadata. */
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {copyDocument} from '../packages/site-content/src/index.ts';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg');
for(const key of ['DATABASE_URL','DATABASE_OWNER_URL']){
 const url=new URL(process.env[key]!);
 assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');
}
assert.ok(!process.env.RESEND_API_KEY);
const web=new URL(process.env.FRONTEND_INTERNAL_URL!);assert.ok(['localhost','www.localhost','127.0.0.1'].includes(web.hostname));assert.equal(web.port,'3001');assert.equal(web.protocol,'http:');assert.ok(process.env.REVALIDATE_SECRET);
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL});
const id=randomUUID(),role=randomUUID(),token=randomBytes(32).toString('base64url'),marker='v2-document-controls-'+Date.now();
let report:any;
let checks=0,ownsPage=false,ownsAbout=false,ownsUser=false,ownsRole=false;
const eq=(a:unknown,b:unknown,note='')=>{assert.deepEqual(a,b,note);checks++;};
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const archive=await digest();eq(archive.n,421);
async function request(path:string,method='GET',body?:unknown){
 const r=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+token,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)}),value=await r.json();eq(r.status,200,path+': '+value.error?.message);return value;
}
try{
 eq((await db.query("select key from site_pages where key='peer-review'")).rowCount,0,'Never overwrite editorial content');
 await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,'Local document controls fixture','!',now(),true)",[id,marker+'@example.invalid']);ownsUser=true;
 await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Local document controls fixture',ARRAY['cms.edit','cms.publish'],3)",[role,marker]);ownsRole=true;
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,createHash('sha256').update(token).digest('hex')]);
 const content=copyDocument('peer-review');content.fields.eyebrow='Editorial process '+marker;
 ownsPage=true;const saved=await request('/admin/cms/pages/peer-review','PUT',{version:1,content,reason:'Verify editable document copy remains visible alongside publication metadata.'});
 const published=await request('/admin/cms/pages/peer-review/publish','POST',{version:saved.version,reason:'Isolated local check of V2 document heading metadata.'});
 const r=await fetch('http://www.localhost:3001/research/peer-review',{signal:AbortSignal.timeout(30000)}),html=await r.text();eq(r.status,200);
 const header=html.match(/<header class="pol-header">([\s\S]*?)<\/header>/)?.[1];assert.ok(header);checks++;
 eq(header!.includes(String(content.fields.eyebrow)),true,'Published update metadata must not suppress editable eyebrow');
 eq(header!.includes('Last updated'),true);eq(header!.includes(published.publishedAt),true);
 eq((html.match(/<h1\b/g)||[]).length,1);eq((html.match(/<main\b/g)||[]).length,1);
 eq((r.headers.get('x-robots-tag')||'').includes('noindex'),true);eq(await digest(),archive);
 eq((await db.query("select key from site_pages where key='about'")).rowCount,0,'Never overwrite About content');
 const about=copyDocument('about');about.fields.eyebrow='';about.fields.accent='Measured evidence '+marker;
 ownsAbout=true;const aboutSaved=await request('/admin/cms/pages/about','PUT',{version:1,content:about,reason:'Verify optional hero copy controls after V2 migration.'});
 await request('/admin/cms/pages/about/publish','POST',{version:aboutSaved.version,reason:'Isolated local check of the existing About hero controls.'});
 const aboutResponse=await fetch('http://www.localhost:3001/about',{signal:AbortSignal.timeout(30000)}),aboutHtml=await aboutResponse.text();eq(aboutResponse.status,200);
 const hero=aboutHtml.match(/<header class="institutional-hero[^"]*">([\s\S]*?)<\/header>/)?.[1];assert.ok(hero);checks++;
 eq(hero!.includes(String(about.fields.accent)),true,'About title accent remains editable and visible');
 eq(hero!.includes('class="eyebrow"'),false,'An empty optional eyebrow stays hidden');
 eq(hero!.includes(String(about.fields.lede)),true,'V2 mission headline remains visible');eq(hero!.includes(String(about.fields.title)),true,'CMS title remains in its breadcrumb');
 report={schemaVersion:1,checkedAt:new Date().toISOString(),passed:true,checks,environment:'isolated local production builds',coverage:['Real CMS publication of an owned process document','Editable eyebrow and original update time both render','About accent remains visible and empty eyebrow stays hidden','Single h1/main, noindex and exact archive preservation'],productionChanged:false};
}finally{
 if(ownsAbout){await db.query("delete from site_page_revisions where page_key='about'");await db.query("delete from site_pages where key='about'");}
 if(ownsPage){await db.query("delete from site_page_revisions where page_key='peer-review'");await db.query("delete from site_pages where key='peer-review'");}
 if(ownsUser)await db.query('delete from users where id=$1',[id]);
 if(ownsRole)await db.query('delete from platform_roles where id=$1',[role]);
 const invalidated=await fetch(web.origin+'/api/revalidate',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+process.env.REVALIDATE_SECRET},body:JSON.stringify({tags:['pages','policies','home']}),signal:AbortSignal.timeout(10000)});assert.equal(invalidated.status,200,'Restore clean local CMS caches after fixture removal');checks++;
 assert.deepEqual(await digest(),archive);await db.end();
}

if(report){report.checks=checks;await writeFile('../docs/platform-v2/document-controls-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,checks,productionChanged:false}));}
