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
