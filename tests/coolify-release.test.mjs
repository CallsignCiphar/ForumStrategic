import test from 'node:test';import assert from 'node:assert/strict';import{planRelease,preflight,deployPlan}from'../deploy/coolify/release.mjs';
const sha='a'.repeat(40),config=()=>({environment:'staging',environmentId:7,database:'psf_staging',databaseResourceUuid:'stagingdatabase123',volumes:['psf-staging-articles','psf-staging-media'],archiveRows:421,coolifyApi:'https://coolify.example.org/api/v1',apps:Object.fromEntries(['api','portal','cms','website'].map((kind,i)=>[kind,{uuid:'application'+i,url:'https://'+kind+'.psf-stage.example.org'}]))});
function remote(plan,change=()=>{}){const calls=[],apps=new Map(plan.apps.map(a=>[a.uuid,{...a,environment_id:7,git_repository:'https://github.com/yaseenayub97/ForumStrategic.git',git_branch:'staging',git_commit_sha:'b'.repeat(40),build_pack:'dockerfile',is_auto_deploy_enabled:false,fqdn:a.url}]));
const request=async(method,path,data)=>{calls.push({method,path,data});const id=path.split('/')[2];let r;
 if(path.startsWith('/databases/'))r={uuid:plan.databaseResourceUuid,environment_id:7,postgres_db:'postgres',is_public:false,status:'running:healthy'};
 else if(path.endsWith('/envs')){const kind=apps.get(id).kind;r=Object.entries(kind==='website'?{ALLOW_INDEXING:'false',NEXT_PUBLIC_SHOW_PREVIEW:'false',SITE_URL:apps.get(id).url}:{DATABASE_URL:'postgres://psf_app:example@stagingdatabase123:5432/psf_staging',DATABASE_OWNER_URL:'postgres://psf_owner:example@stagingdatabase123:5432/psf_staging',RUN_MIGRATIONS:'true',ARTICLES_DIR:'/app/articles',MEDIA_DIR:'/app/media',OPS_HEALTH_TOKEN:'o'.repeat(32),CLAMD_HOST:'clamav',COOKIE_DOMAIN:'',SMTP_URL:'smtp://psf-staging-mailpit:1025'}).map(([key,value])=>({key,value,is_preview:false,is_buildtime:true,is_runtime:true}));if(kind!=='api')r.push({key:'API_URL',value:plan.apps[0].url},{key:'NEXT_PUBLIC_SITE_URL',value:plan.apps[3].url},{key:'NEXT_PUBLIC_API_URL',value:plan.apps[0].url});}
 else if(path.endsWith('/storages'))r={persistent_storages:[{mount_path:'/app/articles',name:'psf-staging-articles'},{mount_path:'/app/media',name:'psf-staging-media'}],file_storages:[]};
 else if(method==='PATCH'){Object.assign(apps.get(id),data);r={uuid:id};}
 else if(path.startsWith('/applications/'))r={...apps.get(id)};
 else if(path.startsWith('/deploy?'))r={deployments:[{resource_uuid:new URL('https://example.org'+path).searchParams.get('uuid'),deployment_uuid:'deployment123'}]};
 else if(path.startsWith('/deployments/'))r={status:'finished',commit:sha};else throw Error('unexpected');
 change(method,path,r);return r;};return{request,calls};}
test('plan rejects moving refs, wrong branch, duplicate IDs and production-shaped staging',()=>{for(const mutate of [c=>c.environment='wrong',c=>c.database='psf',c=>c.volumes=['psf-articles','psf-media'],c=>c.apps.website.url='https://staging.forumstrategic.com',c=>c.apps.cms.uuid=c.apps.api.uuid,c=>c.coolifyApi='http://coolify.example.org/api/v1',c=>c.archiveRows=0]){const c=config();mutate(c);assert.throws(()=>planRelease(c,sha,'staging'));}assert.throws(()=>planRelease(config(),'main','staging'));assert.throws(()=>planRelease(config(),sha,'main'));});
test('every resource is preflighted before any mutation',async()=>{const p=planRelease(config(),sha,'staging'),r=remote(p,(_m,path,data)=>{if(path.endsWith('/envs')&&path.includes(p.apps[3].uuid))data.find(e=>e.key==='ALLOW_INDEXING').value='true';});await assert.rejects(deployPlan(p,r.request),/unsafe_ALLOW_INDEXING/);assert.ok(r.calls.every(c=>c.method==='GET'));});
test('database, mounts, mail, cookie, repository and direct-auto-deploy mismatches fail closed',async()=>{for(const change of [(_m,path,r)=>{if(path.endsWith('/storages'))r.persistent_storages[0].name='psf-articles';},(_m,path,r)=>{if(path.endsWith('/envs')){const e=r.find(x=>x.key==='DATABASE_URL');if(e)e.value='postgres://app:example@db/psf';}},(_m,path,r)=>{if(path.endsWith('/envs')){const e=r.find(x=>x.key==='COOKIE_DOMAIN');if(e)e.value='.forumstrategic.com';}},(_m,path,r)=>{if(path.endsWith('/envs')&&!path.includes('application3'))r.push({key:'RESEND_API_KEY',value:'configured'});},(_m,_path,r)=>{if(r.git_repository)r.git_repository='https://github.com/other/repo';},(_m,_path,r)=>{if(r.git_branch)r.is_auto_deploy_enabled=true;}]){const p=planRelease(config(),sha,'staging'),r=remote(p,change);await assert.rejects(preflight(p,r.request));assert.ok(r.calls.every(c=>c.method==='GET'));}});
test('successful release pins exact commit and completes API, Portal, CMS, website in order',async()=>{const p=planRelease(config(),sha,'staging'),r=remote(p),checks=[];const result=await deployPlan(p,r.request,{checkApp:async app=>checks.push(app.kind),sleep:async()=>{}});assert.deepEqual(checks,['api','portal','cms','website']);assert.equal(result.finished.length,4);assert.ok(r.calls.filter(c=>c.method==='PATCH').every(c=>c.data.git_commit_sha===sha&&c.data.is_auto_deploy_enabled===false));});
test('failed build, wrong commit, timeout and failed HTTP stop later deployments',async()=>{for(const change of [(_m,path,r)=>{if(path.startsWith('/deployments/'))r.status='failed';},(_m,path,r)=>{if(path.startsWith('/deployments/'))r.commit='c'.repeat(40);},(_m,path,r)=>{if(path.startsWith('/deployments/'))r.status='queued';}]){const p=planRelease(config(),sha,'staging'),r=remote(p,change);await assert.rejects(deployPlan(p,r.request,{pollLimit:2,sleep:async()=>{}}));assert.equal(r.calls.filter(c=>c.method==='POST').length,1);}const p=planRelease(config(),sha,'staging'),r=remote(p);await assert.rejects(deployPlan(p,r.request,{checkApp:async()=>{throw Error('health failed');}}));assert.equal(r.calls.filter(c=>c.method==='POST').length,1);});
import {requireStagedTree} from '../deploy/coolify/staging-gate.mjs';
test('promotion accepts the same tree after merge but rejects failed, inactive or different staging releases',async()=>{
 const get=(state='success',tree='tree123')=>async path=>path.startsWith('/git/commits/')?{tree:{sha:path.endsWith(sha)?'tree123':tree}}:path.includes('/statuses')?[{state}]:[{id:1,sha:'b'.repeat(40),environment:'staging',task:'psf-release'}];
 assert.equal((await requireStagedTree(sha,get())).stagingDeployment,1);
 for(const state of ['failure','pending','inactive'])await assert.rejects(requireStagedTree(sha,get(state)),/no_successful/);
 await assert.rejects(requireStagedTree(sha,get('success','different')),/no_successful/);
});

test('implicit workflow environment deployment is not evidence of the released source',async()=>{await assert.rejects(requireStagedTree(sha,async path=>path.startsWith('/git/commits/')?{tree:{sha:'same'}}:[{id:1,sha,environment:'staging',task:'deploy'}]),/no_successful/);});

test('staging database resource, host and immutable migration roles are checked before rollout',async()=>{
 const changes=[
  (_m,path,r)=>{if(path.startsWith('/databases/'))r.environment_id=1;},
  (_m,path,r)=>{if(path.startsWith('/databases/'))r.is_public=true;},
  (_m,path,r)=>{if(path.startsWith('/databases/'))r.status='exited';},
  (_m,path,r)=>{if(path.startsWith('/databases/'))r.postgres_db='psf';},
  (_m,path,r)=>{if(path.startsWith('/databases/'))r.uuid='productiondatabase';},
  (_m,path,r)=>{if(path.endsWith('/envs')){const e=r.find(e=>e.key==='DATABASE_URL');if(e)e.value='postgres://psf_app:example@productiondatabase:5432/psf_staging';}},
  (_m,path,r)=>{if(path.endsWith('/envs')){const e=r.find(e=>e.key==='DATABASE_OWNER_URL');if(e)e.value='postgres://psf_staging_owner:example@stagingdatabase123:5432/psf_staging';}}
 ];
 for(const change of changes){const p=planRelease(config(),sha,'staging'),r=remote(p,change);await assert.rejects(deployPlan(p,r.request));assert.ok(r.calls.every(c=>c.method==='GET'));}
 for(const mutate of [c=>delete c.databaseResourceUuid,c=>c.databaseResourceUuid=c.apps.api.uuid]){const c=config();mutate(c);assert.throws(()=>planRelease(c,sha,'staging'));}
});
