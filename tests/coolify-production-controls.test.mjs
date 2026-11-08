import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '../deploy/coolify/service-release.mjs';

const sha='a'.repeat(40);
export function productionConfig(){return{
 transport:'coolify-service',environment:'production',host:'103.73.102.156',serverId:0,environmentId:1,
 serviceUuid:'ladkkcaxy1sopnxczr7fl9yv',database:'psf_cutover_20261107',databaseResourceUuid:'yunrb0owxoshbpf6ylh82smg',
 volumes:['psf-production-articles-20261107','psf-production-media-20261107'],archiveRows:421,
 apps:{api:{uuid:'1les0in5pdv9shqqogxtvt6w',url:'https://api.forumstrategic.com'},portal:{uuid:'lwnswnsxnt0swkysrj4uqhgz',url:'https://portal.forumstrategic.com'},cms:{uuid:'gedsojuqkzvrdpqdaiwamgdb',url:'https://cms.forumstrategic.com'},website:{uuid:'xlzpsfs69s68oggvhzvflysu',url:'https://www.forumstrategic.com'}},
};}
test('complete verified production resources have a main-only offline plan',()=>{
 const p=service.planServiceRelease(productionConfig(),sha,'main');
 assert.equal(p.environment,'production');assert.equal(p.serviceUuid,'ladkkcaxy1sopnxczr7fl9yv');
 assert.equal(p.database,'psf_cutover_20261107');assert.deepEqual(p.apps.map(a=>a.kind),['api','portal','cms','website']);
 assert.throws(()=>service.planServiceRelease(productionConfig(),sha,'staging'));
});
test('production planning rejects individual environment swaps and arbitrary public domains',()=>{
 for(const mutate of [c=>c.environmentId=2,c=>c.serverId=1,c=>c.host='103.73.102.158',c=>c.serviceUuid='yvfjwt6ulrbgp22zzae3z2jg',c=>c.database='psf_staging',c=>c.databaseResourceUuid='flijunautbjwq5gbqk4qkbex',c=>c.volumes[0]='psf-staging-articles-20261107',c=>c.apps.api.uuid='1qw2xlmfhcbddoiqwdlcpoej',c=>c.apps.website.url='https://staging.forumstrategic.com',c=>c.apps.website.url='https://www.forumstrategic.com.evil.invalid',c=>c.apps.api.url='https://api.forumstrategic.com/private']){
  const c=productionConfig();mutate(c);assert.throws(()=>service.planServiceRelease(c,sha,'main'));
 }
});

export function productionSnapshot(plan){return{
 ...plan,configurationDigest:'c'.repeat(64),protectedConfigurationDigest:'d'.repeat(64),dataDigest:'e'.repeat(64),stagingDigest:'f'.repeat(64),schemaDigest:'1'.repeat(64),launchMode:'coming_soon',fullArticles:421,
 safety:Object.fromEntries(['hostOnlyCookies','productionHostOnlyCookies','productionComingSoon','productionIndexingOff','indexingOff','previewOff','mailCatcherOnly','separateSecrets','separateNetworks','restrictedDatabase','appendOnlyAudit','privateGate','resourceBudget','autoDeploymentOff','productionMailConfigured'].map(k=>[k,true])),
 infrastructure:{postgres:'original-postgres',scanner:'original-scanner'},
 apps:plan.apps.map(a=>({...a,imageId:'sha256:'+'9'.repeat(64),sourceCommit:'b'.repeat(40),healthy:true,scopedEnvironment:true})),
};}
export function productionManifest(plan){return{schemaVersion:1,repository:plan.repository,environment:'production',serviceUuid:plan.serviceUuid,commit:plan.sha,applicationDigest:'2'.repeat(64),bundle:{file:'images.tar',sha256:'3'.repeat(64)},images:Object.fromEntries(plan.apps.map((a,i)=>[a.kind,{id:'sha256:'+String(i+4).repeat(64),reference:'psf-production-release/'+a.kind+':'+plan.sha}]))};}
test('production snapshot retains provider/isolation/launch guards and permits additional published articles',()=>{
 const plan=service.planServiceRelease(productionConfig(),sha,'main'),state=productionSnapshot(plan);state.fullArticles=422;
 assert.doesNotThrow(()=>service.validateServiceSnapshot(plan,state));
 for(const mutate of [s=>s.safety.productionMailConfigured=false,s=>s.launchMode='open',s=>s.fullArticles=420,s=>s.stagingDigest='',s=>s.schemaDigest='',s=>s.apps[0].healthy=false]){const v=structuredClone(state);mutate(v);assert.throws(()=>service.validateServiceSnapshot(plan,v));}
 const recovery=structuredClone(state);recovery.recoverySnapshot=true;recovery.apps[0].healthy=false;
 assert.doesNotThrow(()=>service.validateServiceSnapshot(plan,recovery,{recovery:true}));
 assert.throws(()=>service.validateServiceSnapshot(plan,recovery));
});
test('valid production image approval still cannot deploy without separate owner operation proof',async()=>{
 const plan=service.planServiceRelease(productionConfig(),sha,'main'),manifest=productionManifest(plan);
 const approval={schemaVersion:1,repository:plan.repository,environment:'production',branch:'main',commit:sha,workflow:'PSF CI',event:'push',conclusion:'success',runnerId:21,executedJobs:6,runId:1234,manifestDigest:service.manifestDigest(manifest)};
 assert.doesNotThrow(()=>service.validateServiceManifest(plan,manifest,approval));
 assert.throws(()=>service.validateServiceManifest(plan,manifest,{...approval,branch:'staging'}),'A staging push is not production source CI');
 const calls=[];await assert.rejects(service.deployServicePlan(plan,manifest,approval,async action=>{calls.push(action);return productionSnapshot(plan);}),/operation_authorization_context/);
 assert.deepEqual(calls,['snapshot'],'No image import or native activity without independent owner proof');
});
