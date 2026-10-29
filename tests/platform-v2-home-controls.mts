/** V1 CMS switches must remain independent after the V2 home sections are combined. */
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
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL});
const id=randomUUID(),role=randomUUID(),token=randomBytes(32).toString('base64url'),marker='v2-home-controls-'+Date.now();
let report:Record<string,unknown>|undefined;
let checks=0,ownsPage=false,ownsUser=false,ownsRole=false;
const eq=(a:unknown,b:unknown,note='')=>{assert.deepEqual(a,b,note);checks++;};
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const archive=await digest();eq(archive.n,421);
async function request(path:string,method='GET',body?:unknown){
 const r=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+token,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)}),value=await r.json();eq(r.status,200,path+': '+value.error?.message);return value;
}
try{
 eq((await db.query("select key from site_pages where key='home'")).rowCount,0,'Never overwrite saved editorial content');
 await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,'Local home controls fixture','!',now(),true)",[id,marker+'@example.invalid']);ownsUser=true;
 await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Local home controls fixture',ARRAY['cms.edit'],3)",[role,marker]);ownsRole=true;
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,createHash('sha256').update(token).digest('hex')]);
 let version=1;
 for(const [showResearch,showProcess] of [[false,true],[true,false],[true,true],[false,false]]){
  const page=copyDocument('home');
  page.fields.researchTitle='Research heading '+marker;page.fields.researchLede='Research introduction '+marker;
  page.fields.researchLink={href:'/research',label:'Explore research '+marker};
  page.fields.processTitle='Process heading '+marker;page.fields.processLede='Process introduction '+marker;
  page.fields.showResearch=showResearch;page.fields.showProcess=showProcess;
  ownsPage=true;
  const saved=await request('/admin/cms/pages/home','PUT',{version,content:page,reason:'Verify independent existing homepage switches after V2 migration.'});version=saved.version;
  const preview=await request('/admin/cms/pages/home/preview','POST',{version});
  assert.ok(preview.url.startsWith('/?'));checks++;
  const r=await fetch('http://www.localhost:3001'+preview.url,{headers:{Accept:'text/html',Cookie:['psf_session','__Secure-psf_session','__Host-psf_session'].map(k=>k+'='+token).join('; ')},signal:AbortSignal.timeout(30000)}),html=await r.text();
  eq(r.status,200);eq((html.match(/<main\b/g)||[]).length,1);
  // Examine rendered markup rather than serialized React/CMS payloads.
  const visible=html.replace(/<script\b[\s\S]*?<\/script>/gi,'');
  for(const key of ['researchTitle','researchLede'])eq(visible.includes(String(page.fields[key])),showResearch,key+' respects showResearch');
  eq(visible.includes(String((page.fields.researchLink as {label:string}).label)),showResearch,'Research action respects showResearch');
  for(const key of ['processTitle','processLede'])eq(visible.includes(String(page.fields[key])),showProcess,key+' respects showProcess');
  eq((visible.match(/<ol[^>]*aria-labelledby="research-process-heading"/g)||[]).length,showProcess?1:0,'Process stages retain their accessible name');
  eq(visible.includes('class="home-research"'),showResearch||showProcess,'No empty combined section');
  assert.ok((r.headers.get('x-robots-tag')||'').includes('noindex'));checks++;
  const denied=await fetch('http://www.localhost:3001'+preview.url,{signal:AbortSignal.timeout(30000)});eq(denied.status,401,'Draft remains private');
 }
 eq((await request('/pages/home')).publishedAt,null,'Preview edits were not published');
 eq(await digest(),archive);
 report={schemaVersion:1,checkedAt:new Date().toISOString(),environment:'isolated local production builds',passed:true,checks,coverage:['All four independent research/process CMS flag combinations','Editable section copy and action visibility','Named process stages and no empty combined section','Private draft preview and noindex','Draft never published; full421 archive rows unchanged'],productionChanged:false};
}finally{
 if(ownsPage){await db.query("delete from site_page_revisions where page_key='home'");await db.query("delete from site_pages where key='home'");}
 if(ownsUser)await db.query('delete from users where id=$1',[id]);
 if(ownsRole)await db.query('delete from platform_roles where id=$1',[role]);
 assert.deepEqual(await digest(),archive);await db.end();
}

if(report){await writeFile('../docs/platform-v2/home-controls-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,checks,archiveUnchanged:true,productionChanged:false}));}
