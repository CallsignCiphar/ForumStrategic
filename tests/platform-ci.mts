import {PLATFORM_PERMISSIONS} from '../backend/src/server/platform-permissions.ts';
import {verifyNovemberTransitionBoundaries} from './november-transition-boundaries.mts';
/** Fresh-schema CI acceptance. Only disposable local databases are ever created or dropped. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {verifyPublicPageRendering} from './platform-public-page-rendering.mts';
import {verifyHomeCmsPublishing} from './home-cms-publishing.mts';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const root=path.resolve(import.meta.dirname,'..'),owner=new URL(process.env.DATABASE_OWNER_URL!),app=new URL(process.env.DATABASE_URL!);
for(const u of [owner,app]){assert.ok(['localhost','127.0.0.1'].includes(u.hostname));assert.equal(u.port,'5433');assert.ok(['/postgres','/psf_platform_v1'].includes(u.pathname));}
assert.equal(owner.username,'psf_owner');assert.equal(app.username,'psf_app');assert.equal(owner.host,app.host);
const database='psf_ci_'+randomBytes(8).toString('hex'),adminUrl=new URL(owner);adminUrl.pathname='/postgres';
const admin=new Client({connectionString:adminUrl.toString()}),databaseOwner=new URL(owner),databaseApp=new URL(app);databaseOwner.pathname=databaseApp.pathname='/'+database;
await admin.connect();let created=false,checks=0,api:ReturnType<typeof spawn>|undefined,web:ReturnType<typeof spawn>|undefined,client:any,ownerClient:any;
const log=fs.openSync('/tmp/psf-ci-api.private.log','w',0o600);
async function run(command:string,args:string[],env:NodeJS.ProcessEnv){await new Promise<void>((resolve,reject)=>{const child=spawn(command,args,{cwd:root,env,stdio:['ignore',log,log]});child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error('CI subprocess failed; inspect private local log')));});}
const env={...process.env,DATABASE_URL:databaseApp.toString(),DATABASE_OWNER_URL:databaseOwner.toString(),RUN_MIGRATIONS:'false',SESSION_SECRET:randomBytes(48).toString('hex'),APP_ORIGINS:'http://www.localhost:3001',SITE_URL:'http://www.localhost:3001',API_PUBLIC_URL:'http://localhost:4110',COOKIE_DOMAIN:'',RESEND_API_KEY:'',SMTP_URL:'',TURNSTILE_SECRET_KEY:'',YOUTUBE_API_KEY:'',CLAMD_HOST:'',OPS_HEALTH_TOKEN:randomBytes(32).toString('hex'),ALLOW_INDEXING:'false',NEXT_PUBLIC_SHOW_PREVIEW:'false',ARTICLES_DIR:path.join(root,'articles','posts'),MEDIA_DIR:'/tmp/psf-ci-media-'+database};
async function request(endpoint:string,expected:number,token='',method='GET',data?:unknown,origin='http://www.localhost:3001'){
 let r:Response;try{r=await fetch('http://127.0.0.1:4110/v1'+endpoint,{method,headers:{Origin:origin,...token?{Authorization:'Bearer '+token}:{},...data?{'Content-Type':'application/json'}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)});}catch(error){throw new Error('CI HTTP request failed: '+method+' '+endpoint,{cause:error});}assert.equal(r.status,expected,method+' '+endpoint);checks++;return r;
}
async function fixture(role:string,mfa=true){const u=(await client.query('insert into users(email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,now(),$4) returning id',['ci-'+randomBytes(8).toString('hex')+'@example.invalid','!','CI boundary fixture',mfa])).rows[0];if(role!=='reader')await client.query('insert into user_roles(user_id,role) values($1,$2)',[u.id,role]);const token=randomBytes(32).toString('base64url');await client.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[u.id,createHash('sha256').update(token).digest('hex')]);return{id:u.id,token};}
try{
 assert.equal((await admin.query('select 1 from pg_database where datname=$1',[database])).rowCount,0);
 await admin.query('CREATE DATABASE '+database+' OWNER psf_owner TEMPLATE template0');created=true;
 ownerClient=new Client({connectionString:databaseOwner.toString()});await ownerClient.connect();
 // The CI service bootstraps only this row-writing role; existing local role is never changed.
 if(!(await admin.query("select 1 from pg_roles where rolname='psf_app'")).rowCount){assert.equal(process.env.GITHUB_ACTIONS,'true');await admin.query("CREATE ROLE psf_app LOGIN PASSWORD 'ci-disposable-app-only'");}
 await ownerClient.query('REVOKE ALL ON SCHEMA public FROM PUBLIC; GRANT USAGE ON SCHEMA public TO psf_app; ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO psf_app; ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT USAGE,SELECT ON SEQUENCES TO psf_app; CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pg_trgm;');
 const migrate=['--import','./backend/node_modules/tsx/dist/loader.mjs','backend/src/db/migrate.ts'];await run(process.execPath,migrate,env);
 const journal=JSON.parse(fs.readFileSync(path.join(root,'backend/src/db/migrations/meta/_journal.json'),'utf8'));
 const first=(await ownerClient.query('select count(*)::int n,md5(string_agg(hash,\',\' order by id)) digest from drizzle.__drizzle_migrations')).rows[0];assert.equal(first.n,journal.entries.length);checks++;
 await run(process.execPath,migrate,env);assert.deepEqual((await ownerClient.query('select count(*)::int n,md5(string_agg(hash,\',\' order by id)) digest from drizzle.__drizzle_migrations')).rows[0],first);checks++;
 client=new Client({connectionString:databaseApp.toString()});await client.connect();
 for(const table of ['users','posts','submissions']){assert.equal((await client.query('select count(*)::int n from '+table)).rows[0].n,0);checks++;}
 const grants=(await client.query("select has_table_privilege(current_user,'audit_log','INSERT') i,has_table_privilege(current_user,'audit_log','UPDATE') u,has_table_privilege(current_user,'audit_log','DELETE') d,has_table_privilege(current_user,'audit_log','TRUNCATE') t,has_schema_privilege(current_user,'public','CREATE') c")).rows[0];assert.deepEqual(grants,{i:true,u:false,d:false,t:false,c:false});checks++;
 const superUser=await fixture('super_admin'),reader=await fixture('reader'),noMfa=await fixture('super_admin',false),reviewerUser=await fixture('reviewer');
 api=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port','4110','--hostname','127.0.0.1'],{cwd:path.join(root,'backend'),env,stdio:['ignore',log,log]});
 let ready=false;for(let n=0;n<80;n++){if(api.exitCode!==null)throw Error('Fresh database API exited');try{if((await fetch('http://127.0.0.1:4110/v1/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);checks++;
 // Use the same canonical hostname for requests and SITE_URL. Next normalises IP aliases
 // to localhost in rewrite targets; an alias would test an external proxy instead of the app.
 web=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port','3011','--hostname','localhost'],{cwd:path.join(root,'frontend'),env:{...env,API_URL:'http://127.0.0.1:4110',SITE_URL:'http://localhost:3011'},stdio:['ignore',log,log]});
 let webReady=false;for(let n=0;n<80;n++){if(web.exitCode!==null)throw Error('Fresh database website exited');try{if((await fetch('http://localhost:3011/sign-in',{signal:AbortSignal.timeout(1000)})).ok){webReady=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(webReady);checks++;
 const removedSlug='psf-ci-removed-'+randomBytes(6).toString('hex');await client.query("insert into posts(slug,source,status,title,topic,published_at,deleted_at,deleted_from_status) values($1,'studio','deleted','CI removed publication fixture','national-affairs',now()-interval '1 day',now(),'published')",[removedSlug]);
 const transitionBoundaries=await verifyNovemberTransitionBoundaries(ownerClient,'http://127.0.0.1:4110/v1','all','http://localhost:3011');checks+=transitionBoundaries.checks;console.log(JSON.stringify({transitionBoundaries}));
 const initialResearch=(await(await request('/admin/settings/modules',200,superUser.token)).json());
 for(const path of ['/research','/research/peer-review','/portal/reviews']){const disabled=await fetch('http://localhost:3011'+path,{redirect:'manual',headers:{Cookie:'__Host-psf_session='+superUser.token}});assert.equal(disabled.status,404,path+' research off');checks++;}
 const enableResearch=await request('/admin/settings/modules',200,superUser.token,'PUT',{version:initialResearch.version,value:{research:{enabled:true}},reason:'CI enables research only in its disposable database to verify actual public/private rendering.'});assert.equal((await enableResearch.json()).value.research.enabled,true);checks++;
 const rendered=await verifyPublicPageRendering('http://127.0.0.1:4110','http://localhost:3011',{removedSlug});assert.ok(rendered.passed);checks+=rendered.pages;console.log(JSON.stringify({publicTemplates:rendered.pages,documentBodyChecks:rendered.documentBodyChecks,failureAndDeniedRoutes:rendered.failureStates.length,renderedPageErrors:0,noindex:true}));

 // Check the production renderer. List-first visitors must not download globe art.
 for(const view of ['', '?view=list', '?view=list&range=all&types=&layers=']){
  const response=await fetch('http://localhost:3011/global-watch'+view);
  assert.equal(response.status,200);
  const html=await response.text();
  const {parse}=createRequire(new URL('../frontend/package.json',import.meta.url))('next/dist/compiled/node-html-parser');
  const switcher=parse(html).querySelector('form[aria-label="Coverage view"]');
  assert.equal(switcher?.getAttribute('method')?.toLowerCase(),'get');
  assert.equal(switcher.getAttribute('action').split('#')[0],'/global-watch');
  assert.equal(switcher.querySelector('button[name="view"][value="list"]')?.getAttribute('aria-pressed'),String(view.includes('view=list')));
  assert.deepEqual(switcher.querySelectorAll('input[type="hidden"]').map((i:{getAttribute:(key:string)=>string})=>[i.getAttribute('name'),i.getAttribute('value')]),[...new URLSearchParams(view)].filter(([key])=>key!=='view'));
  assert.equal(html.includes('data:image/avif;base64,'),view==='');
  assert.ok(!html.includes('\\\"land\\\":'), 'World geometry belongs in the cacheable map resource');
  checks+=7;
 }
 const {rows:[logo]}=await client.query("insert into media (storage_key,file_key,original_name,mime,bytes,width,height,sha256,alt) values ('ci/partner.svg','ci/partner.svg','partner.svg','image/svg+xml',120,400,400,$1,'Square partner logo') returning id",['0'.repeat(64)]);
 await verifyHomeCmsPublishing(request,'http://localhost:3011',superUser.token,reader.token,logo.id);checks++;
 assert.equal((await (await request('/auth/me',200)).json()).user,null);checks++;
 for(const endpoint of ['/admin/users','/admin/roles','/admin/settings/operations','/admin/settings/email/delivery','/admin/inbox','/admin/activity-logs','/admin/ads/campaigns','/admin/overview/export?section=traffic']){
  await request(endpoint,401);await request(endpoint,403,reader.token);await request(endpoint,403,noMfa.token);
 }
 await request('/admin/cms/pages',409,superUser.token,'POST',{template:'SECTIONS',title:'Reserved metadata URL',slug:'opengraph-image',reason:'CI verifies registered metadata routes cannot be shadowed by CMS pages.'});
 const overviewCsv=await request('/admin/overview/export?section=traffic',200,superUser.token);assert.ok((overviewCsv.headers.get('content-type')||'').includes('text/csv'));assert.ok((await overviewCsv.text()).includes('Daily unique visitors'));checks+=2;
 await request('/admin/overview/export?section=cities&format=png',400,superUser.token);
 const roles=await (await request('/admin/roles',200,superUser.token)).json();
 const addedPermissions=['users.change_email','users.soft_delete','settings.modules','settings.maintenance','gallery.deactivate'];
 assert.equal(roles.permissions.length,77+addedPermissions.length);
 assert.deepEqual([...roles.permissions].sort(),[...PLATFORM_PERMISSIONS].sort());
 for(const permission of addedPermissions)assert.ok(roles.permissions.includes(permission),permission);
 checks+=2+addedPermissions.length;
 await request('/admin/settings/operations',200,superUser.token);await request('/health/jobs',404);await request('/health/jobs',404,'invalid');await request('/health/jobs',503,env.OPS_HEALTH_TOKEN);
 await request('/auth/login',403,'','POST',{email:'ci@example.invalid',password:'irrelevant'},'https://outside.invalid');
 await request('/auth/reset/inspect',403,'','POST',{token:'a'.repeat(43)},'https://outside.invalid');
 await request('/auth/reset/inspect',400,'','POST',{token:''});
 const resetLink=await request('/auth/reset/inspect',400,'','POST',{token:'a'.repeat(43)});assert.equal(resetLink.headers.get('cache-control'),'no-store');assert.equal(resetLink.headers.get('referrer-policy'),'no-referrer');checks+=2;
 const unavailable=await resetLink.json();assert.equal(unavailable.error.code,'reset_link_unavailable');assert.equal(unavailable.error.field,'token');checks+=2;
 const large=await fetch('http://127.0.0.1:4110/v1/auth/login',{method:'POST',headers:{Origin:env.APP_ORIGINS,'Content-Type':'application/json'},body:JSON.stringify({email:'ci@example.invalid',password:'x'.repeat(210000)})});assert.equal(large.status,413);checks++;
 // Launch visibility is tested on this disposable database only; it never changes indexing.
 for(const actor of ['',reader.token,noMfa.token])await request('/admin/settings/launch',actor?403:401,actor);
 const launch=(await(await request('/admin/settings/launch',200,superUser.token)).json());assert.equal(launch.value.mode,'open');checks++;
 const changeLaunch=(mode:string,version:number,expected=200,origin=env.APP_ORIGINS)=>request('/admin/settings/launch',expected,superUser.token,'PUT',{version,value:{...launch.value,mode},reason:'CI disposable launch-state acceptance without live data changes.'},origin);
 const crossOriginLaunch=await fetch('http://127.0.0.1:4110/v1/admin/settings/launch',{method:'PUT',headers:{Origin:'https://outside.invalid',Cookie:'__Host-psf_session='+superUser.token,'Content-Type':'application/json'},body:JSON.stringify({version:launch.version,value:{...launch.value,mode:'coming_soon'},reason:'CI checks actual browser-cookie CSRF, not explicit bearer authorization.'})});assert.equal(crossOriginLaunch.status,403);checks++;
 await changeLaunch('invalid',launch.version,400);
 const closed=await(await changeLaunch('coming_soon',launch.version)).json();
 await changeLaunch('open',launch.version,409);
 for(const endpoint of ['/articles','/featured','/home','/globe','/research','/social','/pages/home','/auth/signup/start']){const r=await request(endpoint,503,'',endpoint.startsWith('/auth/')?'POST':'GET',endpoint.startsWith('/auth/')?{}:undefined);assert.equal((await r.json()).error.code,'prelaunch');checks++;}
 await request('/auth/me',200);await request('/admin/settings/launch',200,superUser.token);
 for(const endpoint of ['/topics','/taxonomy','/locations?kind=country'])await request(endpoint,200);
 for(const endpoint of ['/admin/settings?tab=launch','/admin/global-watch?view=status','/portal/reviews']){const response=await fetch('http://localhost:3011'+endpoint,{redirect:'manual',headers:{Cookie:'__Host-psf_session='+(endpoint==='/portal/reviews'?reviewerUser.token:superUser.token)}});assert.equal(response.status,200,endpoint);assert.ok(!(await response.text()).includes('INTERNAL_SERVER_ERROR'));checks+=2;}
 const config=await(await request('/platform/config',200)).json();assert.equal(config.launch.mode,'coming_soon');checks++;
 const coming=await fetch('http://localhost:3011/',{redirect:'manual'});assert.equal(coming.status,200);const comingHtml=await coming.text();assert.ok(comingHtml.includes(launch.value.title));assert.ok(comingHtml.includes('Built for deeper thinking. Designed for greater impact.'));assert.ok(comingHtml.includes('Domains covered'));assert.ok(comingHtml.includes('launch-title'));assert.doesNotMatch(comingHtml,/<video\b|\.mp4|launch-film-description|fonts\.googleapis\.com/);assert.equal((comingHtml.match(/<h1\b/g)||[]).length,1);checks+=6;assert.ok((coming.headers.get('x-robots-tag')||'').includes('noindex'));checks+=3;
 for(const endpoint of ['/articles/'+removedSlug,'/join','/global-watch']){const r=await fetch('http://localhost:3011'+endpoint,{redirect:'manual'});assert.equal(r.status,307);assert.equal(new URL(r.headers.get('location')!,'http://localhost:3011').pathname,'/');checks+=2;}
 for(const endpoint of ['/rss.xml','/sitemap.xml']){assert.equal((await fetch('http://localhost:3011'+endpoint)).status,503);checks++;}
 for(const key of ['contact','privacy','terms','cookies','disclaimer','copyright','contributor-agreement','editorial-policy','corrections','peer-review'])await request('/pages/'+key,200);
 for(const endpoint of ['/sign-in','/forgot-password','/set-password','/reset-password','/newsletter?status=unsubscribed','/contact','/privacy','/terms','/cookies','/disclaimer','/copyright','/contributor-agreement','/editorial-policy','/corrections','/research/peer-review','/robots.txt']){const r=await fetch('http://localhost:3011'+endpoint,{redirect:'manual'});assert.equal(r.status,200,endpoint);const body=await r.text();assert.ok(!body.includes('INTERNAL_SERVER_ERROR'),endpoint);if(endpoint==='/contact'){assert.ok(body.includes('Send a message'),'Coming soon contact retains its essential form');assert.ok(!body.includes('Official PSF channels'),'Coming soon contact does not depend on the closed social directory');assert.ok(!body.includes('Forms are disabled in this draft preview.'),'Coming soon is not a draft preview');assert.doesNotMatch(body,/<fieldset[^>]*disabled[^>]*class="enquiry-inputs"/,'Essential contact inputs remain usable');checks+=4;}checks+=2;}
 const contactDraft=await(await request('/admin/cms/pages/contact',200,superUser.token)).json();
 const savedContact=await(await request('/admin/cms/pages/contact',200,superUser.token,'PUT',{version:contactDraft.version,content:contactDraft.content,reason:'CI verifies genuine CMS previews keep enquiry forms disabled.'})).json();
 const contactPreview=await(await request('/admin/cms/pages/contact/preview',200,superUser.token,'POST',{version:savedContact.version})).json();
 const draftContact=await fetch(new URL(contactPreview.url,'http://localhost:3011'),{headers:{Cookie:'__Host-psf_session='+superUser.token},redirect:'manual'});assert.equal(draftContact.status,200);const draftContactHtml=await draftContact.text();assert.ok(draftContactHtml.includes('Forms are disabled in this draft preview.'));assert.match(draftContactHtml,/<fieldset[^>]*disabled[^>]*class="enquiry-inputs"/);checks+=3;
 await request('/admin/cms/pages/contact/discard',200,superUser.token,'POST',{version:savedContact.version,reason:'Discard only the disposable CI preview draft.'});
 for(const endpoint of ['/opengraph-image','/share/page/privacy','/share/page/peer-review']){const r=await fetch('http://localhost:3011'+endpoint,{redirect:'manual'});assert.equal(r.status,200,endpoint);assert.match(r.headers.get('content-type')||'',/^image\/(?:jpeg|png)/);assert.ok((await r.arrayBuffer()).byteLength>1000);checks+=3;}
 const announcementAssets=JSON.parse(fs.readFileSync(path.join(root,'docs/prelaunch-html-verification-2026-10-30.json'),'utf8')).assets as Array<{path:string;sha256:string;bytes:number}>;
 for(const asset of announcementAssets){const r=await fetch('http://localhost:3011'+asset.path,{redirect:'manual'});assert.equal(r.status,200,asset.path);assert.match(r.headers.get('content-type')||'',asset.path.endsWith('.png')?/^image\/png/:/^image\/svg\+xml/);const body=Buffer.from(await r.arrayBuffer());assert.equal(body.length,asset.bytes,asset.path);assert.equal(createHash('sha256').update(body).digest('hex'),asset.sha256,asset.path);checks+=4;}
 for(const retired of ['/brand/psf-coming-soon-3fd95e43.mp4','/brand/psf-coming-soon-3fd95e43.jpg']){assert.equal((await fetch('http://localhost:3011'+retired,{redirect:'manual'})).status,404);checks++;}
 const card=await fetch('http://localhost:3011/verify/not-a-real-issued-card',{redirect:'manual'});assert.ok([200,400,404].includes(card.status));assert.ok(!(await card.text()).includes(launch.value.title));checks+=2;
 const policy=await(await request('/pages/privacy',200)).json();assert.ok(policy);checks++;
 const opened=await(await changeLaunch('open',closed.version)).json();assert.equal(opened.value.mode,'open');checks++;
 await request('/articles',200);assert.equal((await fetch('http://localhost:3011/join',{redirect:'manual'})).status,200);checks++;
 const audit=(await client.query("select action from audit_log where action='settings.launch_updated'")).rows;assert.equal(audit.length,2);checks++;
 await client.query("update users set status='suspended' where id=$1",[superUser.id]);await request('/admin/roles',401,superUser.token);
 console.log(JSON.stringify({passed:true,checks,migrations:first.n,freshDatabase:true,secondMigrationRunUnchanged:true,productionChanged:false,scope:'fresh migration, least privileges, production API access boundaries; full archive release acceptance is separate'}));
}finally{
 if(web){web.kill('SIGTERM');await new Promise<void>(r=>{if(web!.exitCode!==null)r();else web!.once('exit',()=>r());});}
 if(api){api.kill('SIGTERM');await new Promise<void>(r=>{if(api!.exitCode!==null)r();else api!.once('exit',()=>r());});}
 if(client)await client.end();if(ownerClient)await ownerClient.end();if(created)await admin.query('DROP DATABASE '+database+' WITH (FORCE)');await admin.end();fs.closeSync(log);
 fs.rmSync(env.MEDIA_DIR,{recursive:true,force:true});
}
