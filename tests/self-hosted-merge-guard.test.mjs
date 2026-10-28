import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyMerge,REPOSITORY} from '../deploy/ci/merge-guard.mjs';
const head='a'.repeat(40),base='b'.repeat(40),now=Date.parse('2026-10-28T17:00:00Z');
const names=['verify','containers (backend)','containers (portal)','containers (cms)','containers (frontend)','PSF required checks'];
const required=['Set up runner','Dependency vulnerabilities','Secret and artifact boundary','Unit and release-control checks','Isolated staging database bootstrap','Build every app','Typecheck every app','Fresh migrations and production API boundaries','Build deployable image without pushing','Require every gate'];
function fixture(change=()=>{}){
 let reads=0;
 return async path=>{
  let result;
  if(path.endsWith('/pulls/23'))result={state:'open',draft:false,head:{sha:head,repo:{full_name:REPOSITORY}},base:{sha:base,ref:'staging'},read:++reads};
  else if(path.endsWith('/branches/staging'))result={commit:{sha:base}};
  else if(path.includes('/compare/'))result={status:'ahead'};
  else if(path.includes('/workflows/'))result={workflow_runs:['push','pull_request'].map((event,i)=>({id:100+i,event,head_sha:head,head_repository:{full_name:REPOSITORY},path:'.github/workflows/ci.yml',status:'completed',conclusion:'success',updated_at:'2026-10-28T16:59:00Z'}))};
  else if(path.includes('/jobs?'))result={jobs:names.map(name=>({name,status:'completed',conclusion:'success',runner_id:21,runner_name:'psf-vps-rootless-01',started_at:'2026-10-28T16:55:00Z',completed_at:'2026-10-28T16:59:00Z',steps:required.map(name=>({name,status:'completed',conclusion:'success'}))}))};
  else result={private:true,full_name:REPOSITORY};
  change(path,result);
  return result;
 };
}
test('accepts only fully executed current-source push and PR checks on the approved worker',async()=>{
 const result=await verifyMerge(23,fixture(),{expectedHead:head,now});
 assert.equal(result.mergePermitted,true);assert.equal(result.nativeBranchProtection,false);assert.equal(result.ciRuns.length,2);
});
test('rejects hidden, skipped, failed or wrong-worker jobs and missing substantive steps',async()=>{
 for(const mutation of [
  r=>r.jobs.pop(),r=>r.jobs[0].conclusion='failure',r=>r.jobs[0].status='queued',
  r=>r.jobs[0].runner_id=99,r=>r.jobs[0].started_at=null,r=>r.jobs[0].name='unrelated',
  r=>r.jobs[0].steps=r.jobs[0].steps.filter(s=>s.name!=='Fresh migrations and production API boundaries'),
  r=>r.jobs[0].steps.find(s=>s.name==='Dependency vulnerabilities').conclusion='skipped'
 ])await assert.rejects(verifyMerge(23,fixture((p,r)=>{if(p.includes('/jobs?'))mutation(r);}),{now}));
});
test('rejects a fork, public repository, draft, moved head/base or noncurrent base',async()=>{
 for(const change of [
  (p,r)=>{if(r.private)r.private=false;},
  (p,r)=>{if(r.head)r.head.repo.full_name='other/repo';},
  (p,r)=>{if(r.head)r.draft=true;},
  (p,r)=>{if(r.head)r.state='closed';},
  (p,r)=>{if(r.read===2)r.head.sha='c'.repeat(40);},
  (p,r)=>{if(p.includes('/branches/'))r.commit.sha='c'.repeat(40);},
  (p,r)=>{if(p.includes('/compare/'))r.status='diverged';}
 ])await assert.rejects(verifyMerge(23,fixture(change),{now}));
 await assert.rejects(verifyMerge(23,fixture(),{expectedHead:'c'.repeat(40),now}),/head_changed/);
});
test('rejects missing, stale, queued or failed latest source runs',async()=>{
 for(const mutation of [
  r=>r.workflow_runs.pop(),
  r=>r.workflow_runs[0].conclusion='failure',
  r=>r.workflow_runs[0].status='in_progress',
  r=>r.workflow_runs[0].updated_at='2026-10-20T00:00:00Z',
  r=>r.workflow_runs[0].head_sha='c'.repeat(40),
  r=>r.workflow_runs[0].head_repository.full_name='other/repo'
 ])await assert.rejects(verifyMerge(23,fixture((p,r)=>{if(r.workflow_runs)mutation(r);}),{now}));
});
