/** Disposable local overview export acceptance. Never use a production database. */
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Pool}=require('../backend/node_modules/pg'),sharp=require('../backend/node_modules/sharp');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.ok(!process.env.RESEND_API_KEY);
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL}),marker='overview-export-'+Date.now(),users:any[]=[],roles:string[]=[],submissions:string[]=[],events:string[]=[];let checks=0,result:any;
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(a:unknown)=>{assert.ok(a);checks++;};
const archive=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await archive();
async function person(permissions:string[],mfa=true){const u={id:randomUUID(),role:randomUUID(),token:randomBytes(32).toString('base64url')};users.push(u);roles.push(u.role);await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,'!',now(),$4)",[u.id,marker+'-'+users.length+'@example.invalid','Disposable overview exporter',mfa]);await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Disposable export role',$3,2)",[u.role,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[u.id,u.role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[u.id,createHash('sha256').update(u.token).digest('hex')]);return u;}
const raw=(query:string,user?:any)=>fetch('http://localhost:4000/v1/admin/overview/export?'+query,{headers:user?{Authorization:'Bearer '+user.token}:{},signal:AbortSignal.timeout(60000)});
async function get(query:string,status:number,user?:any){const response=await raw(query,user);eq(response.status,status);yes((response.headers.get('cache-control')||'').includes('no-store'));yes((response.headers.get('content-security-policy')||'').includes('sandbox'));if(status===200)yes((response.headers.get('x-robots-tag')||'').includes('noindex')); // Uniform API errors are already non-cacheable 4xx responses.
return response;}
const clearLimit=(u:any)=>db.query('delete from rate_limits where key=$1',['overview:export:'+u.id]);
eq(before.n,421);
const today=new Date(Date.now()+5*3600000).toISOString().slice(0,10),day=(n:number)=>new Date(Date.parse(today+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
try{
 const exporter=await person(['dashboard.view','analytics.view','analytics.export','articles.view_all','research.view_all','users.view_ip']),noExport=await person(['dashboard.view','analytics.view']),noDashboard=await person(['analytics.view','analytics.export']),contentOnly=await person(['dashboard.view','analytics.export','articles.view_all']),noMfa=await person(['dashboard.view','analytics.view','analytics.export'],false),reviewer=await person(['dashboard.view','analytics.export','research.view_all','research.review']);
 for(const [u,status] of [[undefined,401],[noExport,403],[noDashboard,403],[noMfa,403]] as const)await get('section=traffic',status,u);
 for(const q of ['section=unknown','section=traffic&format=html','section=cities&format=png','section=traffic&from=2026-02-30','section=traffic&from=2099-01-01','section=traffic&unexpected=true']){await clearLimit(exporter);await get(q,400,exporter);}
 await get('section=traffic',403,contentOnly);await clearLimit(contentOnly);
 const sid=randomUUID();submissions.push(sid);await db.query("insert into submissions(id,code,author_id,type,title,area_topic,status,submitted_at,submission_context) values($1,$2,$3,'Analysis',$4,'defence','submitted',now(),$5)",[sid,marker,exporter.id,'='+marker,{country:'PK',ip:'192.0.2.99'}]);
 const research=randomUUID();submissions.push(research);await db.query("insert into submissions(id,code,author_id,type,title,area_topic,status,submitted_at) values($1,$2,$3,'Research paper',$4,'defence','submitted',now())",[research,marker+'-research',exporter.id,marker+' blinded manuscript']);
 for(const [visitor,path] of [['a','/about'],['a','/newsroom'],['b','/reports']] as const){const id=randomUUID();events.push(id);await db.query("insert into analytics_events(id,kind,visitor_hash,device,path,page_view_id,session_id,country,region,city) values($1,'page_view',$2,'desktop',$3,$1,$1,'PK','Punjab','Lahore')",[id,marker+'-'+visitor,path]);}
 const recent=await get('section=recent-submissions&from='+today+'&to='+today,200,contentOnly),text=await recent.text();yes(text.includes("'="+marker));yes(!text.includes('192.0.2.99'));yes(!text.includes(marker+' blinded manuscript'));yes(!text.includes('"PK"'));yes(!text.includes('password_hash'));yes((recent.headers.get('content-disposition')||'').includes('PSF-overview-recent-submissions-'));
 const blind=await get('section=recent-submissions',200,reviewer);yes(!(await blind.text()).includes(marker));
 const {overviewExport}=await import('../backend/src/server/admin-overview-export.ts');const midnight=overviewExport({asOf:'2026-10-18T18:59:59Z',from:'2026-10-18',to:'2026-10-19',traffic:{asOf:'2026-10-18T19:00:01Z',hours:[]}} as any,'heatmap');eq(midnight.from,'2026-09-22');eq(midnight.to,'2026-10-19');
 const identified=await get('section=recent-submissions',200,exporter);yes((await identified.text()).includes('"PK"'));await clearLimit(exporter);
 for(const id of ['traffic','heatmap','countries','cities','country-map','top-content','recent-submissions','live']){
  const response=await get('section='+id+'&from='+today+'&to='+today,200,exporter),body=await response.text();yes((response.headers.get('content-type')||'').startsWith('text/csv'));yes(body.includes('\r\n'));yes(!body.includes('visitor_hash'));yes(!body.includes('token_hash'));yes((response.headers.get('content-disposition')||'').endsWith('.csv"'));
  if(id==='traffic'){yes(body.includes('Daily unique visitors'));yes(body.includes('Page views'));yes(body.includes(today));}
  if(id==='heatmap'){eq(body.trimEnd().split('\r\n').length,169);yes(body.includes(day(-27)));yes((response.headers.get('content-disposition')||'').includes(day(-27)));}
  if(id==='top-content')yes((response.headers.get('content-disposition')||'').includes(day(-6)));
 }
 await clearLimit(exporter);
 for(const id of ['traffic','heatmap','country-map']){
  const response=await get('section='+id+'&format=png&from='+day(-6)+'&to='+today,200,exporter),bytes=Buffer.from(await response.arrayBuffer()),metadata=await sharp(bytes).metadata();eq(response.headers.get('content-type'),'image/png');eq(metadata.format,'png');eq(metadata.width,1100);yes((metadata.height||0)>=500);yes((response.headers.get('content-disposition')||'').endsWith('.png"'));if(id!=='country-map')await writeFile('/tmp/psf-overview-export-'+id+'.png',bytes);
 }
 const audit=(await db.query("select count(*)::int n from audit_log where actor_id=$1 and action='analytics.exported' and target_type='overview'",[exporter.id])).rows[0];yes(audit.n>=11);
 const limited=await person(['dashboard.view','analytics.view','analytics.export']);for(let n=0;n<10;n++){const response=await raw('section=live',limited);eq(response.status,200);await response.arrayBuffer();}await get('section=live',429,limited);
 const revoked=await person(['dashboard.view','analytics.view','analytics.export']),lock=await db.connect();await lock.query('begin');await lock.query('lock table analytics_views in access exclusive mode');const inFlight=raw('section=traffic',revoked);await new Promise(r=>setTimeout(r,150));await db.query("update platform_roles set permissions=ARRAY['dashboard.view','analytics.view']::text[] where id=$1",[revoked.role]);await lock.query('commit');lock.release();eq((await inFlight).status,403);
 const proxied=await fetch('http://www.localhost:3001/api/v1/admin/overview/export?section=traffic',{headers:{Cookie:'__Host-psf_session='+noExport.token}});eq(proxied.status,403);
 result={passed:true,checks,checkedAt:new Date().toISOString(),coverage:['all eight permission-filtered CSV sections','three real PNG reports','full two-series traffic and168-cell PKT heatmap','fixed block periods match exported filenames','formula neutralization and private field exclusion','anonymous/MFA/dashboard/export/analytics/family/IP/reviewer guards','current permission revocation while data query waits','per-user export rate limit and audit','frontend proxy authorization'],archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,productionChanged:false};
}finally{
 await db.query('delete from analytics_events where id=any($1::uuid[])',[events]);await db.query('delete from submissions where id=any($1::uuid[])',[submissions]);for(const u of users){await db.query('delete from users where id=$1',[u.id]);await clearLimit(u);}for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);eq(await archive(),before);await db.end();
}
if(result){result.checks=checks;await writeFile('/tmp/psf-admin-overview-export-api-results.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));}
