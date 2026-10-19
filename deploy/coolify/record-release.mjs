import {appendFileSync} from 'node:fs';
import {planRelease} from './release.mjs';
async function main(){
 const plan=planRelease(JSON.parse(process.env.PSF_RELEASE_CONFIG||'{}'),process.env.RELEASE_SHA,process.env.RELEASE_BRANCH);
 const post=async(path,body)=>{const r=await fetch('https://api.github.com/repos/yaseenayub97/ForumStrategic'+path,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('github_deployment_write_failed');return r.json();};
 if(process.argv[2]==='start'){
  const deployment=await post('/deployments',{ref:plan.sha,task:'psf-release',auto_merge:false,required_contexts:[],environment:plan.environment,production_environment:plan.environment==='production',description:'PSF ordered Coolify release after required CI'});
  if(!Number.isSafeInteger(deployment.id))throw Error('deployment_id_missing');
  if(!process.env.GITHUB_OUTPUT)throw Error('github_output_missing');appendFileSync(process.env.GITHUB_OUTPUT,'deployment_id='+deployment.id+'\n');
  await post('/deployments/'+deployment.id+'/statuses',{state:'in_progress',environment:plan.environment,auto_inactive:false});
 }else{
  if(!/^\d+$/.test(process.env.DEPLOYMENT_ID||''))throw Error('deployment_id_missing');
  await post('/deployments/'+process.env.DEPLOYMENT_ID+'/statuses',{state:process.env.RELEASE_OUTCOME==='success'?'success':'failure',environment:plan.environment,auto_inactive:false,description:process.env.RELEASE_OUTCOME==='success'?'Exact-commit deployments, HTTP checks and required staging performance gate passed.':'Release did not complete; inspect workflow and Coolify.'});
 }
}
main().catch(()=>{console.error('Unable to record release outcome. Inspect the protected workflow.');process.exitCode=1;});
