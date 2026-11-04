import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();
const lock=new Client({connectionString:process.env.DATABASE_OWNER_URL});await lock.connect();
const SESSION_COOKIE=process.env.QA_WEB_MODE==="production"?(process.env.COOKIE_DOMAIN?.trim()?"__Secure-psf_session":"__Host-psf_session"):"psf_session";
const webPort=process.env.QA_WEB_PORT||"3001";assert.match(webPort,/^[0-9]{4,5}$/);assert.ok(Number(webPort)>1024&&Number(webPort)<=65535);
const webBase=process.env.QA_WEB_BASE||'http://127.0.0.1:'+webPort,webUrl=new URL(webBase);assert.ok(webUrl.protocol==='http:'&&['127.0.0.1','localhost','www.localhost'].includes(webUrl.hostname)&&webUrl.port===webPort&&!webUrl.username&&!webUrl.password);
const marker='cards-'+Date.now(),people:string[]=[],roles:string[]=[],cards:string[]=[],rateKeys=new Set<string>();let checks=0,ipCounter=1;
const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
function eq(a:unknown,b:unknown,label=''){assert.deepEqual(a,b,label);checks++;}
function yes(v:unknown,label=''){assert.ok(v,label);checks++;}
const {signValue}=await import('../backend/src/server/crypto');
async function fixture(permissions:string[]=[],mfa=true){const id=randomUUID(),name=marker+' Staff '+people.length;people.push(id);await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),$4)",[id,id+'@example.invalid',name,mfa]);let roleId='';if(permissions.length){roleId=randomUUID();roles.push(roleId);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[roleId,marker+'-'+people.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);}const token=randomBytes(32).toString('hex');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return {id,token,roleId,name};}
async function raw(p:string,token='',method='GET',data?:unknown,headers:Record<string,string>={}){const ip=headers['X-Forwarded-For']||`198.18.${Math.floor(ipCounter/250)}.${ipCounter++%250+1}`;rateKeys.add('cards:verify:'+signValue('card-rate',ip));return fetch('http://127.0.0.1:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001','X-Forwarded-For':ip,...token?{Authorization:'Bearer '+token}:{},...data?{'Content-Type':'application/json'}:{},...headers},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(60000)});}
async function req(p:string,status:number,token='',method='GET',data?:unknown,headers:Record<string,string>={}){const r=await raw(p,token,method,data,headers),text=await r.text();let body:any;try{body=JSON.parse(text);}catch{body={};}eq(r.status,status,`${method} ${p}: ${body.error?.message||text.slice(0,120)}`);return body;}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];const before=await digest();
let actor:Awaited<ReturnType<typeof fixture>>;
const fresh=(name:string)=>({requestId:randomUUID(),cardId:marker+'-'+name,designation:'Research Associate'});
async function create(name:string,token=actor.token){const input=fresh(name),data=await req('/admin/id-cards',201,token,'POST',input);cards.push(data.card.id);return data.card;}
const card=async(id:string)=>(await req('/admin/id-cards/'+id,200,actor.token)).card;
const scanPath=(c:any)=>'/cards/verify/'+new URL(c.verificationUrl).pathname.split('/').at(-1);
const verifyHeaders=(r:Response)=>{yes(r.headers.get('cache-control')?.includes('no-store'));yes(r.headers.get('x-robots-tag')?.includes('noindex'));yes(r.headers.get('x-robots-tag')?.includes('noarchive'));eq(r.headers.get('referrer-policy'),'no-referrer');eq(r.headers.get('set-cookie'),null);};
async function web(path:string,headers:Record<string,string>={},method='GET'){return fetch(webUrl.origin+path,{method,redirect:'manual',headers:{Host:'www.localhost:'+webPort,'X-Forwarded-For':`198.19.1.${ipCounter++%250+1}`,...headers},signal:AbortSignal.timeout(60000)});}
const waiting=async()=>{for(let i=0;i<60;i++){const r=await db.query("select count(*)::int n from pg_stat_activity where datname=current_database() and pid<>pg_backend_pid() and wait_event_type='Lock'");if(r.rows[0].n>0)return;await new Promise(r=>setTimeout(r,50));}throw new Error('Expected guarded request to wait on the fixture lock');};
try{
 actor=await fixture(['cards.view','cards.manage']);const outsider=await fixture(),viewer=await fixture(['cards.view']),noMfa=await fixture(['cards.view','cards.manage'],false);
 for(const token of ['',outsider.token,noMfa.token]){const status=token?403:401;await req('/admin/id-cards',status,token);await req('/admin/id-cards',status,token,'POST',fresh('denied'));}
 const original=fresh('primary'),made=await req('/admin/id-cards',201,actor.token,'POST',original);cards.push(made.card.id);let a=made.card;
 yes(a.active&&a.editable);eq(a.scanCount,0);eq(a.firstScannedAt,null);eq(a.createdBy,actor.name);yes(/\/[A-Za-z0-9_-]{24}$/.test(a.verificationUrl));yes(!a.verificationUrl.includes(a.cardId));
 const duplicate=await req('/admin/id-cards',200,actor.token,'POST',original);eq(duplicate.card.id,a.id);eq(duplicate.created,false);
 await req('/admin/id-cards',409,actor.token,'POST',{...original,designation:'Altered retry'});
 await req('/admin/id-cards',409,actor.token,'POST',{...fresh('unused'),cardId:a.cardId.toUpperCase()});
 for(const fields of [{cardId:''},{cardId:' '.repeat(5)},{cardId:'x'.repeat(41)},{designation:'x'.repeat(81)},{designation:'a\nb'},{cardId:'a\u202eb'},{active:false},{token:'a'.repeat(24)},{requestId:'not-an-id'}])await req('/admin/id-cards',400,actor.token,'POST',{...fresh('bad'),...fields});
 for(const token of ['',outsider.token,noMfa.token]){const status=token?403:401;await req('/admin/id-cards/'+a.id,status,token);await req('/admin/id-cards/'+a.id,status,token,'PATCH',{cardId:a.cardId,designation:'Denied',version:1});await req('/admin/id-cards/'+a.id+'/status',status,token,'POST',{active:false,version:1});}
 await req('/admin/id-cards',200,viewer.token);await req('/admin/id-cards/'+a.id,200,viewer.token);await req('/admin/id-cards',403,viewer.token,'POST',fresh('viewer'));await req('/admin/id-cards/'+a.id,403,viewer.token,'PATCH',{cardId:a.cardId,designation:'Denied',version:1});await req('/admin/id-cards/'+a.id+'/status',403,viewer.token,'POST',{active:false,version:1});
 const csrf=await fetch('http://127.0.0.1:4000/v1/admin/id-cards/'+a.id+'/status',{method:'POST',headers:{Cookie:SESSION_COOKIE+'='+actor.token,Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:JSON.stringify({active:false,version:1})});eq(csrf.status,403);
 await req('/admin/id-cards/not-a-uuid',400,actor.token);await req('/admin/id-cards/'+randomUUID(),404,actor.token);
 for(const q of ['status=deleted','from=2026-02-30','from=2026-12-10&to=2026-12-01','page=0','page=1.5'])await req('/admin/id-cards?'+q,400,actor.token);
 const edited=await req('/admin/id-cards/'+a.id,200,actor.token,'PATCH',{cardId:a.cardId,designation:'Senior Research Associate',version:a.version});a=edited.card;eq(a.version,2);
 await req('/admin/id-cards/'+a.id,409,actor.token,'PATCH',{cardId:a.cardId,designation:'Stale',version:1});
 const h=await raw(scanPath(a),'','HEAD');eq(h.status,200);eq(await h.text(),'');verifyHeaders(h);eq((await card(a.id)).scanCount,0);
 const verified=await req(scanPath(a),200);eq(Object.keys(verified).sort(),['cardId','designation','state','verifiedAt']);eq(verified.designation,'Senior Research Associate');eq(verified.state,'active');
 a=await card(a.id);eq(a.scanCount,1);yes(a.firstScannedAt);eq(a.editable,false);
 await req('/admin/id-cards/'+a.id,409,actor.token,'PATCH',{cardId:a.cardId,designation:'After first scan',version:a.version});
 for(const [column,value] of [['card_id','changed'],['designation','Changed'],['token',randomBytes(18).toString('base64url')],['scan_count',0],['first_scanned_at',null]]){await assert.rejects(()=>db.query(`update id_cards set ${column}=$1 where id=$2`,[value,a.id]));checks++;}
 const oldToken=a.verificationUrl;let inactive=await req('/admin/id-cards/'+a.id+'/status',200,actor.token,'POST',{active:false,version:a.version,reason:'Private fixture reason'});a=inactive.card;eq(a.verificationUrl,oldToken);eq(a.active,false);
 const off=await req(scanPath(a),200);eq(Object.keys(off).sort(),['cardId','state','verifiedAt']);eq(off.state,'inactive');yes(!JSON.stringify(off).includes(a.designation));
 await req('/admin/id-cards/'+a.id+'/status',409,actor.token,'POST',{active:true,version:a.version-1});
 await req('/admin/id-cards/'+a.id,405,actor.token,'DELETE');
 for(const token of ['bad','x'.repeat(24),'x'.repeat(25)]){const r=await raw('/cards/verify/'+token);eq(r.status,404);eq(await r.json(),{state:'unknown'});verifyHeaders(r);}
 const rateIp='198.18.250.250';for(let i=0;i<30;i++)await req('/cards/verify/'+randomBytes(18).toString('base64url'),404,'','GET',undefined,{'X-Forwarded-For':rateIp});const limited=await raw(scanPath(a),'','GET',undefined,{'X-Forwarded-For':rateIp});eq(limited.status,429);eq(limited.headers.get('retry-after'),'60');verifyHeaders(limited);
 // Verification remains isolated from publication chrome, consent and private data.
 // V2 adds only the two first-party support links; no card token enters a link.
 const initialCount=(await card(a.id)).scanCount;
 const publicOff=await web(new URL(a.verificationUrl).pathname);eq(publicOff.status,200);verifyHeaders(publicOff);const html=await publicOff.text();yes(html.includes('Not valid'));yes(html.includes(a.cardId));yes(!html.includes('Senior Research Associate'));yes(!html.includes('Private fixture reason'));yes(!html.includes('Cookie settings'));yes(!html.includes('aria-label="Main"'));eq((html.match(/<nav\b/g)||[]).length,1);const support=html.match(/<nav class="verification-support" aria-label="PSF support">([\s\S]*?)<\/nav>/)?.[1];yes(support);eq([...support!.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/','/contact']);yes(!html.includes('<footer'));yes(html.includes('noarchive'));eq((await card(a.id)).scanCount,initialCount+1);
 const publicHead=await web(new URL(a.verificationUrl).pathname,{},'HEAD');eq(publicHead.status,200);eq((await card(a.id)).scanCount,initialCount+1);
 const fake=encodeURIComponent(JSON.stringify({state:'active',cardId:'INJECTED',designation:'Injected',verifiedAt:new Date().toISOString()}));const missing=await web('/verify/'+randomBytes(18).toString('base64url'),{'x-psf-card-result':fake});eq(missing.status,404);const missHtml=await missing.text();yes(missHtml.includes('We could not verify this card.'));yes(!missHtml.includes('INJECTED'));verifyHeaders(missing);
 const post=await web(new URL(a.verificationUrl).pathname,{},'POST');eq(post.status,405);eq((await card(a.id)).scanCount,initialCount+1);
 for(const p of ['/consent-qa','/consent-probe','/not-a-real-page']){const r=await web(p);eq(r.status,404,p);yes((await r.text()).includes('This page could not be found'));}
 const deniedPage=await web('/admin/id-cards');const deniedHtml=await deniedPage.text();yes([200,307].includes(deniedPage.status));yes(!deniedHtml.includes(a.cardId));yes((deniedPage.headers.get('location')||deniedHtml).includes('sign-in'));
 const noAccessPage=await web('/admin/id-cards',{Cookie:SESSION_COOKIE+'='+outsider.token});yes(!(await noAccessPage.text()).includes(a.cardId));
 const permittedPage=await web('/admin/id-cards',{Cookie:SESSION_COOKIE+'='+viewer.token});eq(permittedPage.status,200);const permittedHtml=await permittedPage.text();yes(permittedHtml.includes(a.cardId));yes(!permittedHtml.includes('Create card'));yes(!permittedHtml.includes('Deactivate</button>'));
 // Current permission changes while a write is blocked must be applied before mutation.
 const revoked=await fixture(['cards.view','cards.manage']),revCard=await create('revoked',revoked.token);await lock.query('begin');await lock.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");const pendingEdit=raw('/admin/id-cards/'+revCard.id,revoked.token,'PATCH',{cardId:revCard.cardId,designation:'Denied after wait',version:revCard.version});await waiting();await lock.query("update platform_roles set permissions=ARRAY['cards.view'] where id=$1",[revoked.roleId]);await lock.query('commit');eq((await pendingEdit).status,403);eq((await card(revCard.id)).designation,revCard.designation);
 const concurrent=await create('concurrent');const outcomes=await Promise.all(['One','Two'].map(designation=>raw('/admin/id-cards/'+concurrent.id,actor.token,'PATCH',{cardId:concurrent.cardId,designation,version:concurrent.version})));eq(outcomes.map(r=>r.status).sort(),[200,409]);
 const locked=await create('first-scan-race');await lock.query('begin');await lock.query('select id from id_cards where id=$1 for update',[locked.id]);const scan=raw(scanPath(locked));await waiting();const edit=raw('/admin/id-cards/'+locked.id,actor.token,'PATCH',{cardId:locked.cardId,designation:'Must not change',version:locked.version});await lock.query('commit');eq((await scan).status,200);eq((await edit).status,409);eq((await card(locked.id)).designation,locked.designation);
 // Literal searches and bounded date/status pagination.
 const special=await create('literal%_');const results=await req('/admin/id-cards?q='+encodeURIComponent(marker+'-literal%_'),200,actor.token);eq(results.total,1);eq(results.items[0].id,special.id);
 await db.query('delete from rate_limits where key=$1',['cards:write:'+actor.id]);for(let i=0;i<26;i++)await create('page'+i);
 const page=await req('/admin/id-cards?q='+marker+'&page=100000',200,actor.token);eq(page.page,page.pageCount);yes(page.pageCount>=2);yes(page.items.length<=25);
 const activeList=await req('/admin/id-cards?q='+marker+'&status=inactive',200,actor.token);yes(activeList.items.every((c:any)=>!c.active));eq(activeList.total,1);
 const future=await req('/admin/id-cards?q='+marker+'&from=2099-01-01',200,actor.token);eq(future.total,0);
 // Country lookup uses the trusted address and never accepts a client-supplied country code.
 const local=await create('country');const countryResponse=await raw(scanPath(local),'','GET',undefined,{'X-Forwarded-For':'81.2.69.160','CF-IPCountry':'ZZ','X-Country':'ZZ'});eq(countryResponse.status,200);
 const countryRows=(await db.query('select country from id_card_scans where card_id=$1',[local.id])).rows;eq(countryRows[0].country,process.env.QA_GEOIP_DB?'GB':null);
 const scanColumns=(await db.query("select column_name from information_schema.columns where table_name='id_card_scans'")).rows.map((r:any)=>r.column_name).sort();eq(scanColumns,['card_id','country','id','scanned_at']);
 // Completed-day aggregation is idempotent and preserves permanent totals when detail expires.
 const history=await create('retention');const old=(await db.query("select now()-interval '95 days' as recorded_at,((now()-interval '95 days') at time zone 'Asia/Karachi')::date::text as day")).rows[0];
 await db.query('insert into id_card_scans(card_id,country,scanned_at) values($1,$2,$3),($1,NULL,$3)',[history.id,'PK',old.recorded_at]);await db.query('insert into id_card_scan_days(card_id,day,count,countries) values($1,$2,2,$3)',[history.id,old.day,{PK:1,unknown:1}]);await db.query('update id_cards set scan_count=2,first_scanned_at=$1,last_scanned_at=$1 where id=$2',[old.recorded_at,history.id]);
 const {auditCardScanDays,purgeCardScans}=await import('../backend/src/server/id-cards');await auditCardScanDays();await auditCardScanDays();const audit=(await db.query("select * from audit_log where target_id=$1 and action='card.scanned'",[history.id])).rows;eq(audit.length,1);eq(audit[0].ip,null);eq(audit[0].user_agent,null);eq(audit[0].after,{day:old.day,timeZone:'Asia/Karachi',count:2,countries:{PK:1,unknown:1}});
 await assert.rejects(()=>db.query('update id_card_scan_days set count=3 where card_id=$1',[history.id]));checks++;
 await purgeCardScans();eq((await db.query('select count(*)::int n from id_card_scans where card_id=$1',[history.id])).rows[0].n,0);eq((await card(history.id)).scanCount,2);eq((await db.query('select count(*)::int n from id_card_scan_days where card_id=$1',[history.id])).rows[0].n,1);
 // All staff mutations audited without retaining verification tokens in audit snapshots.
 const staffAudit=(await db.query("select action,before,after from audit_log where target_id=$1",[a.id])).rows;for(const action of ['card.created','card.edited','card.deactivated'])yes(staffAudit.some((r:any)=>r.action===action));yes(!JSON.stringify(staffAudit).includes(new URL(a.verificationUrl).pathname.split('/').at(-1)!));
 const reactivated=await req('/admin/id-cards/'+a.id+'/status',200,actor.token,'POST',{active:true,version:a.version});eq(reactivated.card.scanCount,initialCount+1);eq((await req(scanPath(a),200)).state,'active');
 // Fail-closed network/status parsing: unavailable is distinct from an unknown or inactive card.
 const {verificationResponse}=await import('../frontend/src/lib/card-verification');const {NextRequest}=require('../frontend/node_modules/next/server');const fetchOriginal=globalThis.fetch;
 try{
  for(const sample of [{status:503,body:{},expect:503},{status:200,body:{state:'active',cardId:'x',designation:'x',verifiedAt:'invalid'},expect:503},{status:429,body:{},expect:429},{status:404,body:{},expect:404}]){
   globalThis.fetch=async(_u:any,init:any)=>{yes(!new Headers(init?.headers).has('cookie'));yes(!new Headers(init?.headers).has('authorization'));return Response.json(sample.body,{status:sample.status});};
   const res=await verificationResponse(new NextRequest('http://www.localhost:3001/verify/'+'x'.repeat(24),{headers:{cookie:'private-session',authorization:'Bearer private-token','x-psf-card-result':fake}}));eq(res.status,sample.expect);eq(res.headers.get('referrer-policy'),'no-referrer');
  }
  for(const sample of [
   {body:{state:'active',cardId:'PUBLIC-CARD',designation:'Public designation',verifiedAt:new Date().toISOString(),name:'PRIVATE-HOLDER-NAME',photoUrl:'https://private.invalid/HOLDER-PHOTO'},status:200,designation:true},
   {body:{state:'inactive',cardId:'PUBLIC-CARD',designation:'PRIVATE-INACTIVE-DESIGNATION',verifiedAt:new Date().toISOString(),name:'PRIVATE-HOLDER-NAME',photoUrl:'https://private.invalid/HOLDER-PHOTO'},status:200,designation:false},
   {body:{state:'unknown',cardId:'PRIVATE-UNKNOWN-ID',name:'PRIVATE-HOLDER-NAME'},status:404,designation:false},
  ]){
   globalThis.fetch=async()=>Response.json(sample.body);
   const projection=await verificationResponse(new NextRequest('http://www.localhost:3001/verify/'+'x'.repeat(24))),body=await projection.text();
   eq(projection.status,sample.status);yes(!body.includes('PRIVATE-'));yes(!body.includes('HOLDER-PHOTO'));yes(!body.includes('<dt>Name</dt>'));yes(!body.includes('<script'));eq(body.includes('<dt>Designation</dt>'),sample.designation);yes(body.includes('<h1>ID card verification</h1>'));
  }
  globalThis.fetch=async()=>{throw new Error('Unavailable');};const down=await verificationResponse(new NextRequest('http://www.localhost:3001/verify/'+'x'.repeat(24)));eq(down.status,503);eq(down.headers.get('retry-after'),'30');
 }finally{globalThis.fetch=fetchOriginal;}
 eq(await digest(),before);const receipt={passed:true,checks,mode:process.env.QA_WEB_MODE||"development",at:new Date().toISOString(),archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,productionChanged:false,coverage:['current permissions/MFA/CSRF and in-flight revocation','unguessable token, idempotency and case-insensitive uniqueness','field bounds, literal search, PKT dates and pagination','first-scan edit race and database identity protection','active/inactive/unknown privacy and immutable scan counters','GET counted once; HEAD/POST do not scan','30/minute/IP across valid and invalid tokens','unknown HTTP404, noindex/noarchive/no-referrer, no publication navigation/cookies','forged internal header rejected; direct workspace URLs guarded','country-only storage and country-header spoof rejection','idempotent daily country totals;90-day detail retention; audit preserved']};await writeFile(new URL('../docs/platform-november-2026/ID-CARDS-REGRESSION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 await lock.query('rollback').catch(()=>{});for(const id of cards)await db.query('delete from id_cards where id=$1',[id]);for(const id of people)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);for(const id of people){rateKeys.add('cards:list:'+id);rateKeys.add('cards:write:'+id);}await db.query('delete from rate_limits where key=any($1::text[])',[[...rateKeys]]);await lock.end();await db.end();const {pool}=await import('../backend/src/db/client');await pool.end();
}
