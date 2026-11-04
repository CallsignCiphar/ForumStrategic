import './evidence-generation-cases.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {verifyCurrentGeneration,verifyHistoricalGeneration} from '../tools/evidence-generations.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const docs=resolve(root,'docs/platform-v1');
const json=name=>JSON.parse(readFileSync(resolve(docs,name),'utf8'));
const packages=json('IMPLEMENTATION-PROGRESS.json').packages;
const packageIds=new Set(packages.map(p=>p.id));
function evidenceExists(base,path){
 const absolute=resolve(base,path),inside=relative(root,absolute);
 assert(!inside.startsWith('..')&&!isAbsolute(inside),`Evidence escapes project: ${path}`);
 assert(existsSync(absolute),`Missing evidence: ${path}`);
}
test('all five supplied requirements sources retain their original content hashes',()=>{
 const documents=json('sources.json').documents;assert.equal(documents.length,5);
 for(const source of documents){
  const data=readFileSync(resolve(docs,source.file));
  assert.equal(data.length,source.bytes,source.file);
  assert.equal(createHash('sha256').update(data).digest('hex'),source.sha256,source.file);
 }
});
test('all 93 original requirement IDs have current, resolvable evidence',()=>{
 const rows=json('requirements-coverage.json').requirements;
 assert.deepEqual(rows.map(r=>r.id).sort((a,b)=>a-b),Array.from({length:93},(_,i)=>i+1));
 const expectedPackages=Object.entries({M:11,I:6,E:13,R:6,P:8,Q:8}).flatMap(([prefix,count])=>Array.from({length:count},(_,i)=>prefix+String(i+1).padStart(2,'0')));
 assert.deepEqual([...packageIds].sort(),expectedPackages.sort());assert.equal(packages.length,expectedPackages.length);
 for(const row of rows){assert(row.requirement&&row.frd);assert(row.evidence.length,`Requirement ${row.id}`);for(const p of row.packages)assert(packageIds.has(p),p);for(const p of row.evidence)evidenceExists(root,p);}
});
test('frame names, stable IDs and all 105 prototype boards stay accounted for',()=>{
 const coverage=json('screen-coverage.json'),source=json('figma-frame-inventory.json');
 assert.equal(coverage.frames.length,131);assert.equal(new Set(coverage.frames.map(f=>f.id)).size,131);
 assert.deepEqual(coverage.frames.map(f=>f.name).sort(),source.namedFrames.filter(n=>n!=='PSF Logo BG').sort());
 assert.equal(coverage.prototype.length,105);assert.equal(new Set(coverage.prototype.map(f=>f.id)).size,105);
 for(const frame of [...coverage.frames,...coverage.prototype]){
  assert(frame.evidence.length,frame.name||frame.board);for(const p of frame.evidence)evidenceExists(docs,p);
  for(const p of frame.packages)assert(packageIds.has(p),p);
  if(/^(accepted|passed|verified)\b/i.test(frame.visualAcceptance)){
   assert(frame.visualEvidence?.length,'Individual visual acceptance requires specific visual evidence');
   for(const p of frame.visualEvidence)evidenceExists(docs,p);
  }
 }
});
test('reconciled functional modules cannot silently remove their release gates',()=>{
 for(const id of ['Q01','Q02','Q03','Q04','Q05','Q06','Q07','Q08'])assert(packageIds.has(id),id);
 const current=json('performance-checkpoint.json');
 if(current.passed){
  assert(current.samplesPerPage>=3,'Performance acceptance needs repeated samples');
  for(const audit of current.audits){assert(audit.lcpMs<=current.limits.lcpMsMax);assert(audit.accessibility>=current.limits.accessibilityMin);}
 }
});

test('critical journey claims retain historical integrity and mandatory current source/evidence binding',async()=>{
 const manifest=json('journey-evidence.json');assert.equal(manifest.schemaVersion,1);assert.equal(manifest.projectId,'psf');
 assert.deepEqual(manifest.journeys.map(j=>j.id).sort(),['administration.advertising-campaign', 'administration.analytics', 'administration.overview-export', 'identity.application-writing-sample', 'identity.card-verification', 'identity.invitation', 'identity.password-reset', 'identity.signup', 'operations.expired-email-review', 'operations.public-launch', 'publication.browse-and-sign-in', 'publication.coverage', 'publication.failure-recovery', 'publication.navigation', 'publication.policy-reading', 'publication.public-enquiry', 'research.prepare-submission']);
 const historical=await verifyHistoricalGeneration(root);assert.equal(historical.files,534);
 const active=JSON.parse(readFileSync(resolve(root,'docs/platform-november-2026/JOURNEY-CONTRACTS.json'),'utf8'));
 await verifyCurrentGeneration(root,active,historical.currentFiles);
 execFileSync('git',['merge-base','--is-ancestor',active.baseRevision,'HEAD'],{cwd:root,stdio:'pipe'});
 const digest=manifest.reviewedDigest;delete manifest.reviewedDigest;
 const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
 assert.equal(createHash('sha256').update(JSON.stringify(canonical(manifest))).digest('hex'),digest);
 execFileSync('git',['merge-base','--is-ancestor',manifest.baseRevision,'HEAD'],{cwd:root,stdio:'pipe'});
 assert(manifest.journeys.every(j=>j.production.status!=='healthy'),'Scoped local verification cannot approve all production journeys');
 assert.equal(manifest.signals.find(s=>s.id==='operations.reviewed-expired-mail').readinessUse,'informational');
 assert(manifest.signals.every(s=>s.owner&&s.unit&&s.probe&&s.runbook&&s.freshnessBudgetSeconds>0&&s.privacy==='metadata_only'));
 assert(manifest.journeys.filter(j=>['publication.navigation','operations.expired-email-review'].includes(j.id)).every(j=>j.localVerification.observedAt&&j.localVerification.freshUntil&&j.production.reasonCode==='new_source_not_deployed'));
});
