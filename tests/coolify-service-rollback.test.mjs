import test from 'node:test';
import assert from 'node:assert/strict';
import {manifestDigest} from '../deploy/coolify/service-release.mjs';
import {context} from './helpers/release-control-fixtures.mjs';
const rollback=await import('../deploy/coolify/service-rollback.mjs').catch(()=>({}));
const kinds=['api','portal','cms','website'],sha='a'.repeat(40),image=n=>'sha256:'+String(n).repeat(64);
function fixture(){
 const c=context('staging','rollback'),plan={...c.plan,repository:'yaseenayub97/ForumStrategic',environmentId:2,serverId:0,database:'psf_staging',databaseResourceUuid:'flijunautbjwq5gbqk4qkbex',volumes:['psf-staging-articles-20261107','psf-staging-media-20261107'],archiveRows:421,apps:kinds.map(kind=>({kind,uuid:'own-'+kind,url:'https://own-'+kind+'.invalid'}))};
 const manifest={...c.manifest,schemaVersion:1,repository:plan.repository,environment:'staging',serviceUuid:plan.serviceUuid,bundle:{file:'images.tar',sha256:'5'.repeat(64)},images:Object.fromEntries(kinds.map((k,i)=>[k,{id:image(i+1),reference:'psf-staging-release/'+k+':'+sha}]))};
 const approval={schemaVersion:1,repository:plan.repository,environment:'staging',commit:sha,workflow:'PSF CI',event:'push',conclusion:'success',runnerId:21,executedJobs:6,runId:1234,manifestDigest:manifestDigest(manifest)};
 c.permit.manifestDigest=manifestDigest(manifest);c.permit.attemptId='attempt-test0001';
 const state={...c.state,serviceUuid:plan.serviceUuid,environmentId:2,serverId:0,database:plan.database,databaseResourceUuid:plan.databaseResourceUuid,volumes:plan.volumes,archiveRows:421,fullArticles:421,configurationDigest:'6'.repeat(64),protectedConfigurationDigest:'7'.repeat(64),productionDigest:'8'.repeat(64),recoverySnapshot:true,safety:Object.fromEntries(['hostOnlyCookies','productionHostOnlyCookies','productionComingSoon','productionIndexingOff','indexingOff','previewOff','mailCatcherOnly','separateSecrets','separateNetworks','restrictedDatabase','appendOnlyAudit','privateGate','resourceBudget','autoDeploymentOff'].map(k=>[k,true])),infrastructure:{postgres:'original-db',scanner:'original-scanner',mailpit:'original-mailpit'},apps:plan.apps.map((a,i)=>({...a,imageId:manifest.images[a.kind].id,sourceCommit:sha,healthy:a.kind!=='api',scopedEnvironment:true,nativeTargetMatches:false}))};
 const targets=c.options.targets,calls=[];let active;
 const request=async(action,data)=>{
  calls.push({action,data});
  if(action==='recovery-prepare')return{snapshot:structuredClone(state),manifest,approval,authorization:c.permit,evidence:c.records,targets};
  if(action==='recovery-checkpoint')return{checkpointSaved:true};
  if(action==='recover'){active=data.kind;const t=targets.find(t=>t.kind===active),app=state.apps.find(a=>a.kind===active);Object.assign(app,{imageId:t.imageId,sourceCommit:t.commit,healthy:true,nativeTargetMatches:true});return{activityId:calls.length};}
  if(action==='operation')return{status:'finished'};
  if(action==='snapshot')return structuredClone(state);
  if(action==='recovery-finish')return{rollbackRecorded:true,snapshot:{...structuredClone(state),recoverySnapshot:false}};
  throw Error('Unexpected fixture transport action');
 };
 return{c,plan,state,targets,calls,request};
}
async function run(f,attempt='attempt-test0001'){assert.equal(typeof rollback.rollbackServicePlan,'function','Bounded rollback is implemented');return rollback.rollbackServicePlan(f.plan,attempt,f.request,{now:f.c.options.now,sleep:async()=>{}});}
test('stopped API does not block reverse-order rollback and current records are preserved',async()=>{
 const f=fixture(),result=await run(f);assert.deepEqual(f.calls.filter(c=>c.action==='recover').map(c=>c.data.kind),['website','cms','portal','api']);assert.equal(result.finished.length,4);assert.equal(result.currentDataPreserved,true);assert.equal(f.calls[1].action,'recovery-checkpoint');
});
test('a partial API-only update recovers only changed or unhealthy applications',async()=>{
 const f=fixture();for(const app of f.state.apps)if(app.kind!=='api'){const t=f.targets.find(t=>t.kind===app.kind);Object.assign(app,{imageId:t.imageId,sourceCommit:t.commit,nativeTargetMatches:true});}
 const result=await run(f);assert.deepEqual(f.calls.filter(c=>c.action==='recover').map(c=>c.data.kind),['api']);assert.equal(result.skipped.length,3);
 const stopped=fixture();for(const app of stopped.state.apps){const t=stopped.targets.find(t=>t.kind===app.kind);Object.assign(app,{imageId:t.imageId,sourceCommit:t.commit,nativeTargetMatches:true});}await run(stopped);assert.deepEqual(stopped.calls.filter(c=>c.action==='recover').map(c=>c.data.kind),['api'],'Already-target but stopped API must restart');
});
test('unknown images, changed data/schema/peer and failed recovery stop without later apps',async()=>{
 const unknown=fixture();unknown.state.apps[0].imageId=image(0);await assert.rejects(run(unknown));assert.equal(unknown.calls.some(c=>c.action==='recover'),false);
 for(const mutate of [s=>s.dataDigest='0'.repeat(64),s=>s.filesDigest='0'.repeat(64),s=>s.productionDigest='0'.repeat(64),s=>s.schemaDigest='0'.repeat(64),s=>s.infrastructure.postgres='recreated-db',s=>s.protectedConfigurationDigest='0'.repeat(64)]){
  const f=fixture(),original=f.request;f.request=async(a,p)=>{const r=await original(a,p);if(a==='snapshot')mutate(r);return r;};await assert.rejects(run(f));assert.equal(f.calls.filter(c=>c.action==='recover').length,1);
 }
 const failed=fixture(),original=failed.request;failed.request=async(a,p)=>a==='operation'?{status:'error'}:original(a,p);await assert.rejects(run(failed));assert.equal(failed.calls.filter(c=>c.action==='recover').length,1);
 for(const attempt of ['../attempt-secret','/root/attempt-test0001','attempt-x','attempt-TEST0001']){const f=fixture();await assert.rejects(run(f,attempt));assert.equal(f.calls.length,0);}
});

test('healthy old runtime with candidate native pins must be recovered rather than skipped',async()=>{
 const f=fixture();for(const app of f.state.apps){const t=f.targets.find(t=>t.kind===app.kind);Object.assign(app,{imageId:t.imageId,sourceCommit:t.commit,healthy:true,nativeTargetMatches:true,nativeTargetMatches:app.kind!=='api'});}
 await run(f);assert.deepEqual(f.calls.filter(c=>c.action==='recover').map(c=>c.data.kind),['api']);
});
