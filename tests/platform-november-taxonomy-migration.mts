/** Actual SQL rehearsal: all fixtures and schema-data changes roll back on the owned QA database. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Client}=require('pg'),db=new Client({connectionString:process.env.DATABASE_OWNER_URL});
await db.connect();
const sql=await fs.readFile(new URL('../backend/src/db/migrations/0078_november_content_labels.sql',import.meta.url),'utf8');
let checks=0;
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;};
const tables=['posts','post_revisions','submissions','submission_versions','id_cards','users','profiles','user_roles','platform_roles','platform_role_grants','media','private_files','content_locations','report_numbers'];
async function fingerprint(){const result:any={};for(const table of tables){result[table]=(await db.query(`select count(*)::int count,md5(coalesce(string_agg(row_to_json(t)::text,'' order by row_to_json(t)::text),'')) hash from ${table} t`)).rows[0];}return result;}
const before=await fingerprint();
try{
 for(const mode of ['valid','inactive-target','deleted-target','merged-target','inactive-child','deleted-child','merged-child']){
  await db.query('begin');
  try{
   assert.equal((await db.query("select count(*)::int n from taxonomy_categories where kind='report_category' and slug='annual-outlook' and deleted_at is null and merged_into_id is null")).rows[0].n,0,'The rehearsal requires no real active Annual Outlook category.');
   let target=(await db.query("select * from taxonomy_categories where kind='report_category' and parent_id is null and slug='special-reports'")).rows[0];
   if(!target)target=(await db.query("insert into taxonomy_categories(kind,name,slug,active) values('report_category','Special Reports','special-reports',true) returning *")).rows[0];
   assert.equal(target.deleted_at,null);assert.equal(target.merged_into_id,null);assert.equal(target.active,true);
   const source=randomUUID(),child=randomUUID(),moved=randomUUID(),match=randomUUID(),other=randomUUID(),post=randomUUID(),slot=randomUUID(),destinationSlot=randomUUID();
   await db.query("insert into taxonomy_categories(id,kind,name,slug,parent_id,active) values($1,'report_category','Annual Outlook','annual-outlook',null,true),($2,'report_category','Rehearsal shared','rehearsal-shared',$5,true),($3,'report_category','Rehearsal shared','rehearsal-shared',$1,true),($4,'report_category','Rehearsal moved','rehearsal-moved',$1,true),($6,'report_category','Rehearsal alternative','rehearsal-alternative',null,true)",[source,match,child,moved,target.id,other]);
   const publication={kind:'report',type:'Report',category:{id:child,kind:'report',slug:'annual-outlook/rehearsal-shared',name:'Rehearsal shared'},version:1,abstract:'Retained SQL rehearsal summary.',authors:[],takeaways:[],references:[],files:[],receivedAt:null,acceptedAt:null,reviewerCount:0};
   const live={title:'Retained migration rehearsal',summary:publication.abstract,format:'Report',topic:'history',subtopic:'battles',tags:[],byline:'PSF',doc:null,publication,featuredMediaId:null,seoTitle:null,seoDescription:null};
   await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,publication,live,published_at) values($1,$2,'studio','published',$3,$4,'Report','history',$5,$6,'2020-06-15T00:00:00Z')",[post,'rehearsal-'+post,live.title,live.summary,publication,live]);
   await db.query("insert into featured_placements(id,slot_key,position,post_id,starts_at,state) values($1,'report_category_featured:annual-outlook/rehearsal-shared',1,$3,now()-interval '1 day','active'),($2,'report_category_featured:special-reports',1,$3,now()-interval '1 day','active')",[slot,destinationSlot,post]);
   if(mode==='inactive-target')await db.query('update taxonomy_categories set active=false where id=$1',[target.id]);
   if(mode==='deleted-target')await db.query('update taxonomy_categories set deleted_at=now() where id=$1',[target.id]);
   if(mode==='merged-target')await db.query('update taxonomy_categories set merged_into_id=$1 where id=$2',[other,target.id]);
   if(mode==='inactive-child')await db.query('update taxonomy_categories set active=false where id=$1',[match]);
   if(mode==='deleted-child')await db.query('update taxonomy_categories set deleted_at=now() where id=$1',[match]);
   if(mode==='merged-child')await db.query('update taxonomy_categories set merged_into_id=$1 where id=$2',[other,match]);
   const preserved=await fingerprint();
   let failure:Error|undefined;try{await db.query(sql);}catch(error){failure=error as Error;}
   if(mode!=='valid'){assert.match(failure?.message||'',/retired|destination|review/i);checks++;continue;}
   if(failure)throw failure;
   eq(await fingerprint(),preserved);
   eq((await db.query('select merged_into_id,active from taxonomy_categories where id=$1',[source])).rows[0],{merged_into_id:target.id,active:false});
   eq((await db.query('select merged_into_id,active from taxonomy_categories where id=$1',[child])).rows[0],{merged_into_id:match,active:false});
   eq((await db.query('select parent_id,merged_into_id from taxonomy_categories where id=$1',[moved])).rows[0],{parent_id:target.id,merged_into_id:null});
   eq((await db.query('select category_id from taxonomy_aliases where path=$1',['/reports/category/annual-outlook/rehearsal-shared'])).rows[0].category_id,child);
   eq((await db.query('select category_id from taxonomy_aliases where path=$1',['/reports/category/special-reports/rehearsal-moved'])).rows[0].category_id,moved);
   eq((await db.query('select state,end_reason from featured_placements where id=$1',[slot])).rows[0],{state:'ended',end_reason:'taxonomy_merged'});
   eq((await db.query('select state,ended_at from featured_placements where id=$1',[destinationSlot])).rows[0],{state:'active',ended_at:null});
   eq((await db.query("select count(*)::int n from taxonomy_categories where kind='content_label' and active and deleted_at is null and merged_into_id is null")).rows[0].n,14);
   const first=(await db.query("select md5(string_agg(row_to_json(t)::text,'' order by id)) hash from taxonomy_categories t")).rows[0].hash;
   await db.query(sql);
   eq((await db.query("select md5(string_agg(row_to_json(t)::text,'' order by id)) hash from taxonomy_categories t")).rows[0].hash,first);
   eq(await fingerprint(),preserved);
  }finally{await db.query('rollback');}
  eq(await fingerprint(),before);
 }
 eq(await fingerprint(),before);
 const receipt={observedAt:new Date().toISOString(),environment:'owned-loopback-QA; every case rolled back',passed:true,checks,migrationSha256:createHash('sha256').update(sql).digest('hex'),verified:['Annual Outlook and matching/moved children resolve through retained identities and old aliases','Frozen editions, original dates, articles/cards/accounts/files and grants stay byte-for-byte unchanged','Source featured placements end while destination bookings remain','Fourteen initial content labels and repeat SQL are idempotent','Inactive, deleted and merged report destinations/children fail closed'],protectedPostRows:before.posts.count,originalArchiveCount:(await db.query("select count(*)::int n from posts where source='archive'")).rows[0].n,productionChanged:false,stagingChanged:false};
 await fs.writeFile(new URL('../docs/platform-november-2026/TAXONOMY-MIGRATION-REHEARSAL.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');
 console.log(JSON.stringify(receipt));
}finally{await db.end();}
