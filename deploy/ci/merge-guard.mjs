#!/usr/bin/env node
// An operator preflight, not server-enforced GitHub branch protection. Never merges.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export const REPOSITORY='yaseenayub97/ForumStrategic';
const RUNNER_ID=21;
const JOB_STEPS={
  verify:['Set up runner','Dependency vulnerabilities','Secret and artifact boundary','Unit and release-control checks','Isolated staging database bootstrap','Build every app','Typecheck every app','Fresh migrations and production API boundaries'],
  'containers (backend)':['Set up runner','Build deployable image without pushing'],
  'containers (portal)':['Set up runner','Build deployable image without pushing'],
  'containers (cms)':['Set up runner','Build deployable image without pushing'],
  'containers (frontend)':['Set up runner','Build deployable image without pushing'],
  'PSF required checks':['Set up runner','Require every gate']
};
function requireState(ok,reason){if(!ok)throw Error(reason);}
export async function verifyMerge(number,request,{expectedHead,now=Date.now()}={}){
  requireState(Number.isSafeInteger(number)&&number>0,'invalid_pull_request');
  const prefix='/repos/'+REPOSITORY;
  const repo=await request(prefix);
  requireState(repo.private===true&&repo.full_name===REPOSITORY,'repository_boundary');
  const pr=await request(prefix+'/pulls/'+number);
  requireState(pr.state==='open'&&!pr.draft,'pull_request_not_ready');
  requireState(['main','staging'].includes(pr.base?.ref)&&pr.head?.repo?.full_name===REPOSITORY,'source_boundary');
  const head=pr.head.sha,base=pr.base.sha;
  requireState(/^[a-f0-9]{40}$/.test(head)&&/^[a-f0-9]{40}$/.test(base),'invalid_source_revision');
  requireState(!expectedHead||head===expectedHead,'head_changed');
  requireState((await request(prefix+'/branches/'+pr.base.ref)).commit.sha===base,'base_changed');
  requireState((await request(prefix+'/compare/'+base+'...'+head)).status==='ahead','source_must_include_current_base');
  const runs=(await request(prefix+'/actions/workflows/ci.yml/runs?head_sha='+head+'&per_page=100')).workflow_runs;
  requireState(Array.isArray(runs),'missing_workflow_runs');
  const accepted=[];
  for(const event of ['push','pull_request']){
    const run=runs.filter(r=>r.event===event&&r.head_sha===head).sort((a,b)=>b.id-a.id)[0];
    requireState(run&&run.head_repository?.full_name===REPOSITORY&&run.path==='.github/workflows/ci.yml','missing_trusted_ci_'+event);
    requireState(run.status==='completed'&&run.conclusion==='success','ci_not_successful_'+event);
    const age=now-Date.parse(run.updated_at);
    requireState(Number.isFinite(age)&&age>=-300000&&age<=86400000,'ci_evidence_stale_'+event);
    const jobs=(await request(prefix+'/actions/runs/'+run.id+'/jobs?filter=latest&per_page=100')).jobs;
    requireState(Array.isArray(jobs)&&jobs.length===6,'wrong_job_count_'+event);
    requireState(new Set(jobs.map(j=>j.name)).size===6&&jobs.every(j=>Object.hasOwn(JOB_STEPS,j.name)),'unexpected_job_'+event);
    for(const job of jobs){
      requireState(job.status==='completed'&&job.conclusion==='success'&&job.started_at&&job.completed_at,'job_not_executed_'+event);
      requireState(job.runner_id===RUNNER_ID&&job.runner_name==='psf-vps-rootless-01','unapproved_runner_'+event);
      for(const name of JOB_STEPS[job.name]){
        requireState(job.steps?.some(s=>s.name===name&&s.status==='completed'&&s.conclusion==='success'),'required_step_missing_'+event);
      }
    }
    accepted.push({event,run:run.id,conclusion:'success',jobs:jobs.length,runner:RUNNER_ID});
  }
  const final=await request(prefix+'/pulls/'+number);
  requireState(final.head.sha===head&&final.base.sha===base&&final.state==='open'&&!final.draft,'pull_request_changed');
  return {schemaVersion:1,mergePermitted:true,repository:REPOSITORY,pullRequest:number,head,base,baseBranch:pr.base.ref,ciRuns:accepted,
    observedAt:new Date(now).toISOString(),nativeBranchProtection:false,
    scope:'Read-only manual preflight. Caller must pass this expected head to the merge API and review the diff. GitHub Free does not enforce this process.'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const number=Number(process.argv[process.argv.indexOf('--pr')+1]);
    const index=process.argv.indexOf('--expected-head');
    const expectedHead=index<0?undefined:process.argv[index+1];
    const request=async path=>JSON.parse(execFileSync(process.env.PSF_GH_BIN||'gh',['api',path],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']}));
    console.log(JSON.stringify(await verifyMerge(number,request,{expectedHead})));
  }catch(error){console.error(JSON.stringify({mergePermitted:false,reasonCode:/^[a-z_]+$/.test(error.message)?error.message:'merge_preflight_failed'}));process.exitCode=1;}
}
