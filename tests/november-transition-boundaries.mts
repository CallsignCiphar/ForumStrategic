/** Actual HTTP boundary regressions. Synthetic local/fresh-CI fixtures only; no scan/publication acceptance inferred. */
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
export async function verifyNovemberTransitionBoundaries(db:any,apiBase:string,mode:'all'|'research'|'gallery'='all',webBase='http://www.localhost:3001'){
 const url=new URL(apiBase);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&['4000','4110'].includes(url.port));
 const database=(await db.query('select current_database() name')).rows[0].name;assert.ok(database==='psf_platform_v1'||/^psf_ci_[a-f0-9]+$/.test(database));
 const actors:any[]=[],drafts:string[]=[],photos:string[]=[],categories:string[]=[],marker='nov-transition-'+Date.now();let checks=0;
 async function actor(role:string){const a={id:randomUUID(),email:marker+'-'+actors.length+'@example.invalid',token:randomBytes(32).toString('base64url')};actors.push(a);await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,'Local transition verifier','!',now(),true)",[a.id,a.email]);await db.query('insert into user_roles(user_id,role) values($1,$2)',[a.id,role]);await db.query("insert into sessions(user_id,token_hash,mfa_passed,expires_at,idle_expires_at) values($1,$2,true,now()+interval '1 hour',now()+interval '1 hour')",[a.id,createHash('sha256').update(a.token).digest('hex')]);return a;}
 async function request(route:string,status:number,a:any,method='GET',data?:any){const response=await fetch(apiBase+route,{method,headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+a.token,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(20000)});const body=await response.json();assert.equal(response.status,status,method+' '+route);checks++;return body;}
 const baseline=(await db.query("select (select md5(coalesce(string_agg(to_jsonb(p)::text,'' order by id),'')) from posts p) posts,(select md5(coalesce(string_agg(to_jsonb(c)::text,'' order by id),'')) from id_cards c) cards")).rows[0];
 try{
  if(mode!=='gallery'){
   const a=await actor('contributor'),config=await request('/platform/config',200,a);assert.equal(config.modules.research.enabled,false);checks++;
   for(const type of ['Analysis','Report']){
    const created=await request('/submissions',201,a,'POST',{type,title:marker+' '+type,abstract:'Disposable transition boundary check.',areaTopic:'defence'}),id=created.submission.id;drafts.push(id);
    const before=(await db.query('select to_jsonb(s) value from submissions s where id=$1',[id])).rows[0].value;
    const versions=(await db.query('select to_jsonb(v) value from submission_versions v where submission_id=$1 order by version',[id])).rows;
    for(const next of ['Research paper','Policy brief','Emerging Scholars']){
     await request('/submissions/'+id,404,a,'PATCH',{editRevision:before.edit_revision,type:next});
     assert.deepEqual((await db.query('select to_jsonb(s) value from submissions s where id=$1',[id])).rows[0].value,before);checks++;
     assert.deepEqual((await db.query('select to_jsonb(v) value from submission_versions v where submission_id=$1 order by version',[id])).rows,versions);checks++;
    }
    await request('/submissions/'+id,200,a,'PATCH',{editRevision:before.edit_revision,title:marker+' normal edit'});
    const web=new URL(webBase);assert.ok(['localhost','www.localhost'].includes(web.hostname)&&['3001','3011'].includes(web.port));
    const detail=await fetch(web.origin+'/portal/'+(type==='Report'?'reports':'articles')+'/'+id,{headers:{Cookie:'__Host-psf_session='+a.token},redirect:'manual'});assert.equal(detail.status,200);const html=await detail.text();assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,'Workspace has one primary heading');assert.match(html,/<h2[^>]*class="article-title intro-solid"/,'Embedded manuscript title remains a subordinate heading');checks+=3;
    const standalone=await fetch(web.origin+'/publication-preview/'+id+'?revision='+(before.edit_revision+1),{headers:{Cookie:'__Host-psf_session='+a.token},redirect:'manual'});assert.equal(standalone.status,200);const standaloneHtml=await standalone.text();assert.equal((standaloneHtml.match(/<h1(?:\s|>)/g)||[]).length,1,'Standalone preview retains one primary heading');assert.match(standaloneHtml,/<h1[^>]*class="article-title intro-solid"/);checks+=3;
   }
  }
  if(mode!=='research'){
   const owner=await actor('super_admin'),independent=await actor('super_admin'),category={id:randomUUID()};categories.push(category.id);await db.query("insert into taxonomy_categories(id,kind,slug,name,active) values($1,'gallery_category',$2,'Owned transition fixture',true)",[category.id,marker]);checks++;
   const id=randomUUID();photos.push(id);await db.query("insert into gallery_photos(id,owner_id,category_id,title,slug,caption,location,taken_on,alt,width,height,original_bytes,sha256,perceptual_hash,status,active,published_at) values($1,$2,$3,$4,$4,'Synthetic metadata only','Islamabad','2026-01-01','Synthetic local photo',1200,800,1,$5,'0000000000000000','published',false,now())",[id,owner.id,category.id,marker,randomBytes(32).toString('hex')]);
   const before=(await db.query('select to_jsonb(p) value from gallery_photos p where id=$1',[id])).rows[0].value;
   const web=new URL(webBase);assert.ok(['localhost','www.localhost'].includes(web.hostname)&&['3001','3011'].includes(web.port));const page=await fetch(web.origin+'/admin/gallery/'+id,{headers:{Cookie:'__Host-psf_session='+owner.token},redirect:'manual'});assert.equal(page.status,200);const html=await page.text();assert.ok(html.includes('href="/portal/contributions/'+id+'"')&&html.includes('Request reactivation in contributor workspace'),'Owner admin has a working contributor review-request route, not a forbidden direct action');checks+=2;
   await request('/admin/gallery/'+id+'/actions',403,owner,'POST',{action:'reactivate',version:before.version});
   assert.deepEqual((await db.query('select to_jsonb(p) value from gallery_photos p where id=$1',[id])).rows[0].value,before);checks++;
   await request('/admin/gallery/'+id+'/actions',200,independent,'POST',{action:'reactivate',version:before.version});
   const after=(await db.query('select active,status,version from gallery_photos where id=$1',[id])).rows[0];assert.deepEqual(after,{active:true,status:'published',version:before.version+1});checks++;
  }
 }finally{
  if(photos.length)await db.query('delete from gallery_photos where id=any($1::uuid[])',[photos]);
  if(drafts.length)await db.query('delete from submissions where id=any($1::uuid[])',[drafts]);
  if(categories.length)await db.query('delete from taxonomy_categories where id=any($1::uuid[])',[categories]);
  const ids=actors.map(a=>a.id);await db.query('delete from email_outbox where "to"=any($1::text[])',[actors.map(a=>a.email)]);await db.query('delete from users where id=any($1::uuid[])',[ids]);
  assert.deepEqual((await db.query("select (select md5(coalesce(string_agg(to_jsonb(p)::text,'' order by id),'')) from posts p) posts,(select md5(coalesce(string_agg(to_jsonb(c)::text,'' order by id),'')) from id_cards c) cards")).rows[0],baseline);checks++;
 }
 return {passed:true,checks,mode,ownedFixturesCleaned:true,originalPostsAndCardsUnchanged:true,scope:'Real HTTP module-conversion, workspace/standalone heading hierarchy and independent owner-reactivation boundaries on synthetic local/fresh-CI rows; no media scan or publication flow acceptance'};
}
