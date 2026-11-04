import {revalidateSite} from '../backend/src/server/revalidate.ts';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {MEDIA_DIR,mediaFileKeys} from '../backend/src/server/media.ts';
import {pool} from '../backend/src/db/client.ts';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg'),sharp=require('sharp');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL}),lock=new Pool({connectionString:process.env.DATABASE_OWNER_URL,max:1});
const marker='share-'+Date.now(),people:any[]=[],posts:string[]=[],news:string[]=[],subs:string[]=[],images:string[]=[],files:string[]=[];let checks=0;
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown)=>{assert.ok(v);checks++;};
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
async function person(name:string,permissions:string[],mfa=true){const p={id:randomUUID(),role:randomUUID(),token:randomBytes(32).toString('base64url')};people.push(p);await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,'!',now(),$4)",[p.id,marker+'-'+name+'@example.invalid','Local QA '+name,mfa]);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[p.role,marker+'-'+name,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[p.id,p.role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '3 hours',now()+interval '3 hours',true)",[p.id,createHash('sha256').update(p.token).digest('hex')]);return p;}
async function raw(route:string,p?:any,method='GET',data?:unknown,origin='http://www.localhost:3001'){return fetch('http://localhost:4000/v1'+route,{method,headers:{Origin:origin,...p?(origin.includes('attacker')?{Cookie:'psf_session='+p.token}:{Authorization:'Bearer '+p.token}):{},...data?{'Content-Type':'application/json'}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(40000)});}
async function api(route:string,status=200,p?:any,method='GET',data?:unknown,origin?:string){const r=await raw(route,p,method,data,origin),value=await r.json();assert.equal(r.status,status,method+' '+route+' '+JSON.stringify(value).slice(0,300));checks++;return value;}
const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'A public summary tests sharing without changing the original archive.'}]}]};
async function post(owner:any,kind='article',status='published'){
 const id=randomUUID(),slug=marker+'-'+posts.length;posts.push(id);
 const publication=kind==='article'?null:{kind,authors:[{name:'Approved Scholar',institution:'Public University'}],takeaways:[],references:[],files:[],abstract:'A carefully reviewed public abstract for a publication.',reviewerCount:kind==='research'?2:0,...kind==='report'?{reportNumber:'PSF-R-2026-9999'}:{}};
 const live={title:'Approved strategic assessment for '+kind,summary:'A public summary explains why the approved publication remains separate from its working copy.',format:kind==='report'?'Report':'Analysis',topic:'defence',subtopic:'air',tags:[],byline:'Approved Author',doc,featuredMediaId:null,seoTitle:null,seoDescription:null,publication};
 await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,byline,doc,live,publication,author_id,created_by,published_at) values($1,$2,'studio',$3,$4,$5,$6,'defence','air',$7,$8,$9,$10,$11,$11,'2023-02-01T12:00:00Z')",[id,slug,status,live.title,live.summary,live.format,live.byline,doc,live,publication,owner.id]);return {id,slug,kind,live};
}
async function image(owner:any,options:{width?:number;height?:number;public?:boolean;noise?:boolean}={}){
 const id=randomUUID(),key='2026/10/'+id+'.jpg';images.push(id);files.push(key);const width=options.width||1200,height=options.height||630;
 const bytes=options.noise?await sharp(randomBytes(width*height*3),{raw:{width,height,channels:3}}).jpeg({quality:85}).toBuffer():await sharp({create:{width,height,channels:3,background:'#198348'}}).jpeg().toBuffer();
 await fs.mkdir(path.dirname(path.join(MEDIA_DIR,key)),{recursive:true});await fs.writeFile(path.join(MEDIA_DIR,key),bytes);
 await db.query("insert into media(id,storage_key,file_key,is_public,original_name,mime,bytes,width,height,sha256,alt,uploaded_by) values($1,$2,$2,$3,$4,'image/jpeg',$5,$6,$7,$8,$9,$10)",[id,key,options.public!==false,marker+'.jpg',bytes.length,width,height,createHash('sha256').update(bytes).digest('hex'),'Approved share artwork',owner.id]);return {id,version:1,key};
}
const settings=(p:any)=>'/admin/publications/'+p.id+'/share';
const choice=(r:any,m:any)=>({version:r.version,recordVersion:r.recordVersion,mediaId:m?.id||null,mediaVersion:m?.version||null});
async function web(route:string,status=200){const r=await fetch('http://www.localhost:3001'+route,{headers:{'User-Agent':'facebookexternalhit/1.1'},redirect:'manual',signal:AbortSignal.timeout(45000)});assert.equal(r.status,status,route+' '+await (r.status===status?Promise.resolve(''):r.clone().text()).then(v=>v.slice(0,300)));checks++;return r;}
async function jpeg(route:string,label:string){const r=await web(route);eq(r.headers.get('content-type'),'image/jpeg');yes(r.headers.get('cache-control')?.includes('no-store'));const bytes=Buffer.from(await r.arrayBuffer()),m=await sharp(bytes).metadata();eq(m.width,1200);eq(m.height,630);yes(bytes.length<300000);await fs.writeFile('/tmp/psf-share-'+label+'.jpg',bytes);return bytes;}
async function blockedRequest(start:()=>Promise<Response>,change:()=>Promise<unknown>){await lock.query('begin');await lock.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");const response=start();let waiting=false;for(let i=0;i<100;i++){const result=await lock.query("select 1 from pg_locks where locktype='advisory' and not granted");if(result.rowCount){waiting=true;break;}await new Promise(r=>setTimeout(r,20));}assert.ok(waiting);await change();await lock.query('commit');return response;}
const originalModule=(await db.query("select * from platform_settings where key='modules'")).rows[0];
try{
 await db.query("insert into platform_settings(key,value) values('modules',$1) on conflict(key) do update set value=excluded.value",[{research:{enabled:true}}]);await revalidateSite(['articles','research','home']);
 const all=['articles.view_all','articles.publish','reports.view_all','reports.publish','research.view_all','research.see_identities','research.publish','newsroom.manage','media.manage'];
 const owner=await person('owner',all),editor=await person('editor',all),viewer=await person('viewer',['articles.view_all']),other=await person('wrong-family',['reports.view_all','reports.publish']),noMfa=await person('no-mfa',all,false),peer=await person('peer',['research.review']),publisher=await person('publisher',['articles.view_all','articles.publish']);
 const p=await post(owner),report=await post(owner,'report'),research=await post(owner,'research'),draft=await post(owner,'article','draft'),m=await image(editor),wrong=await image(editor,{height:800}),privateImage=await image(editor,{public:false});
 const sid=randomUUID();subs.push(sid);await db.query("insert into submissions(id,author_id,title,type,status,area_topic,abstract,published_post_id) values($1,$2,$3,'Research paper','published','defence',$4,$5)",[sid,owner.id,research.live.title,research.live.summary,research.id]);
 await api(settings(p),401);await api(settings(p),403,other);await api(settings(p),403,peer);await api(settings(p),403,noMfa);
 eq((await api(settings(p),200,viewer)).canManage,false);eq((await api(settings(p),200,owner)).canManage,false);
 let s=await api(settings(p),200,editor);eq(s.version,0);eq(s.canManage,true);eq(s.image,null);
 for(const person of [viewer,owner,other,noMfa,peer])await api(settings(p),403,person,'PUT',choice(s,m));
 await api(settings(p),403,editor,'PUT',choice(s,m),'https://attacker.invalid');
 for(const img of [wrong,privateImage,{id:randomUUID(),version:1},{id:m.id,version:999}])await api(settings(p),400,editor,'PUT',choice(s,img));
 await api(settings(p),400,editor,'PUT',{...choice(s,m),mediaVersion:null});await api(settings(p),400,editor,'PUT',{...choice(s,m),unexpected:true});await api(settings(p),409,editor,'PUT',{...choice(s,m),recordVersion:999});
 const start=await api('/share/article/'+p.slug);yes(!start.override);eq(start.publishedAt,'2023-02-01T12:00:00.000Z');eq(start.title,p.live.title);
 await db.query("update posts set title='PRIVATE WORKING TITLE' where id=$1",[p.id]);eq((await api('/share/article/'+p.slug)).title,p.live.title);
 s=await api(settings(p),200,editor,'PUT',choice(s,m));eq(s.version,1);eq(s.image.version,1);
 let card=await api('/share/article/'+p.slug);yes(card.override.url.endsWith('?v=1'));yes(card.revision!==start.revision);eq(card.publishedAt,start.publishedAt);eq(card.modifiedAt,start.modifiedAt);
 await api(settings(p),409,editor,'PUT',{...choice(s,m),version:0});
 const second=await image(editor),race=await Promise.all([raw(settings(p),editor,'PUT',choice(s,second)),raw(settings(p),editor,'PUT',choice(s,null))]);eq(race.map(r=>r.status).sort(),[200,409]);s=await api(settings(p),200,editor);s=await api(settings(p),200,editor,'PUT',choice(s,m));
 const beforeReplace=(await api('/share/article/'+p.slug)).revision;await db.query("update media set alt='A later library description',version=version+1 where id=$1",[m.id]);card=await api('/share/article/'+p.slug);eq(card.override.alt,'Approved share artwork');eq(card.revision,beforeReplace);
 await api('/admin/cms/media/'+m.id,409,editor,'DELETE',{version:2,reason:'Attempt to remove referenced share artwork.'});
 yes((await api('/admin/cms/media/'+m.id,200,editor)).usage.some((u:any)=>u.kind==='share image'));
 yes((await api('/cms/media?kind=share',200,publisher)).media.some((item:any)=>item.id===m.id));await api('/cms/media?kind=body',403,publisher);
 await jpeg('/share/article/'+p.slug,'override');
 s=await api(settings(p),200,editor,'PUT',choice(s,null));eq(s.image,null);eq((await api('/share/article/'+p.slug)).override,null);yes(s.version>1);
 const noisy=await image(editor,{noise:true});s=await api(settings(p),200,editor,'PUT',choice(s,noisy));await jpeg('/share/article/'+p.slug,'complex-override');s=await api(settings(p),200,editor,'PUT',choice(s,null));
 await db.query("update posts set featured_media_id=$2::text::uuid,live=jsonb_set(live,'{featuredMediaId}',to_jsonb($2::text)) where id=$1",[p.id,second.id]);
 const withPhoto=await jpeg('/share/article/'+p.slug,'with-photo'),pixel=await sharp(withPhoto).extract({left:1190,top:250,width:1,height:1}).raw().toBuffer();yes(pixel[1]>80);
 const longTitle='A detailed assessment of Pakistan’s regional security and international economic cooperation across Central Asia, the Indian Ocean and the wider world';
 await db.query("update posts set live=jsonb_set(live,'{title}',to_jsonb($2::text)) where id=$1",[p.id,longTitle]);await jpeg('/share/article/'+p.slug,'long-title');
 for(const item of [p,report,research]){const c=await api('/share/'+item.kind+'/'+item.slug);eq(c.kind,item.kind);yes(c.description.length<=160);if(item.kind==='research')eq(c.badge,'PEER-REVIEWED');if(item.kind==='report')yes(c.kicker.includes('REPORT · PDF · PSF-R-2026-9999'));await jpeg('/share/'+item.kind+'/'+item.slug,item.kind);const page=await web(c.canonicalPath),html=await page.text();yes(html.includes('og:image'));yes(html.includes('/share/'+item.kind+'/'+item.slug));yes(html.includes('image/jpeg'));yes(html.includes('name="twitter:card"'));}
 await api('/share/report/'+p.slug,404);await api('/share/article/'+draft.slug,410);await web('/share/article/'+draft.slug,410);
 const dr=await api(settings(draft),200,editor);await api(settings(draft),200,editor,'PUT',choice(dr,second));await web('/share/article/'+draft.slug,410);
 await db.query("update posts set published_at='2099-01-01' where id=$1",[p.id]);await api('/share/article/'+p.slug,404);await web('/share/article/'+p.slug,404);
 await db.query("update posts set published_at='2023-02-01T12:00:00Z',status='deleted',deleted_at=now() where id=$1",[p.id]);await web('/share/article/'+p.slug,410);s=await api(settings(p),200,editor);eq(s.canManage,false);await api(settings(p),409,editor,'PUT',choice(s,second));
 await db.query("update posts set status='published',deleted_at=null where id=$1",[p.id]);
 const ni=randomUUID(),ns=marker+'-news';news.push(ni);await db.query("insert into newsroom_posts(id,slug,headline,summary,location_id,status,published_at,created_by) values($1,$2,'Approved newsroom headline','A verified newsroom update for testing public previews.','country-pk','published','2023-02-01T12:00:00Z',$3)",[ni,ns,owner.id]);
 const n=await api('/share/newsroom/'+ns);yes(n.kicker.startsWith('NEWSROOM'));yes(n.meta.endsWith('PKT'));eq(n.image,null);await jpeg('/share/newsroom/'+ns,'newsroom');const nr=await api('/admin/newsroom/'+ni+'/share',200,editor);await api('/admin/newsroom/'+ni+'/share',200,editor,'PUT',choice(nr,second));yes((await api('/share/newsroom/'+ns)).override);await api('/admin/newsroom/'+ni+'/share',403,viewer);await db.query("update newsroom_posts set status='deleted',deleted_at=now() where id=$1",[ni]);await web('/share/newsroom/'+ns,410);
 const newsHtml=await web('/about');yes((await newsHtml.text()).includes('/share/page/about'));await jpeg('/share/page/about','static');await jpeg('/opengraph-image','default');await web('/share/page/not-a-template',404);
 const article=await api('/articles/'+p.slug),author=await api('/share/author/'+article.author.slug);eq(author.title,article.author.name);await jpeg('/share/author/'+article.author.slug,'author');await web('/share/author/unknown-'+marker,404);
 // No stale authorization after a wait on the shared permission lock.
 s=await api(settings(p),200,publisher);
 let response=await blockedRequest(()=>raw(settings(p),publisher,'PUT',choice(s,second)),()=>lock.query("update platform_roles set permissions=array['articles.view_all'] where id=$1",[publisher.role]));eq(response.status,403);
 await db.query('update platform_roles set permissions=$2 where id=$1',[publisher.role,['articles.view_all','articles.publish']]);
 response=await blockedRequest(()=>raw(settings(p),publisher,'PUT',choice(s,second)),()=>lock.query('update sessions set revoked_at=now() where user_id=$1',[publisher.id]));eq(response.status,403);
 eq(await digest(),before);const receipt={observedAt:new Date().toISOString(),passed:true,checks,archiveRows:before.n,archiveUnchanged:true,productionChanged:false,scope:'Independent current publisher, family/reviewer/MFA/CSRF gates; image dimensions/privacy/version pinning; CAS/concurrency/permission and session revocation after waiting; unchanged dates/working-copy separation; full family/static/author JPEG and bot metadata; hidden/deleted/future copied URL denial.'};await fs.writeFile(new URL('../docs/platform-november-2026/SHARE-API-REGRESSION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 if(originalModule)await db.query("update platform_settings set value=$1,version=$2,updated_by=$3,updated_at=$4,locked=$5 where key='modules'",[originalModule.value,originalModule.version,originalModule.updated_by,originalModule.updated_at,originalModule.locked]);else await db.query("delete from platform_settings where key='modules'");await revalidateSite(['articles','research','home']);
 await lock.query('rollback').catch(()=>{});for(const id of subs)await db.query('delete from submissions where id=$1',[id]);for(const id of posts)await db.query('delete from posts where id=$1',[id]);for(const id of news)await db.query('delete from newsroom_posts where id=$1',[id]);for(const id of images){const keys=await mediaFileKeys(id);await db.query('delete from media where id=$1',[id]);for(const key of keys)await fs.unlink(path.join(MEDIA_DIR,key)).catch(()=>{});}for(const f of files)await fs.unlink(path.join(MEDIA_DIR,f)).catch(()=>{});
 for(const p of people){await db.query('delete from sessions where user_id=$1',[p.id]);await db.query('delete from users where id=$1',[p.id]);await db.query('delete from platform_roles where id=$1',[p.role]);}await db.query('delete from email_outbox where "to" like $1',[marker+'%']);eq(await digest(),before);await db.end();await lock.end();await pool.end();
}
