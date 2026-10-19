/** Production may promote only a tree already deployed successfully to staging. */
import {pathToFileURL} from 'node:url';
export async function requireStagedTree(sha,get){
 if(!/^[a-f0-9]{40}$/.test(sha||''))throw Error('exact_commit_required');
 const target=await get('/git/commits/'+sha);
 for(let page=1;page<=5;page++){
  const deployments=await get('/deployments?environment=staging&per_page=100&page='+page);
  for(const deployment of deployments){
   if(deployment.task!=='psf-release'||deployment.environment!=='staging'||! /^[a-f0-9]{40}$/.test(deployment.sha||''))continue;
   const statuses=await get('/deployments/'+deployment.id+'/statuses?per_page=1');
   if(statuses[0]?.state!=='success')continue;
   const staged=await get('/git/commits/'+deployment.sha);
   if(staged.tree?.sha===target.tree?.sha&&target.tree?.sha)return {stagingDeployment:deployment.id,stagingCommit:deployment.sha,tree:target.tree.sha};
  }
  if(deployments.length<100)break;
 }
 throw Error('no_successful_staging_deployment_for_tree');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const token=process.env.GH_TOKEN;
 const get=async path=>{const r=await fetch('https://api.github.com/repos/yaseenayub97/ForumStrategic'+path,{redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('github_read_failed');return r.json();};
 requireStagedTree(process.env.RELEASE_SHA,get).then(result=>console.log(JSON.stringify(result))).catch(()=>{console.error('Production gate failed: deploy this exact source tree successfully to staging first.');process.exitCode=1;});
}
