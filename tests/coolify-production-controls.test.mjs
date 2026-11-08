import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '../deploy/coolify/service-release.mjs';

const BASELINE_MIGRATION_DIGEST=JSON.parse((await import('node:fs')).readFileSync(new URL('../deploy/coolify/migration-contract.json',import.meta.url),'utf8')).baselineMigrationDigest;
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
 ...plan,configurationDigest:'c'.repeat(64),protectedConfigurationDigest:'d'.repeat(64),dataDigest:'e'.repeat(64),stagingDigest:'f'.repeat(64),schemaDigest:'1'.repeat(64),migrationCount:66,launchMode:'coming_soon',fullArticles:421,
 safety:Object.fromEntries(['hostOnlyCookies','productionHostOnlyCookies','productionComingSoon','productionIndexingOff','indexingOff','previewOff','mailCatcherOnly','separateSecrets','separateNetworks','restrictedDatabase','appendOnlyAudit','privateGate','resourceBudget','autoDeploymentOff','productionMailConfigured'].map(k=>[k,true])),
 infrastructure:{postgres:'original-postgres',scanner:'original-scanner'},
 apps:plan.apps.map(a=>({...a,imageId:'sha256:'+'9'.repeat(64),sourceCommit:'b'.repeat(40),healthy:true,scopedEnvironment:true})),
};}
export function productionManifest(plan){return{schemaVersion:1,repository:plan.repository,environment:'production',serviceUuid:plan.serviceUuid,commit:plan.sha,applicationDigest:'2'.repeat(64),migrationDigest:BASELINE_MIGRATION_DIGEST,bundle:{file:'images.tar',sha256:'3'.repeat(64)},images:Object.fromEntries(plan.apps.map((a,i)=>[a.kind,{id:'sha256:'+String(i+4).repeat(64),reference:'psf-production-release/'+a.kind+':'+plan.sha}]))};}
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
test('a proved migration permits only catalog transitions while preserving every other table',async()=>{
 const {context}=await import('./helpers/release-control-fixtures.mjs'),profile=JSON.parse((await import('node:fs')).readFileSync(new URL('../deploy/coolify/migration-contract.json',import.meta.url),'utf8'));
 async function execute(changeProtected=false,changeCatalogue=false){
  const plan=service.planServiceRelease(productionConfig(),sha,'main'),manifest={...productionManifest(plan),migrationDigest:profile.migrationDigest},state={...productionSnapshot(plan),filesDigest:'8'.repeat(64),migrationCount:66,migrationPreservationDigest:'4'.repeat(64),migrationProjectionDigest:'5'.repeat(64),migrationProtectedTableCount:75,migrationCatalogDigest:'6'.repeat(64),migrationIdentitiesDigest:'5'.repeat(64)};
  const c=context();Object.assign(c.permit,{manifestDigest:service.manifestDigest(manifest),schemaBeforeDigest:state.schemaDigest,schemaAfterDigest:'9'.repeat(64)});Object.assign(c.records.checkpoint,{schemaDigest:state.schemaDigest,dataDigest:state.dataDigest,filesDigest:state.filesDigest});c.records.staging.applicationDigest=manifest.applicationDigest;
  c.records.migration={schemaVersion:1,kind:'production-data-transition',environment:'production',serviceUuid:plan.serviceUuid,observedAt:new Date(c.options.now-1000).toISOString(),contractId:profile.id,normalizationVersion:profile.normalizationVersion,migrationDigest:profile.migrationDigest,applicationDigest:manifest.applicationDigest,fromMigrationCount:66,toMigrationCount:90,beforeSchemaDigest:state.schemaDigest,afterSchemaDigest:c.permit.schemaAfterDigest,beforeDataDigest:state.dataDigest,preservationDigest:state.migrationPreservationDigest,projectionDigest:state.migrationProjectionDigest,protectedTableCount:75,beforeCatalogDigest:state.migrationCatalogDigest,afterCatalogDigest:'7'.repeat(64),identitiesDigest:state.migrationIdentitiesDigest,transformedTables:profile.transformedTables,verificationDigest:'6'.repeat(64),checks:Object.fromEntries(profile.checks.map(k=>[k,true])),passed:true};
  for(const k of ['checkpoint','staging','migration'])c.permit.proofs[k]=service.manifestDigest(c.records[k]);
  const approval={schemaVersion:1,repository:plan.repository,environment:'production',branch:'main',commit:sha,workflow:'PSF CI',event:'push',conclusion:'success',runnerId:21,executedJobs:6,runId:1234,manifestDigest:service.manifestDigest(manifest)};let deployments=0;
  const request=async(action,p)=>{if(action==='snapshot')return structuredClone(state);if(action==='checkpoint')return{checkpointSaved:true};if(action==='import')return{imagesVerified:true};if(action==='deploy'){deployments++;const a=state.apps.find(a=>a.kind===p.kind);a.imageId=p.imageId;a.sourceCommit=sha;state.schemaDigest=c.permit.schemaAfterDigest;state.migrationCount=90;state.dataDigest='0'.repeat(64);state.migrationCatalogDigest=(changeCatalogue?'0':'7').repeat(64);if(changeProtected)state.migrationPreservationDigest='0'.repeat(64);return{activityId:deployments};}if(action==='operation')return{status:'finished'};if(action==='finish')return{releaseRecorded:true};throw Error(action);};
  const operation=service.deployServicePlan(plan,manifest,approval,request,{authorization:c.permit,evidence:c.records,now:c.options.now,sleep:async()=>{}});
  if(changeProtected||changeCatalogue){await assert.rejects(operation);assert.equal(deployments,1);}else{const result=await operation;assert.equal(result.finished.length,4);}
 }
 await execute();await execute(true);await execute(false,true);
});
test('pending SQL with an unchanged-schema permit makes no checkpoint, import or deployment request',async()=>{
 const {context}=await import('./helpers/release-control-fixtures.mjs'),profile=JSON.parse((await import('node:fs')).readFileSync(new URL('../deploy/coolify/migration-contract.json',import.meta.url),'utf8'));
 const plan=service.planServiceRelease(productionConfig(),sha,'main'),manifest={...productionManifest(plan),migrationDigest:profile.migrationDigest},state={...productionSnapshot(plan),migrationCount:66,filesDigest:'8'.repeat(64)},c=context(),calls=[];
 Object.assign(c.permit,{manifestDigest:service.manifestDigest(manifest),schemaBeforeDigest:state.schemaDigest,schemaAfterDigest:state.schemaDigest});Object.assign(c.records.checkpoint,{schemaDigest:state.schemaDigest,dataDigest:state.dataDigest,filesDigest:state.filesDigest});c.records.staging.applicationDigest=manifest.applicationDigest;for(const k of ['checkpoint','staging'])c.permit.proofs[k]=service.manifestDigest(c.records[k]);
 const approval={schemaVersion:1,repository:plan.repository,environment:'production',branch:'main',commit:sha,workflow:'PSF CI',event:'push',conclusion:'success',runnerId:21,executedJobs:6,runId:1234,manifestDigest:service.manifestDigest(manifest)};
 await assert.rejects(service.deployServicePlan(plan,manifest,approval,async action=>{calls.push(action);if(action==='snapshot')return state;if(action==='checkpoint')return{checkpointSaved:true};if(action==='import')return{imagesVerified:true};throw Error('mutation_reached');},{authorization:c.permit,evidence:c.records,now:c.options.now}));
 assert.deepEqual(calls,['snapshot']);
});
