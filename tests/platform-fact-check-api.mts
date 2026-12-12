import assert from 'node:assert/strict';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
/** Fact Check: permissions, word minimums, image publishing, scheduling, lifecycle and public visibility. */
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg'),sharp=require('sharp');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Pool({connectionString:process.env.DATABASE_URL}),users:string[]=[],roles:string[]=[],media:string[]=[],checksCreated:string[]=[],files:string[]=[];
const marker='fact-test-'+Date.now(),testIp='127.77.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250),origin='http://www.localhost:3001';
let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function call(p:string,status:number,token='',method='GET',data?:unknown){
 const r=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:origin,'x-forwarded-for':testIp,...token?{Authorization:'Bearer '+token}:{},...data?{'Content-Type':'application/json'}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});
 const value=await r.json().catch(()=>({}));assert.equal(r.status,status,`${method} ${p}: ${value.error?.message||r.status}`);checks++;return value;
}
async function actor(permissions:string[]){
 const id=randomUUID(),roleId=randomUUID(),token=randomBytes(32).toString('base64url');users.push(id);roles.push(roleId);
 await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,marker+'-'+users.length+'@example.invalid','!','Fact tester '+users.length]);
 await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[roleId,marker+'-'+users.length,permissions]);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);
 return {id,token};
}
async function upload(token:string,color:string){
 const bytes=await sharp({create:{width:900,height:600,channels:3,background:color}}).png().toBuffer(),form=new FormData();
 form.set('file',new Blob([bytes],{type:'image/png'}),'fixture.png');form.set('alt','A plain fixture image');form.set('credit','Local fixture');
 const r=await fetch('http://localhost:4000/v1/admin/fact-checks/media',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'x-forwarded-for':testIp},body:form});
 const j=await r.json();assert.equal(r.status,201,j.error?.message);checks++;media.push(j.media.id);
 const key=(await db.query('select storage_key from media where id=$1',[j.media.id])).rows[0].storage_key;files.push(key,key.replace(/^private\//,''));
 return j.media.id as string;
}
const words=(n:number)=>Array.from({length:n},(_,i)=>'word'+i).join(' ');
try{
 const desk=await actor(['factchecks.manage','factchecks.delete']),editor=await actor(['factchecks.manage']),reader=await actor(['articles.view_all']);
 // permissions
 await call('/admin/fact-checks',403,reader.token);await call('/admin/fact-checks',401);
 await call('/admin/fact-checks',403,reader.token,'POST',{title:'A viral claim about an old photograph'});
 // create draft
 const mythImage=await upload(desk.token,'#cc4444'),truthImage=await upload(desk.token,'#44aa66');
 const base={title:'A viral claim about an old photograph',summary:'An old photograph is shared as if it were new.',verdict:'Misleading',mythText:words(10),truthText:words(10),mythImageId:mythImage,truthImageId:truthImage};
 const created=(await call('/admin/fact-checks',201,desk.token,'POST',base)).item;checksCreated.push(created.id);
 assert.equal(created.status,'draft');assert.equal(created.byline,'PSF Desk');assert.ok(created.ready.length>=2);assert.match(created.slug,/^a-viral-claim/);
 // publishing needs 50 words in each part and both images
 await call('/admin/fact-checks/'+created.id+'/actions',400,desk.token,'POST',{action:'publish',version:created.version});
 await call('/fact-checks/'+created.slug,404);
 const noImage=(await call('/admin/fact-checks',201,desk.token,'POST',{...base,title:'A claim with no picture attached',mythText:words(60),truthText:words(60),mythImageId:null,truthImageId:null})).item;checksCreated.push(noImage.id);
 await call('/admin/fact-checks/'+noImage.id+'/actions',400,desk.token,'POST',{action:'publish',version:noImage.version});
 // bad inputs
 await call('/admin/fact-checks',400,desk.token,'POST',{...base,mythSourceUrl:'http://insecure.example.org'});
 await call('/admin/fact-checks',400,desk.token,'POST',{...base,relatedPath:'/somewhere/else'});
 await call('/admin/fact-checks',400,desk.token,'POST',{...base,verdict:'Mostly fine'});
 // update with enough words, stale version refused
 const filled={...base,mythText:words(55),truthText:words(70),mythSourceLabel:'Original post',mythSourceUrl:'https://example.org/post',spreadOn:'Social media'};
 const updated=(await call('/admin/fact-checks/'+created.id,200,desk.token,'PATCH',{...filled,version:created.version})).item;
 assert.equal(updated.version,created.version+1);assert.deepEqual(updated.ready,[]);
 await call('/admin/fact-checks/'+created.id,409,desk.token,'PATCH',{...filled,version:created.version});
 // publish now makes images public
 assert.equal((await db.query('select is_public from media where id=$1',[mythImage])).rows[0].is_public,false);
 const live=(await call('/admin/fact-checks/'+created.id+'/actions',200,desk.token,'POST',{action:'publish',version:updated.version})).item;
 assert.equal(live.status,'published');assert.equal((await db.query('select is_public from media where id=$1',[mythImage])).rows[0].is_public,true);
 const pub=await call('/fact-checks/'+created.slug,200);
 assert.equal(pub.title,base.title);assert.equal(pub.verdict,'Misleading');assert.ok(pub.mythImage.url&&pub.truthImage.url);assert.equal(pub.mythSource.url,'https://example.org/post');assert.equal(pub.byline,'PSF Desk');
 assert.ok((await call('/fact-checks?pageSize=24',200)).items.some((i:{slug:string})=>i.slug===created.slug));
 // the sitemap source lists only the published one, never the scheduled or unpublished ones
 assert.ok((await call('/discovery',200)).pages.some((p:{path:string})=>p.path==='/fact-check/'+created.slug),'Published fact check is in the sitemap source');
 assert.ok((await call('/fact-checks?verdict=False',200)).items.every((i:{verdict:string})=>i.verdict==='False'));
 // schedule: not public yet, listed as scheduled
 const second=(await call('/admin/fact-checks',201,desk.token,'POST',{...filled,title:'A second claim about a map',mythImageId:await upload(desk.token,'#aa8844'),truthImageId:await upload(desk.token,'#4488aa')})).item;checksCreated.push(second.id);
 await call('/admin/fact-checks/'+second.id+'/actions',400,desk.token,'POST',{action:'schedule',version:second.version,publishAt:new Date(Date.now()-60000).toISOString()});
 const at=new Date(Date.now()+3600_000).toISOString();
 const sched=(await call('/admin/fact-checks/'+second.id+'/actions',200,desk.token,'POST',{action:'schedule',version:second.version,publishAt:at})).item;
 assert.equal(sched.status,'scheduled');await call('/fact-checks/'+second.slug,404);
 assert.ok(!(await call('/discovery',200)).pages.some((p:{path:string})=>p.path==='/fact-check/'+second.slug),'Scheduled fact check stays out of the sitemap source');
 assert.equal((await call('/admin/fact-checks?status=scheduled',200,desk.token)).items.filter((i:{id:string})=>i.id===second.id).length,1);
 assert.ok((await call('/admin/fact-checks',200,desk.token)).counts.scheduled>=1);
 // unpublish hides it; only a person with delete may delete or restore
 const hidden=(await call('/admin/fact-checks/'+created.id+'/actions',200,desk.token,'POST',{action:'unpublish',version:live.version})).item;
 assert.equal(hidden.status,'unpublished');await call('/fact-checks/'+created.slug,404);
 assert.ok(!(await call('/discovery',200)).pages.some((p:{path:string})=>p.path==='/fact-check/'+created.slug),'Unpublished fact check leaves the sitemap source');
 await call('/admin/fact-checks/'+created.id+'/actions',403,editor.token,'POST',{action:'delete',version:hidden.version});
 const gone=(await call('/admin/fact-checks/'+created.id+'/actions',200,desk.token,'POST',{action:'delete',version:hidden.version})).item;
 assert.equal(gone.status,'deleted');await call('/admin/fact-checks/'+created.id,200,desk.token);
 await call('/admin/fact-checks/'+created.id,404,desk.token,'PATCH',{...filled,version:gone.version});
 const back=(await call('/admin/fact-checks/'+created.id+'/actions',200,desk.token,'POST',{action:'restore',version:gone.version})).item;assert.equal(back.status,'draft');
 // image route is private to managers
 await call('/admin/fact-checks/media/'+truthImage,403,reader.token);
 const audits=(await db.query("select count(*)::int n from audit_log where target_id=$1 and action like 'fact_check.%'",[created.id])).rows[0].n;
 assert.ok(audits>=5,'Every change is audited');
 console.log(JSON.stringify({passed:true,checks}));
}finally{
 for(const id of checksCreated)await db.query('delete from fact_checks where id=$1',[id]);
 for(const id of media)await db.query('delete from media where id=$1',[id]);
 for(const id of users){await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);}
 for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);
 const mediaDir=path.resolve(process.env.MEDIA_DIR||'../media');for(const file of files)await fs.unlink(path.join(mediaDir,file)).catch(()=>{});
 await db.end();
}
