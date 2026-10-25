import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib'),{PDFDocument}=require('pdf-lib');
const {encrypt}=await import('../backend/src/server/crypto.ts');
const address=new URL(process.env.DATABASE_URL!);assert.equal(address.hostname,'127.0.0.1');assert.equal(address.port,'5433');assert.equal(address.pathname,'/psf_platform_v1');
const db=new Pool({connectionString:process.env.DATABASE_URL}),file='dev-accounts.local.md',begin='<!-- PSF-PUBLICATION-QA-START -->',end='<!-- PSF-PUBLICATION-QA-END -->';
const raw=await fs.readFile(file,'utf8');assert.ok(raw.includes(begin),'Run platform-publication-api.mts keep first.');
const state=JSON.parse(raw.split(begin)[1].split(end)[0].trim().slice(8,-3).trim());let checks=state.retractionPrep?.checks||0;
async function persist(){const text=await fs.readFile(file,'utf8');await fs.writeFile(file,text.slice(0,text.indexOf(begin))+begin+'\n```json\n'+JSON.stringify(state,null,2)+'\n```\n'+end+text.slice(text.indexOf(end)+end.length),{mode:0o600});}
const original=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function request(p:string,status:number,u?:any,method='GET',body?:any,cross=false){const r=await fetch('http://localhost:4000'+p,{method,headers:{Origin:cross?'https://attacker.invalid':'http://www.localhost:3001',...u?(cross?{Cookie:'psf_session='+u.token}:{Authorization:'Bearer '+u.token}):{},...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});if(r.headers.get('content-type')?.includes('application/pdf')){assert.equal(r.status,status);checks++;return Buffer.from(await r.arrayBuffer());}const text=await r.text();let j:any={};if(text)j=JSON.parse(text);assert.equal(r.status,status,method+' '+p+': '+JSON.stringify(j.error));checks++;return j;}
const endpoint='/v1/admin/publications/'+state.post;
try{
 if(!state.users.super){const id=randomUUID(),role=randomUUID(),token=randomBytes(32).toString('base64url'),password=randomBytes(24).toString('base64url'),secret=generateSecret(),email=state.marker+'-super@example.invalid';state.users.super={id,role,token,password,secret,email};await persist();await db.query('insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),true,$5)',[id,email,'Local Retraction Administrator',await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),encrypt(secret)]);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,state.marker+'-super',['research.view_all','research.see_identities','research.publish','research.final_decide']]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '2 hours',now()+interval '2 hours',true)",[id,createHash('sha256').update(token).digest('hex')]);}
 const admin=state.users.super;
 let post=(await db.query('select * from posts where id=$1',[state.post])).rows[0];assert.ok(post);
 if(!state.retractionPrep){
  if(post.status!=='published')await request(endpoint,200,state.users.final,'POST',{action:'publish',version:post.version});post=(await db.query('select * from posts where id=$1',[state.post])).rows[0];
  const input={action:'retract',version:post.version,note:'The local acceptance fixture is retracted to verify permanent notices and protected PDF delivery.',confirmation:'RETRACT'};
  await request(endpoint,401,undefined,'POST',input);await request(endpoint,403,state.users.final,'POST',input);await request(endpoint,403,state.users.author,'POST',input);await request(endpoint,403,state.users.reviewer1,'POST',input);await request(endpoint,403,state.users['no-mfa'],'POST',input);await request(endpoint,403,admin,'POST',input,true);
  await request(endpoint,400,admin,'POST',{...input,note:'too short'});await request(endpoint,400,admin,'POST',{...input,note:'x'.repeat(1501)});await request(endpoint,400,admin,'POST',{...input,confirmation:undefined});await request(endpoint,400,admin,'POST',{...input,confirmation:'retract'});await request(endpoint,409,admin,'POST',{...input,version:post.version+1});
  for(const actor of [state.users.author,state.users.editor]){await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[actor.id]);try{await request(endpoint,403,actor,'POST',input);}finally{await db.query("delete from user_roles where user_id=$1 and role='super_admin'",[actor.id]);}}
  await db.query("delete from user_roles where user_id=$1 and role='super_admin'",[admin.id]);await request(endpoint,403,admin,'POST',input);await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[admin.id]);
  const availability=await request('/v1/articles/'+post.slug+'/availability',200);assert.equal(availability.state,'available');checks++;
  const placed=await request('/v1/admin/featured',200,admin,'POST',{action:'save',slotKey:'home_research_featured',position:3,postId:post.id,startsAt:new Date(Date.now()-1000).toISOString(),endsAt:null,replace:[]});state.retractionPlacement=placed.id;
  state.retractionPrep={checks,slug:post.slug,version:post.version,publishedAt:post.published_at.toISOString(),notice:input.note,frozen:(await db.query('select metadata,frozen_at from submission_versions where submission_id=$1',[state.paper])).rows};await persist();
 }
 if(process.argv[2]==='prepare'){console.log(JSON.stringify({prepared:true,checks,post:state.post,slug:state.retractionPrep.slug}));}
 else {
  post=(await db.query('select * from posts where id=$1',[state.post])).rows[0];
  if(!post.retraction)await request(endpoint,200,admin,'POST',{action:'retract',version:post.version,note:state.retractionPrep.notice,confirmation:'RETRACT'});
  post=(await db.query('select * from posts where id=$1',[state.post])).rows[0];assert.ok(post.retraction);assert.equal(post.published_at.toISOString(),state.retractionPrep.publishedAt);checks+=2;
  const live=await request('/v1/articles/'+post.slug,200);assert.deepEqual(live.retraction,post.retraction);assert.equal(live.slug,post.slug);checks+=2;
  const view=(await request(endpoint,200,admin)).publication;assert.equal(view.status,'retracted');assert.deepEqual(view.actions.map((a:any)=>a.action),['correct']);checks+=2;
  assert.equal((await request('/v1/submissions/'+state.paper,200,state.users.author)).submission.status,'retracted');checks++;
  const queue=await request('/v1/admin/content?family=research&status=retracted',200,admin);assert.ok(queue.items.some((p:any)=>p.id===post.id));checks++;
  assert.equal((await request(endpoint+'/metadata',200,admin)).canEdit,false);checks++;
  for(const action of ['retract','publish','unpublish','schedule','cancel_schedule'])await request(endpoint,409,admin,'POST',{action,version:post.version,note:state.retractionPrep.notice,confirmation:'RETRACT'});
  await request(endpoint+'/metadata',403,admin,'PUT',{revision:post.version,metadata:{doi:''},reason:'A retraction must not change approved identifiers.'});
  await request('/v1/cms/posts/'+post.id,409,admin,'PATCH',{version:post.version,title:'Forbidden replacement'});
  await request('/v1/cms/posts/'+post.id+'/publish',409,admin,'POST',{version:post.version});await request('/v1/cms/posts/'+post.id+'/unpublish',409,admin,'POST',{});
  const rev=(await db.query('select id from post_revisions where post_id=$1 limit 1',[post.id])).rows[0];await request('/v1/cms/posts/'+post.id+'/revisions/'+rev.id,409,admin,'POST',{version:post.version});
  for(const status of ['draft','archived','deleted','published'])await request('/v1/admin/posts/'+post.id+'/status',409,admin,'POST',{status,note:'Cannot hide the retained public retraction notice.'});
  await request('/v1/admin/posts/'+post.id,409,admin,'PATCH',{title:'Forbidden replacement'});await request('/v1/admin/posts/'+post.id,405,admin,'DELETE');
  await assert.rejects(()=>db.query('update posts set retraction=null where id=$1',[post.id]),(e:any)=>e.code==='23514');checks++;
  const paper=await request('/media/publications/'+post.id+'/paper.pdf',200),legacy=await request('/media/documents/'+state.manuscript,200);assert.ok(paper.equals(legacy));const parsed=await PDFDocument.load(paper);assert.match(parsed.getTitle(),/^\[Retracted\]/);assert.ok(parsed.getPageCount()>=2);assert.equal(paper.length,post.live.publication.files[0].bytes);checks+=4;
  await fs.writeFile('../reviews/publication-qa-2026-10-18/research-retracted.pdf',paper);
  const proof=await request(endpoint+'/pdf',200,admin);assert.match((await PDFDocument.load(proof)).getTitle(),/^\[Retracted\]/);checks++;
  const placement=(await db.query('select * from featured_placements where id=$1',[state.retractionPlacement])).rows[0];assert.ok(placement.ended_at);checks++;
  assert.ok(!JSON.stringify(await request('/v1/featured?slots=home_research_featured',200)).includes(post.slug));checks++;
  await request('/v1/admin/featured',400,admin,'POST',{action:'save',slotKey:'home_research_featured',position:3,postId:post.id,startsAt:new Date().toISOString(),endsAt:null,replace:[]});
  assert.ok(!JSON.stringify(await request('/v1/home',200)).includes(post.slug));checks++;
  const library=await request('/v1/research?slug='+post.slug,200);assert.deepEqual(library.items[0].retraction,post.retraction);checks++;
  const search=await request('/v1/search?scope=all&q='+encodeURIComponent(post.title),200);assert.ok(search.items.some((p:any)=>p.article?.slug===post.slug&&p.article.retraction));checks++;
  await request(endpoint,200,admin,'POST',{action:'correct',version:post.version,note:'A later clarification keeps the original retraction notice unchanged.'});assert.deepEqual((await db.query('select retraction from posts where id=$1',[post.id])).rows[0].retraction,post.retraction);checks++;
  const old=state.retractionPrep.frozen,current=(await db.query('select metadata,frozen_at from submission_versions where submission_id=$1',[state.paper])).rows;assert.deepEqual(JSON.parse(JSON.stringify(current)),JSON.parse(JSON.stringify(old)));checks++;
  const {publicationCitations}=await import('../frontend/src/lib/citations.ts');const citations=publicationCitations({title:post.title,authors:['Test author'],date:post.published_at.toISOString(),url:'https://example.invalid/paper',publication:'PSF Research',kind:'research',retracted:true});for(const value of Object.values(citations)){assert.ok(value.includes('[Retracted]'));checks++;}
  const html=await fetch('http://www.localhost:3001/research/'+post.slug);assert.equal(html.status,200);const content=await html.text();assert.ok(content.includes('This paper has been retracted'),'Public HTML must contain the permanent retraction notice');checks+=2;
  const rss=await fetch('http://www.localhost:3001/feed.xml');assert.equal(rss.status,200);assert.ok(!(await rss.text()).includes(post.slug));checks+=2;
  assert.deepEqual(await original(),state.archive);checks++;
  const receipt={at:new Date().toISOString(),passed:checks,archiveRows:state.archive.n,archiveChecksumUnchanged:true,productionChanged:false,coverage:['Super Admin and independent-actor/MFA/CSRF/current role checks','50–1500 character notice, explicit confirmation and stale-save guards','permanent database notice, original URL/date and immutable manuscript snapshots','current public notice and retracted admin/author status','legacy CMS/edit/restore/unpublish/moderation/purge denials','watermarked public and private PDF with legacy download parity','featured/home exclusion, explicit search/library labels and RSS removal','retraction-preserving clarification and citation metadata']};await fs.writeFile('../docs/platform-v1/retraction-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt,null,2));
 }
}finally{await db.end();}
