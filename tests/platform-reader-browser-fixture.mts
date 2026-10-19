import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();
const statePath='/tmp/psf-reader-browser-fixture.json',mode=process.argv[2]||'setup';
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
try{
 if(mode==='cleanup'){
  const s=JSON.parse(await fs.readFile(statePath,'utf8'));
  await db.query('delete from content_locations where content_slug=$1',[s.slug]);await db.query('delete from posts where id=$1',[s.postId]);
  for(const id of s.userIds)await db.query('delete from users where id=$1',[id]);assert.deepEqual(await digest(),s.archive);await fs.unlink(statePath);console.log(JSON.stringify({cleaned:true,archiveRows:s.archive.n,archiveChecksumUnchanged:true}));
 }else{
  await assert.rejects(fs.access(statePath),'Clean the prior reader fixture before another setup.');
  const marker='reader-qa-'+Date.now(),postId=randomUUID(),userIds=[randomUUID(),randomUUID()],slug=marker,archive=await digest();
  const s={marker,postId,userIds,slug,archive};await fs.writeFile(statePath,JSON.stringify(s,null,2));
  for(let i=0;i<2;i++){
   await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,'!local-reader-fixture',now(),true)",[userIds[i],marker+'-'+i+'@example.invalid',i?'Local Private Writer':'Local Public Expert']);
   await db.query('insert into profiles(user_id,slug,display_name,title,affiliation,bio,is_public) values($1,$2,$3,$4,$5,$6,$7)',[userIds[i],marker+'-author-'+i,i?'Changed private profile name':'Changed public profile name',i?'Private job':'Senior fellow',i?'Private workplace':'Local Centre for Strategic Studies',i?'Never expose this private biography.':'Researcher focusing on regional security, maritime policy and the quality of public evidence.',i===0]);
  }
  const role=(await db.query("select id from platform_roles where key='expert'")).rows[0];if(role)await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[userIds[0],role.id]);
  const paragraph='Careful analysis begins with a clear account of the evidence. This local acceptance article tests reading comfort, navigation and professional presentation at different screen sizes. The underlying archive and its publication dates remain unchanged. ';
  const doc={type:'doc',content:['Regional context','Evidence and implications','Policy considerations'].flatMap((title,i)=>[{type:'heading',attrs:{level:2},content:[{type:'text',text:title}]},...Array.from({length:3},()=>({type:'paragraph',content:[{type:'text',text:paragraph.repeat(3)}]}))])};
  const publication={kind:'article',version:1,type:'Analysis',authors:[{name:'Sara Haider',profileSlug:marker+'-author-0',institution:'Approved institution'},{name:'Imran Khan',profileSlug:marker+'-author-1'}],abstract:'A focused reader acceptance check for clear evidence, comfortable navigation and informed editorial presentation.',files:[],references:[],takeaways:[],receivedAt:null,acceptedAt:null,reviewerCount:0};
  const live={title:'Regional security: evidence and policy choices',summary:publication.abstract,format:'Analysis',topic:'defence',subtopic:'air',tags:['Reader QA'],byline:'Sara Haider',doc,publication,featuredMediaId:null,seoTitle:null,seoDescription:null};
  await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,tags,byline,doc,publication,live,author_id,published_at,public_updated_at,corrections) values($1,$2,'studio','published',$3,$4,'Analysis','defence','air',$5,$6,$7,$8,$9,$10,'2023-06-12T18:45:00Z','2023-06-15T04:15:00Z',$11)",[postId,slug,live.title,live.summary,live.tags,live.byline,doc,publication,live,userIds[0],JSON.stringify([{kind:'correction',at:'2023-06-15T04:15:00Z',text:'The chronology in the second section has been corrected to distinguish the agreement date from the announcement date.'},{kind:'update',at:'2023-06-16T04:15:00Z',text:'A source reference has been clarified.'}])]);
  for(let i=0;i<2;i++)await db.query('insert into post_authors(post_id,position,user_id) values($1,$2,$3)',[postId,i,userIds[i]]);
  const city=(await db.query("select id from locations where name='Islamabad' and country_code='PK' and active order by population desc limit 1")).rows[0].id;
  await db.query("insert into content_locations(content_kind,content_slug,location_id,is_primary,confirmed) values('article',$1,$2,true,true)",[slug,city]);
  assert.deepEqual(await digest(),archive);console.log(JSON.stringify({url:'http://www.localhost:3001/articles/'+slug,tag:'Reader QA',archiveRows:archive.n}));
 }
}finally{await db.end();}
