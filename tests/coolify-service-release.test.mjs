import test from 'node:test';
import {readFileSync,mkdtempSync,writeFileSync,chmodSync,symlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import * as release from '../deploy/coolify/release.mjs';
import * as native from '../deploy/coolify/service-release.mjs';

const sha='a'.repeat(40);
const require=createRequire(import.meta.url);
test('release auditing pins the supported Lighthouse generation without weakening the gate',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/release.yml',import.meta.url),'utf8');
 assert.match(workflow,/@lhci\/cli@0\.16\.0/);
 assert.doesNotMatch(workflow,/@lhci\/cli@0\.15\.1/);
});

test('private audit transport accepts only same-origin owner-only regular credentials',()=>{
 const dir=mkdtempSync(join(tmpdir(),'psf-private-audit-')),file=join(dir,'access.md'),previous=process.env.PSF_STAGING_ACCESS_FILE;
 try{
  writeFileSync(file,'Username: `disposable-reader`\nPassword: `unit-test-only`\n',{mode:0o600});process.env.PSF_STAGING_ACCESS_FILE=file;
  const {access}=require('../deploy/lighthouse/private-access.cjs');
  assert.deepEqual(access('https://staging.forumstrategic.com'),{username:'disposable-reader',password:'unit-test-only'});
  assert.throws(()=>access('https://www.forumstrategic.com'));
  chmodSync(file,0o644);assert.throws(()=>access('https://staging.forumstrategic.com'));
  chmodSync(file,0o600);symlinkSync(file,join(dir,'link.md'));process.env.PSF_STAGING_ACCESS_FILE=join(dir,'link.md');assert.throws(()=>access('https://staging.forumstrategic.com'));
 }finally{if(previous===undefined)delete process.env.PSF_STAGING_ACCESS_FILE;else process.env.PSF_STAGING_ACCESS_FILE=previous;rmSync(dir,{recursive:true,force:true});}
});
export const nativeConfig=()=>({
 transport:'coolify-service',environment:'staging',environmentId:2,serverId:0,
 host:'103.73.102.156',serviceUuid:'yvfjwt6ulrbgp22zzae3z2jg',
 database:'psf_staging',databaseResourceUuid:'flijunautbjwq5gbqk4qkbex',
 volumes:['psf-staging-articles-20261107','psf-staging-media-20261107'],archiveRows:421,
 apps:{
  api:{uuid:'1qw2xlmfhcbddoiqwdlcpoej',url:'https://psf-api-test.103.73.102.158.sslip.io'},
  portal:{uuid:'ezu5bnm4fgghwnrdgec1gowj',url:'https://psf-portal-test.103.73.102.158.sslip.io'},
  cms:{uuid:'hmnrihq6gurbrgflanbrzlfa',url:'https://psf-cms-test.103.73.102.158.sslip.io'},
  website:{uuid:'cbp2pig9wyrvbnbc0r6dggin',url:'https://staging.forumstrategic.com'},
 },
});

test('the migrated staging service has an exact-source offline release plan',()=>{
 let plan;
 assert.doesNotThrow(()=>{plan=release.planRelease(nativeConfig(),sha,'staging');});
 assert.equal(plan.transport,'coolify-service');
 assert.equal(plan.serviceUuid,'yvfjwt6ulrbgp22zzae3z2jg');
 assert.equal(plan.repository,'yaseenayub97/ForumStrategic');
 assert.deepEqual(plan.apps.map(a=>a.kind),['api','portal','cms','website']);
 assert.equal(plan.sha,sha);
});

test('native service plans reject production, retired/swapped resources, arbitrary origins and moving source',()=>{
 for(const mutate of [
  c=>c.environment='production',c=>c.environmentId=1,c=>c.serverId=1,
  c=>c.host='103.73.102.158',c=>c.serviceUuid='ladkkcaxy1sopnxczr7fl9yv',
  c=>c.database='psf_cutover_20261107',c=>c.databaseResourceUuid='yunrb0owxoshbpf6ylh82smg',
  c=>c.volumes[0]='psf-production-articles-20261107',c=>c.archiveRows=0,
  c=>c.apps.api.uuid='1les0in5pdv9shqqogxtvt6w',
  c=>c.apps.website.url='https://www.forumstrategic.com',
  c=>c.apps.api.url='https://untrusted.example.org',
  c=>c.apps.api.url='https://psf-api-test.103.73.102.158.sslip.io/private',
  c=>c.apps.api.url='https://user:pass@psf-api-test.103.73.102.158.sslip.io',
  c=>c.apps.cms.uuid=c.apps.api.uuid,
 ]) {const value=nativeConfig();mutate(value);assert.throws(()=>release.planRelease(value,sha,'staging'));}
 assert.throws(()=>release.planRelease(nativeConfig(),'staging','staging'));
 assert.throws(()=>release.planRelease(nativeConfig(),sha,'main'));
});

test('new-IP compatibility hosts are bounded to the same isolated service and preserve the public canonical',()=>{
 const config=nativeConfig();
 for(const kind of ['api','portal','cms'])config.apps[kind].url=config.apps[kind].url.replace('102.158','102.156');
 assert.doesNotThrow(()=>release.planRelease(config,sha,'staging'));
 config.apps.website.url='https://psf-website-test.103.73.102.156.sslip.io';
 assert.throws(()=>release.planRelease(config,sha,'staging'));
});

const image=(n)=>'sha256:'+String(n).repeat(64);
const digest='d'.repeat(64);
function candidate(){return{schemaVersion:1,repository:'yaseenayub97/ForumStrategic',environment:'staging',serviceUuid:nativeConfig().serviceUuid,commit:sha,bundle:{file:'images.tar',sha256:digest},images:Object.fromEntries(['api','portal','cms','website'].map((kind,i)=>[kind,{id:image(i+1),reference:'psf-staging-release/'+kind+':'+sha}]))};}
function approval(){return{schemaVersion:1,repository:'yaseenayub97/ForumStrategic',environment:'staging',commit:sha,workflow:'PSF CI',event:'push',conclusion:'success',runnerId:21,executedJobs:6,runId:12345,manifestDigest:native.manifestDigest(candidate())};}
function snapshot(plan){return{
 serviceUuid:plan.serviceUuid,environmentId:2,serverId:0,databaseResourceUuid:plan.databaseResourceUuid,
 database:'psf_staging',configurationDigest:digest,productionDigest:'e'.repeat(64),dataDigest:'f'.repeat(64),
 volumes:[...plan.volumes],archiveRows:421,fullArticles:421,
 safety:{hostOnlyCookies:true,productionHostOnlyCookies:true,productionComingSoon:true,productionIndexingOff:true,indexingOff:true,previewOff:true,mailCatcherOnly:true,separateSecrets:true,separateNetworks:true,restrictedDatabase:true,appendOnlyAudit:true,privateGate:true,resourceBudget:true,autoDeploymentOff:true},
 infrastructure:{postgres:'postgres-original-id',scanner:'scanner-original-id',mailpit:'mailpit-original-id'},
 apps:plan.apps.map(a=>({...a,imageId:image(9),sourceCommit:'b'.repeat(40),scopedEnvironment:true,healthy:true})),
};}

test('candidate images require a separate exact-source CI approval and bounded immutable identities',()=>{
 const plan=release.planRelease(nativeConfig(),sha,'staging');
 assert.equal(typeof native.validateServiceManifest,'function');
 assert.doesNotThrow(()=>native.validateServiceManifest(plan,candidate(),approval()));
 for(const mutate of [m=>m.commit='b'.repeat(40),m=>m.environment='production',m=>m.serviceUuid='ladkkcaxy1sopnxczr7fl9yv',m=>m.bundle.file='../images.tar',m=>m.bundle.sha256='bad',m=>m.images.api.id='latest',m=>m.images.api.reference='psf-migration/api:20261107',m=>delete m.images.cms]){
  const m=candidate();mutate(m);assert.throws(()=>native.validateServiceManifest(plan,m,approval()));
 }
 for(const mutate of [a=>a.commit='c'.repeat(40),a=>a.event='pull_request',a=>a.runnerId=22,a=>a.executedJobs=5,a=>a.conclusion='skipped',a=>a.environment='production',a=>a.repository='other/repo',a=>a.runId=0]){
  const a=approval();mutate(a);assert.throws(()=>native.validateServiceManifest(plan,candidate(),a));
 }
 assert.throws(()=>native.validateServiceManifest(plan,candidate(),undefined));
 const different=candidate();different.bundle.sha256='e'.repeat(64);different.images.api.id=image(8);
 assert.throws(()=>native.validateServiceManifest(plan,different,approval()),/approved_artifact_manifest/);
});

test('every native service safety boundary is checked before import or deployment',async()=>{
 const plan=release.planRelease(nativeConfig(),sha,'staging');
 assert.equal(typeof native.deployServicePlan,'function');
 for(const key of Object.keys(snapshot(plan).safety)){
  const state=snapshot(plan);state.safety[key]=false;const calls=[];
  await assert.rejects(native.deployServicePlan(plan,candidate(),approval(),async action=>{calls.push(action);return state;}));
  assert.deepEqual(calls,['snapshot']);
 }
 for(const mutate of [s=>s.environmentId=1,s=>s.serviceUuid='ladkkcaxy1sopnxczr7fl9yv',s=>s.database='psf',s=>s.databaseResourceUuid='production-db',s=>s.volumes[0]='psf-articles',s=>s.apps[0].uuid='wrong-api',s=>s.apps[2].healthy=false,s=>s.fullArticles=0,s=>s.configurationDigest='']){
  const state=snapshot(plan);mutate(state);const calls=[];
  await assert.rejects(native.deployServicePlan(plan,candidate(),approval(),async action=>{calls.push(action);return state;}));assert.deepEqual(calls,['snapshot']);
 }
});

function hostFixture(plan,{failure,unexpectedChange}={}){
 const state=snapshot(plan),calls=[];let requested;
 return{calls,state,request:async(action,data)=>{
  calls.push({action,data});
  if(action==='snapshot')return structuredClone(state);
  if(action==='checkpoint')return{checkpointSaved:true};
  if(action==='finish')return{releaseRecorded:true};
  if(action==='import')return{imagesVerified:true};
  if(action==='deploy'){
   requested=data.kind;
   const app=state.apps.find(a=>a.kind===requested);app.imageId=candidate().images[requested].id;app.sourceCommit=sha;
   if(unexpectedChange)unexpectedChange(state);
   return{activityId:calls.length};
  }
  if(action==='operation')return{status:failure||'finished'};
  throw Error('unexpected host action');
 }};
}

test('successful native release verifies exact images in order while preserving infrastructure and production',async()=>{
 const plan=release.planRelease(nativeConfig(),sha,'staging'),host=hostFixture(plan);
 const result=await native.deployServicePlan(plan,candidate(),approval(),host.request,{sleep:async()=>{}});
 assert.deepEqual(host.calls.filter(c=>c.action==='deploy').map(c=>c.data.kind),['api','portal','cms','website']);
 assert.equal(result.finished.length,4);assert.equal(result.commit,sha);
 assert.deepEqual(result.infrastructure,snapshot(plan).infrastructure);
 assert.ok(host.calls.filter(c=>c.action==='deploy').every(c=>c.data.expectedConfigurationDigest===digest));
});

test('native errors, timeouts, image mismatch or unrelated changes stop after the first application',async()=>{
 const plan=release.planRelease(nativeConfig(),sha,'staging');
 for(const failure of ['error','killed','cancelled','closed','unknown','queued']){
  const host=hostFixture(plan,{failure});await assert.rejects(native.deployServicePlan(plan,candidate(),approval(),host.request,{pollLimit:1,sleep:async()=>{}}));
  assert.equal(host.calls.filter(c=>c.action==='deploy').length,1);
 }
 for(const unexpectedChange of [s=>s.apps[0].imageId=image(8),s=>s.apps[1].imageId=image(8),s=>s.apps[0].sourceCommit='b'.repeat(40),s=>s.apps[0].scopedEnvironment=false,s=>s.infrastructure.postgres='recreated-db',s=>s.productionDigest='changed',s=>s.dataDigest='changed']){
  const host=hostFixture(plan,{unexpectedChange});await assert.rejects(native.deployServicePlan(plan,candidate(),approval(),host.request,{sleep:async()=>{}}));assert.equal(host.calls.filter(c=>c.action==='deploy').length,1);
 }
});

test('the durable checkpoint precedes import and survives an API activity failure',async()=>{
 const plan=release.planRelease(nativeConfig(),sha,'staging'),host=hostFixture(plan,{failure:'error'});
 await assert.rejects(native.deployServicePlan(plan,candidate(),approval(),host.request));
 assert.deepEqual(host.calls.slice(0,4).map(c=>c.action),['snapshot','checkpoint','import','deploy']);
 assert.equal(host.calls.filter(c=>c.action==='finish').length,0);
});
