import test from 'node:test';
import assert from 'node:assert/strict';
import {manifestDigest} from '../deploy/coolify/service-release.mjs';
import {context} from './helpers/release-control-fixtures.mjs';
const evidence=await import('../deploy/coolify/release-evidence.mjs').catch(()=>({}));
const now=Date.parse('2026-11-08T12:00:00Z'),digest=n=>String(n).repeat(64),sha='a'.repeat(40);
function validate(c){assert.equal(typeof evidence.validateOperationAuthorization,'function','Operation authorization is implemented');return evidence.validateOperationAuthorization(c.plan,c.manifest,c.state,c.permit,c.records,c.options);}
test('production deployment requires separate exact-context evidence and fresh restored backup',()=>{
 const c=context();assert.doesNotThrow(()=>validate(c));assert.throws(()=>validate({...c,permit:undefined}));
 for(const mutate of [p=>p.environment='staging',p=>p.serviceUuid='wrong',p=>p.operation='rollback',p=>p.commit='b'.repeat(40),p=>p.manifestDigest=digest(9),p=>p.authorizer='staging-rehearsal',p=>p.issuedAt=new Date(now+1000).toISOString(),p=>p.expiresAt=new Date(now-1).toISOString(),p=>p.expiresAt=new Date(now+5*3600000).toISOString(),p=>p.schemaBeforeDigest=digest(9),p=>delete p.proofs.staging]){
  const v=context();mutate(v.permit);assert.throws(()=>validate(v));
 }
 const open=context();open.state.launchMode='open';assert.throws(()=>validate(open));
 for(const mutate of [r=>r.checkpoint.restored=false,r=>r.checkpoint.completeAuthentication=false,r=>r.checkpoint.dataDigest=digest(9),r=>r.checkpoint.filesDigest=digest(9),r=>r.checkpoint.observedAt=new Date(now-3600001).toISOString(),r=>r.staging.applicationDigest=digest(9),r=>r.staging.lighthousePassed=false,r=>r.staging.ciRunId=0]){
  const v=context();mutate(v.records);for(const key of Object.keys(v.permit.proofs))v.permit.proofs[key]=manifestDigest(v.records[key]);assert.throws(()=>validate(v));
 }
});
test('rollback preserves new current data and requires exact schema and all prior image identities',()=>{
 const c=context('staging','rollback');assert.doesNotThrow(()=>validate(c));
 c.state.dataDigest=digest(9);c.records.checkpoint.dataDigest=digest(9);c.permit.proofs.checkpoint=manifestDigest(c.records.checkpoint);assert.doesNotThrow(()=>validate(c),'Current post-release records may differ from original release');
 for(const mutate of [r=>r.compatibility.schemaDigest=digest(9),r=>r.compatibility.targetApplicationDigest=digest(9),r=>r.compatibility.targets[0].imageId='sha256:'+digest(9),r=>r.compatibility.passed=false,r=>r.compatibility.observedAt=new Date(now-86400001).toISOString()]){
  const v=context('staging','rollback');mutate(v.records);v.permit.proofs.compatibility=manifestDigest(v.records.compatibility);assert.throws(()=>validate(v));
 }
});
test('different application trees require complete isolated compatibility proof rather than a label',()=>{
 const c=context('production','rollback');Object.assign(c.records.compatibility,{method:'isolated-compatibility',targetApplicationDigest:digest(9),verificationDigest:digest(8),checks:{schemaReadWrite:true,rolesAndSessions:true,privateFiles:true,currentContent:true,migrationNoOp:true,apiContract:true}});c.permit.proofs.compatibility=manifestDigest(c.records.compatibility);assert.doesNotThrow(()=>validate(c));
 for(const key of Object.keys(c.records.compatibility.checks)){const v=structuredClone(c);v.records.compatibility.checks[key]=false;v.permit.proofs.compatibility=manifestDigest(v.records.compatibility);assert.throws(()=>validate(v));}
});

test('authorization timestamps require an explicit zone and rollback proof binds the source application',()=>{
 for(const mutate of [c=>c.permit.issuedAt='2026-11-08T11:00:00',c=>c.records.checkpoint.observedAt='2026-11-08T11:59:50',c=>{c.records.compatibility.sourceApplicationDigest=digest(9);c.records.compatibility.targetApplicationDigest=digest(9);}]){
  const c=context('staging','rollback');mutate(c);for(const key of Object.keys(c.permit.proofs))c.permit.proofs[key]=manifestDigest(c.records[key]);assert.throws(()=>validate(c));
 }
});

test('a production schema transition requires a reviewed data transformation contract before mutation',()=>{
 const c=context();c.permit.schemaAfterDigest=digest(9);assert.throws(()=>validate(c));
});
test('the reviewed 66-to-90 transition cannot exclude accounts, cards or arbitrary tables',async()=>{
 const profile=JSON.parse((await import('node:fs')).readFileSync(new URL('../deploy/coolify/migration-contract.json',import.meta.url),'utf8'));
 function transition(){const c=context();c.manifest.migrationDigest=profile.migrationDigest;c.permit.manifestDigest=manifestDigest(c.manifest);c.permit.schemaAfterDigest=digest(9);Object.assign(c.state,{migrationCount:66,migrationPreservationDigest:digest(4),migrationProjectionDigest:digest(5),migrationProtectedTableCount:75,migrationCatalogDigest:digest(7),migrationIdentitiesDigest:digest(8)});c.records.migration={schemaVersion:1,kind:'production-data-transition',environment:'production',serviceUuid:c.plan.serviceUuid,observedAt:new Date(now-1000).toISOString(),contractId:profile.id,normalizationVersion:profile.normalizationVersion,migrationDigest:profile.migrationDigest,applicationDigest:c.manifest.applicationDigest,fromMigrationCount:66,toMigrationCount:90,beforeSchemaDigest:c.state.schemaDigest,afterSchemaDigest:c.permit.schemaAfterDigest,beforeDataDigest:c.state.dataDigest,preservationDigest:c.state.migrationPreservationDigest,projectionDigest:c.state.migrationProjectionDigest,protectedTableCount:75,beforeCatalogDigest:c.state.migrationCatalogDigest,afterCatalogDigest:digest(8),identitiesDigest:c.state.migrationIdentitiesDigest,transformedTables:profile.transformedTables,verificationDigest:digest(6),checks:Object.fromEntries(profile.checks.map(k=>[k,true])),passed:true};c.permit.proofs.migration=manifestDigest(c.records.migration);return c;}
 assert.doesNotThrow(()=>validate(transition()));
 for(const mutate of [r=>r.transformedTables=['platform_roles','users'],r=>r.migrationDigest=digest(9),r=>r.applicationDigest=digest(9),r=>r.beforeSchemaDigest=digest(9),r=>r.afterSchemaDigest=digest(8),r=>r.beforeDataDigest=digest(9),r=>r.preservationDigest=digest(9),r=>r.projectionDigest=digest(9),r=>r.beforeCatalogDigest=digest(9),r=>r.afterCatalogDigest='',r=>r.identitiesDigest=digest(9),r=>r.protectedTableCount=4,r=>r.fromMigrationCount=65,r=>r.toMigrationCount=91,r=>r.passed=false,r=>r.observedAt=new Date(now-3600001).toISOString(),...profile.checks.map(k=>r=>r.checks[k]=false)]){const c=transition();mutate(c.records.migration);c.permit.proofs.migration=manifestDigest(c.records.migration);assert.throws(()=>validate(c));}
});
test('a known pending migration cannot be hidden by declaring an unchanged schema',async()=>{
 const p=JSON.parse((await import('node:fs')).readFileSync(new URL('../deploy/coolify/migration-contract.json',import.meta.url),'utf8'));
 const c=context();c.manifest.migrationDigest=p.migrationDigest;c.state.migrationCount=66;c.permit.manifestDigest=manifestDigest(c.manifest);assert.throws(()=>validate(c));
});

test('staging forward proof requires the exact restored checkpoint and independently derived catalogue outcome',async()=>{
 const {stagingForward:profile}=JSON.parse((await import('node:fs')).readFileSync(new URL('../deploy/coolify/migration-contract.json',import.meta.url),'utf8'));
 const c=context('staging');
 c.manifest.migrationDigest=profile.migrationDigest;
 c.permit.manifestDigest=manifestDigest(c.manifest);
 c.permit.schemaAfterDigest=digest(9);
 Object.assign(c.state,{migrationCount:90,migrationPreservationDigest:digest(4),migrationProjectionDigest:digest(5),migrationProtectedTableCount:110,migrationCatalogDigest:digest(7),migrationIdentitiesDigest:digest(8),migrationExpectedCatalogDigest:digest(9)});
 assert.throws(()=>validate(c),/operation_proof_context_migration/);
 c.records.migration={schemaVersion:1,kind:'staging-data-transition',environment:'staging',serviceUuid:c.plan.serviceUuid,observedAt:new Date(now-1000).toISOString(),contractId:profile.id,normalizationVersion:profile.normalizationVersion,migrationDigest:profile.migrationDigest,applicationDigest:c.manifest.applicationDigest,fromMigrationCount:90,toMigrationCount:96,beforeSchemaDigest:c.state.schemaDigest,afterSchemaDigest:c.permit.schemaAfterDigest,beforeDataDigest:c.state.dataDigest,preservationDigest:c.state.migrationPreservationDigest,projectionDigest:c.state.migrationProjectionDigest,protectedTableCount:110,beforeCatalogDigest:c.state.migrationCatalogDigest,afterCatalogDigest:c.state.migrationExpectedCatalogDigest,identitiesDigest:c.state.migrationIdentitiesDigest,transformedTables:profile.transformedTables,verificationDigest:digest(6),checkpointDigest:manifestDigest(c.records.checkpoint),checks:Object.fromEntries(profile.checks.map(k=>[k,true])),passed:true};
 c.permit.proofs.migration=manifestDigest(c.records.migration);
 assert.doesNotThrow(()=>validate(c));
 for(const mutate of [r=>r.afterCatalogDigest=digest(3),r=>r.checkpointDigest=digest(3),r=>r.environment='production',r=>r.toMigrationCount=97,r=>r.checks.idempotentRerun=false]){
  const invalid=structuredClone(c);mutate(invalid.records.migration);invalid.permit.proofs.migration=manifestDigest(invalid.records.migration);assert.throws(()=>validate(invalid));
 }
});
