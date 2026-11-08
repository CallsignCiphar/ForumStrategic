/** Guarded Coolify release: exact commit, all-resource preflight, ordered rollout. */
import {pathToFileURL} from 'node:url';
import {planServiceRelease,validateServiceSnapshot,deployServicePlan} from './service-release.mjs';
const PRODUCTION_API={uuid:'ctj9wg3yas0wrrlvdzswzk6y',environmentId:5};
const CUSTOM_STAGE={environmentId:8,database:'9gytisnljyqg1vrlc4yquwgf',api:'rnv5ewtujkr7qihjgdkfz0kw',portal:'cf3bhjr5tkcrbshs9ftsxpe2',cms:'upbuhgs707wjovfi9eojh8vh',website:'7qf1rk5i9vz96ir8bfczpf0n'};
const REPOSITORY='yaseenayub97/ForumStrategic',ORDER=['api','portal','cms','website'];
const requireValue=(value,code)=>{if(!value)throw new Error(code);};
const origin=value=>{const u=new URL(value);requireValue(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/','https_origin_required');return u.origin;};
export function planRelease(config,sha,branch){
 if(config.transport==='coolify-service')return planServiceRelease(config,sha,branch);
 requireValue(/^[a-f0-9]{40}$/.test(sha||''),'exact_commit_required');
 requireValue(['staging','production'].includes(config.environment),'environment_required');
 requireValue(branch===(config.environment==='production'?'main':'staging'),'branch_environment_mismatch');
 const base=new URL(config.coolifyApi);requireValue(base.protocol==='https:'&&!base.username&&!base.password&&!base.search&&!base.hash&&base.pathname.replace(/\/$/,'')==='/api/v1','coolify_https_api_required');
 requireValue(Number.isSafeInteger(config.environmentId)&&config.environmentId>0,'coolify_environment_id_required');
 requireValue(config.database===(config.environment==='production'?'psf':'psf_staging'),'database_environment_mismatch');
 requireValue(/^[a-zA-Z0-9]{8,64}$/.test(config.databaseResourceUuid||''),'database_resource_uuid_required');
 requireValue(config.archiveRows===421,'archive_baseline_required');
 const volumes=config.environment==='production'?['psf-articles','psf-media']:['psf-staging-articles','psf-staging-media'];
 requireValue(JSON.stringify(config.volumes)===JSON.stringify(volumes),'volume_environment_mismatch');
 const apps=ORDER.map(kind=>{
  const app=config.apps?.[kind];requireValue(app&&/^[a-zA-Z0-9]{8,64}$/.test(app.uuid),'application_uuid_required');
  const url=origin(app.url),host=new URL(url).hostname;
  if(config.environment==='production')requireValue(host===({api:'api',portal:'portal',cms:'cms',website:'www'}[kind])+'.forumstrategic.com','production_domain_mismatch');
  // The owner-approved custom website is restricted to the already isolated environment.
  else if(kind==='website'&&host==='staging.forumstrategic.com'){
   requireValue(config.environmentId===CUSTOM_STAGE.environmentId&&config.databaseResourceUuid===CUSTOM_STAGE.database&&ORDER.every(k=>config.apps?.[k]?.uuid===CUSTOM_STAGE[k]),'custom_staging_resource_mismatch');
  }else requireValue(host!=='forumstrategic.com'&&!host.endsWith('.forumstrategic.com')&&!host.endsWith('.localhost')&&host!=='localhost','isolated_staging_domain_required');
  return{kind,uuid:app.uuid,url};
 });
 requireValue(new Set([config.databaseResourceUuid,...apps.map(a=>a.uuid)]).size===5&&new Set(apps.map(a=>a.url)).size===4,'duplicate_resource');
 return{environment:config.environment,environmentId:config.environmentId,database:config.database,databaseResourceUuid:config.databaseResourceUuid,volumes,archiveRows:421,sha,branch,repository:REPOSITORY,coolifyApi:base.href.replace(/\/$/,''),apps};
}
function envValue(rows,key){const found=rows.filter(r=>r.key===key&&!r.is_preview);requireValue(found.length>0,'missing_env_'+key);requireValue(found.every(r=>typeof r.value==='string'&&r.value===found[0].value),'ambiguous_env_'+key);return found[0].value;}
const repo=value=>(value||'').replace(/^git@github\.com:/,'').replace(/^https:\/\/github\.com\//,'').replace(/\.git$/,'');
async function productionCookieProbe(){
 const response=await fetch('https://api.forumstrategic.com/v1/health',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)return false;
 const body=await response.json();return body.ok===true&&body.authentication?.hostOnlyCookie===true;
}
export async function preflight(plan,request,options={}){
 if(plan.environment==='staging'&&plan.apps.some(app=>app.url==='https://staging.forumstrategic.com')){
  const state=await request('GET','/applications/'+PRODUCTION_API.uuid);
  requireValue(state.uuid===PRODUCTION_API.uuid&&Number(state.environment_id)===PRODUCTION_API.environmentId&&repo(state.git_repository)===REPOSITORY&&state.git_branch==='main','production_cookie_resource_mismatch');
  const rows=await request('GET','/applications/'+PRODUCTION_API.uuid+'/envs');
  requireValue(Array.isArray(rows)&&envValue(rows,'COOKIE_DOMAIN')===''&&rows.some(row=>row.key==='COOKIE_DOMAIN'&&!row.is_preview&&row.is_runtime),'production_host_only_cookies_required');
  requireValue(await (options.productionCookieProbe||productionCookieProbe)(),'production_runtime_cookie_isolation_unverified');
 }

 const database=await request('GET','/databases/'+plan.databaseResourceUuid);
 requireValue(database.uuid===plan.databaseResourceUuid&&Number(database.environment_id)===plan.environmentId,'database_resource_environment_mismatch');
 requireValue(['postgres',plan.database].includes(database.postgres_db),'database_resource_name_mismatch');
 requireValue(database.is_public===false,'private_database_required');
 requireValue(typeof database.status==='string'&&/^running(?:[:(]|$)/.test(database.status),'database_not_running');
 const records=[];
 for(const app of plan.apps){
  const state=await request('GET','/applications/'+app.uuid);
  requireValue(state.uuid===app.uuid&&Number(state.environment_id)===plan.environmentId,'resource_environment_mismatch');
  requireValue(repo(state.git_repository)===plan.repository&&state.git_branch===plan.branch,'resource_git_mismatch');
  requireValue(state.build_pack==='dockerfile','dockerfile_required');
  requireValue((state.is_auto_deploy_enabled??state.settings?.is_auto_deploy_enabled)===false,'disable_uncontrolled_auto_deploy');
  const domains=(state.fqdn||state.domains||'').split(',').map(s=>s.trim().replace(/\/$/,''));requireValue(domains.includes(app.url),'resource_domain_mismatch');
  const rows=await request('GET','/applications/'+app.uuid+'/envs');requireValue(Array.isArray(rows),'env_contract_changed');
  if(app.kind!=='api'){
   const api=plan.apps.find(a=>a.kind==='api');requireValue([api.url,'http://'+api.uuid+':4000'].includes(envValue(rows,'API_URL').replace(/\/$/,'')),'cross_environment_api');
   if(app.kind!=='website')requireValue(envValue(rows,'NEXT_PUBLIC_SITE_URL').replace(/\/$/,'')===plan.apps.find(a=>a.kind==='website').url,'cross_environment_site');
  }
  if(app.kind==='website'){
   requireValue(envValue(rows,'NEXT_PUBLIC_API_URL').replace(/\/$/,'')===plan.apps.find(a=>a.kind==='api').url,'cross_environment_public_api');
   for(const key of ['ALLOW_INDEXING','NEXT_PUBLIC_SHOW_PREVIEW']){requireValue(envValue(rows,key)==='false','unsafe_'+key);requireValue(rows.some(r=>r.key===key&&!r.is_preview&&r.is_buildtime)&&rows.some(r=>r.key===key&&!r.is_preview&&r.is_runtime),'build_and_runtime_flag_required_'+key);}
   requireValue(envValue(rows,'SITE_URL').replace(/\/$/,'')===app.url,'site_url_mismatch');
  }
  if(app.kind==='api'){
   for(const key of ['DATABASE_URL','DATABASE_OWNER_URL']){const value=new URL(envValue(rows,key));requireValue(['postgres:','postgresql:'].includes(value.protocol)&&value.pathname==='/'+plan.database,'database_mismatch');requireValue(value.hostname===plan.databaseResourceUuid&&(!value.port||value.port==='5432'),'cross_environment_database');const expected=key==='DATABASE_URL'?'psf_app':'psf_owner';requireValue(value.username===expected,'database_role_mismatch');}
   requireValue(envValue(rows,'RUN_MIGRATIONS')==='true','migrations_required');
   requireValue(envValue(rows,'ARTICLES_DIR')==='/app/articles'&&envValue(rows,'MEDIA_DIR')==='/app/media','data_path_mismatch');
   requireValue(envValue(rows,'OPS_HEALTH_TOKEN').length>=32,'monitor_required');
   requireValue(!!envValue(rows,'CLAMD_HOST'),'scanner_required');
   requireValue(envValue(rows,'COOKIE_DOMAIN')==='',plan.environment+'_host_only_cookies_required');
   requireValue(rows.some(row=>row.key==='COOKIE_DOMAIN'&&!row.is_preview&&row.is_runtime),'runtime_cookie_scope_required');
   if(plan.environment==='staging'){
    requireValue(!rows.some(r=>r.key==='RESEND_API_KEY'&&r.value),'staging_live_mail_forbidden');
    requireValue(/^smtp:\/\/(mailpit|psf-staging-mailpit):1025\/?$/.test(envValue(rows,'SMTP_URL')),'staging_mail_catcher_required');
   }
   const storage=await request('GET','/applications/'+app.uuid+'/storages');const mounts=storage?.persistent_storages;requireValue(Array.isArray(mounts)&&Array.isArray(storage.file_storages),'storage_contract_changed');
   for(const [i,mount] of ['/app/articles','/app/media'].entries())requireValue(mounts.some(m=>m.mount_path===mount&&m.name===plan.volumes[i]),'persistent_volume_mismatch');
  }
  records.push({kind:app.kind,uuid:app.uuid,previousCommit:state.git_commit_sha||null});
 }
 return records;
}
export async function deployPlan(plan,request,options={}){
 const previous=await preflight(plan,request,options),finished=[];options.preflight?.(previous);
 const sleep=options.sleep||((ms)=>new Promise(r=>setTimeout(r,ms)));
 for(const app of plan.apps){
  await request('PATCH','/applications/'+app.uuid,{git_commit_sha:plan.sha,is_auto_deploy_enabled:false});
  const pinned=await request('GET','/applications/'+app.uuid);requireValue(pinned.git_commit_sha===plan.sha,'commit_pin_failed');
  const result=await request('POST','/deploy?uuid='+encodeURIComponent(app.uuid));
  const jobs=result.deployments;requireValue(Array.isArray(jobs)&&jobs.length===1&&jobs[0].resource_uuid===app.uuid,'unexpected_deployment');
  const id=jobs[0].deployment_uuid;requireValue(/^[a-zA-Z0-9]{8,64}$/.test(id||''),'deployment_id_required');
  let complete=false;
  for(let n=0;n<(options.pollLimit||240);n++){
   const job=await request('GET','/deployments/'+id);
   requireValue(!['failed','cancelled','canceled'].includes(job.status),'deployment_failed_'+app.kind);
   if(job.status==='finished'){
    requireValue(job.commit===plan.sha,'deployed_commit_mismatch');complete=true;break;
   }
   requireValue(['queued','in_progress'].includes(job.status),'unknown_deployment_status');await sleep(5000);
  }
  requireValue(complete,'deployment_timeout_'+app.kind);
  if(options.checkApp)await options.checkApp(app,plan);
  finished.push({kind:app.kind,deployment:id,commit:plan.sha});
  options.progress?.(app.kind);
 }
 return{environment:plan.environment,commit:plan.sha,previous,finished};
}
export function client(base,token){
 requireValue(token?.length>=20,'coolify_token_required');
 return async(method,path,data)=>{
  const r=await fetch(base+path,{method,redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/json',...data?{'Content-Type':'application/json'}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(30000)});
  requireValue(r.ok,'coolify_request_'+r.status);return r.json();
 };
}
async function checkApp(app,plan){
 const get=async path=>fetch(app.url+path,{redirect:'manual',signal:AbortSignal.timeout(15000)});
 const r=await get(app.kind==='api'?'/v1/health':app.kind==='website'?'/':'/login');requireValue(r.status===200,'public_health_'+app.kind);
 if(app.kind==='api'){
  const data=await r.json();requireValue(data.ok&&data.full>=plan.archiveRows,'archive_readiness');
  requireValue((await get('/v1/admin/users')).status===401,'anonymous_admin_boundary');
 }else if(app.kind==='website'){
  const html=await r.text();requireValue(/noindex/i.test(r.headers.get('x-robots-tag')||'')||/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html),'indexing_must_stay_off');
  const robots=await get('/robots.txt');requireValue(robots.ok&&/^Disallow:\s*\/\s*$/m.test(await robots.text()),'robots_must_stay_closed');
 }
}
async function main(){
 const config=JSON.parse(process.env.PSF_RELEASE_CONFIG||'{}'),plan=planRelease(config,process.env.RELEASE_SHA,process.env.RELEASE_BRANCH);
 const rollbackAt=process.argv.indexOf('--rollback'),recovery=rollbackAt===-1?undefined:process.argv[rollbackAt+1];
 requireValue([process.argv.includes('--execute'),process.argv.includes('--preflight'),rollbackAt!==-1].filter(Boolean).length<=1,'conflicting_release_modes');
 if(rollbackAt!==-1)requireValue(typeof recovery==='string'&&/^attempt-[a-z0-9_]{8,32}$/.test(recovery),'bounded_recovery_attempt_required');
 if(!process.argv.includes('--execute')&&!process.argv.includes('--preflight')&&!recovery){console.log(JSON.stringify({validated:true,environment:plan.environment,commit:plan.sha,order:ORDER,productionChanged:false}));return;}
 if(plan.transport==='coolify-service'){
  const {openServiceClient}=await import('./service-client.mjs');
  const inspect=process.argv.includes('--preflight');
  if(!inspect)requireValue(process.env.PSF_DEPLOY_ENABLED==='true','deployment_not_enabled');
  const host=await openServiceClient(plan,{inspect,recovery});
  try{
   if(inspect){validateServiceSnapshot(plan,await host.request('snapshot'));console.log('Native service read-only preflight passed.');return;}
   if(recovery){
    const {rollbackServicePlan}=await import('./service-rollback.mjs');
    console.log(JSON.stringify(await rollbackServicePlan(plan,recovery,host.request,{pollLimit:600,progress:kind=>console.log(kind+' native '+plan.environment+' recovery passed.')})));
   }else console.log(JSON.stringify(await deployServicePlan(plan,host.manifest,host.approval,host.request,{authorization:host.authorization,evidence:host.evidence,pollLimit:600,progress:kind=>console.log(kind+' native '+plan.environment+' activity passed.')})));
  }finally{host.close();}
  return;
 }
 requireValue(false,'retired_application_transport_execution_forbidden');
 const request=client(plan.coolifyApi,process.env.COOLIFY_TOKEN);
 if(process.argv.includes('--preflight')){await preflight(plan,request);console.log('Read-only preflight passed. No deployment queued.');return;}
 requireValue(process.env.PSF_DEPLOY_ENABLED==='true','deployment_not_enabled');
 const result=await deployPlan(plan,request,{checkApp,preflight:previous=>console.log(JSON.stringify({previous,commit:plan.sha,environment:plan.environment})),progress:kind=>console.log(kind+' passed deployment and HTTP checks.')});console.log(JSON.stringify(result));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error('Release stopped: '+(/^[a-zA-Z0-9_]+$/.test(e.message)?e.message:'inspect_private_configuration'));process.exitCode=1;});
