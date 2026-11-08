/** Offline fixed-resource planning. Control credentials never belong to build artifacts. */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const canonical=value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?'{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}':JSON.stringify(value);
export const manifestDigest=value=>createHash('sha256').update(canonical(value)).digest('hex');

export const SERVICE_RESOURCES=JSON.parse(readFileSync(new URL('./service-resources.json',import.meta.url),'utf8'));
export const requireServiceValue=(condition,code)=>{if(!condition)throw Error(code);};
export const exactCommit=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
export const exactImage=value=>typeof value==='string'&&/^sha256:[a-f0-9]{64}$/.test(value);

function exactOrigin(value){
 let u;
 try{u=new URL(value);}catch{throw Error('service_https_origin_required');}
 requireServiceValue(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.pathname==='/','service_https_origin_required');
 return u.origin;
}

export function planServiceRelease(config,sha,branch){
 const fixed=SERVICE_RESOURCES.staging;
 requireServiceValue(config.transport==='coolify-service','service_transport_required');
 requireServiceValue(exactCommit(sha),'exact_commit_required');
 requireServiceValue(config.environment==='staging'&&branch==='staging','service_staging_only');
 for(const key of ['host','serverId','environmentId','serviceUuid','database','databaseResourceUuid'])
  requireServiceValue(config[key]===fixed[key],'service_resource_mismatch_'+key);
 requireServiceValue(config.archiveRows===421,'archive_baseline_required');
 requireServiceValue(JSON.stringify(config.volumes)===JSON.stringify(fixed.volumes),'service_volume_mismatch');
 requireServiceValue(config.apps&&Object.keys(config.apps).sort().join(',')===[...SERVICE_RESOURCES.order].sort().join(','),'service_apps_required');
 const apps=SERVICE_RESOURCES.order.map(kind=>{
  const app=config.apps[kind];
  requireServiceValue(app?.uuid===fixed.apps[kind].uuid,'service_application_mismatch_'+kind);
  const url=exactOrigin(app.url);
  const allowed=kind==='website'?['https://staging.forumstrategic.com']:
   ['156','158'].map(last=>'https://psf-'+kind+'-test.103.73.102.'+last+'.sslip.io');
  requireServiceValue(allowed.includes(url),'service_domain_mismatch_'+kind);
  return{kind,uuid:app.uuid,url,port:fixed.apps[kind].port};
 });
 return{transport:'coolify-service',environment:'staging',host:fixed.host,serverId:fixed.serverId,environmentId:fixed.environmentId,serviceUuid:fixed.serviceUuid,database:fixed.database,databaseResourceUuid:fixed.databaseResourceUuid,volumes:[...fixed.volumes],archiveRows:421,sha,branch,repository:SERVICE_RESOURCES.repository,apps};
}

/** The host separately requires a root-owned approval file outside the candidate bundle. */
export function validateServiceManifest(plan,manifest,approval){
 requireServiceValue(manifest?.schemaVersion===1&&manifest.repository===plan.repository&&manifest.environment==='staging'&&manifest.serviceUuid===plan.serviceUuid&&manifest.commit===plan.sha,'service_manifest_source_mismatch');
 requireServiceValue(['images.tar','images.tar.gz'].includes(manifest.bundle?.file)&&/^[a-f0-9]{64}$/.test(manifest.bundle?.sha256||''),'service_bundle_identity_required');
 requireServiceValue(manifest.images&&Object.keys(manifest.images).sort().join(',')===[...SERVICE_RESOURCES.order].sort().join(','),'service_image_inventory_required');
 for(const kind of SERVICE_RESOURCES.order){
  const image=manifest.images[kind];
  requireServiceValue(exactImage(image?.id)&&image.reference==='psf-staging-release/'+kind+':'+plan.sha,'service_image_identity_required_'+kind);
 }
 requireServiceValue(approval?.schemaVersion===1&&approval.repository===plan.repository&&approval.environment==='staging'&&approval.commit===plan.sha&&approval.workflow==='PSF CI'&&approval.event==='push'&&approval.conclusion==='success'&&approval.runnerId===21&&approval.executedJobs===6&&Number.isSafeInteger(approval.runId)&&approval.runId>0,'separate_current_ci_approval_required');
 requireServiceValue(approval.manifestDigest===manifestDigest(manifest),'approved_artifact_manifest_required');
 return manifest;
}

const SAFETY=['hostOnlyCookies','productionHostOnlyCookies','productionComingSoon','productionIndexingOff','indexingOff','previewOff','mailCatcherOnly','separateSecrets','separateNetworks','restrictedDatabase','appendOnlyAudit','privateGate','resourceBudget','autoDeploymentOff'];
export function validateServiceSnapshot(plan,state){
 for(const key of ['serviceUuid','environmentId','serverId','databaseResourceUuid','database'])
  requireServiceValue(state?.[key]===plan[key],'service_snapshot_mismatch_'+key);
 requireServiceValue(JSON.stringify(state.volumes)===JSON.stringify(plan.volumes),'service_snapshot_volume_mismatch');
 requireServiceValue(state.archiveRows===421&&state.fullArticles===421,'service_archive_readiness');
 for(const key of SAFETY)requireServiceValue(state.safety?.[key]===true,'service_safety_'+key);
 for(const key of ['configurationDigest','productionDigest','dataDigest'])requireServiceValue(/^[a-f0-9]{64}$/.test(state[key]||''),'service_digest_required_'+key);
 requireServiceValue(state.infrastructure&&Object.keys(state.infrastructure).sort().join(',')==='mailpit,postgres,scanner'&&Object.values(state.infrastructure).every(id=>typeof id==='string'&&id.length>5),'service_infrastructure_required');
 requireServiceValue(Array.isArray(state.apps)&&state.apps.length===4,'service_snapshot_apps_required');
 for(const app of plan.apps){
  const current=state.apps.filter(a=>a.kind===app.kind);
  requireServiceValue(current.length===1&&current[0].uuid===app.uuid&&current[0].url===app.url&&current[0].healthy===true&&exactImage(current[0].imageId)&&exactCommit(current[0].sourceCommit),'service_snapshot_app_mismatch_'+app.kind);
 }
 return state;
}

/** Root-operator transport exposes bounded actions, never an arbitrary shell or Docker API. */
export async function deployServicePlan(plan,manifest,approval,request,options={}){
 validateServiceManifest(plan,manifest,approval);
 let state=validateServiceSnapshot(plan,await request('snapshot'));
 const initial=structuredClone(state),expectedImages=Object.fromEntries(state.apps.map(a=>[a.kind,a.imageId]));
 requireServiceValue((await request('checkpoint',{configurationDigest:state.configurationDigest}))?.checkpointSaved===true,'service_recovery_checkpoint_required');
 const imported=await request('import',{commit:plan.sha});
 requireServiceValue(imported?.imagesVerified===true,'service_image_import_unverified');
 const finished=[],sleep=options.sleep||((ms)=>new Promise(resolve=>setTimeout(resolve,ms)));
 for(const app of plan.apps){
  const started=await request('deploy',{kind:app.kind,commit:plan.sha,imageId:manifest.images[app.kind].id,expectedConfigurationDigest:state.configurationDigest});
  requireServiceValue(Number.isSafeInteger(started?.activityId)&&started.activityId>0,'service_native_activity_required');
  let complete=false;
  for(let n=0;n<(options.pollLimit??120);n++){
   const activity=await request('operation',{activityId:started.activityId});
   requireServiceValue(['queued','in_progress','finished'].includes(activity?.status),'service_native_operation_failed_'+app.kind);
   if(activity.status==='finished'){complete=true;break;}
   await sleep(1000);
  }
  requireServiceValue(complete,'service_native_operation_timeout_'+app.kind);
  const next=validateServiceSnapshot(plan,await request('snapshot'));
  requireServiceValue(next.productionDigest===initial.productionDigest&&next.dataDigest===initial.dataDigest,'service_original_data_changed');
  requireServiceValue(JSON.stringify(next.infrastructure)===JSON.stringify(initial.infrastructure),'service_infrastructure_recreated');
  expectedImages[app.kind]=manifest.images[app.kind].id;
  for(const current of next.apps){
   requireServiceValue(current.imageId===expectedImages[current.kind],'service_unexpected_image_'+current.kind);
   if(current.kind===app.kind||finished.some(f=>f.kind===current.kind)){
    requireServiceValue(current.sourceCommit===plan.sha,'service_deployed_source_mismatch');
    requireServiceValue(current.scopedEnvironment===true,'service_environment_leak_'+current.kind);
   }
  }
  if(options.checkApp)await options.checkApp(app,plan);
  finished.push({kind:app.kind,activityId:started.activityId,imageId:expectedImages[app.kind],commit:plan.sha});
  state=next;options.progress?.(app.kind);
 }
 requireServiceValue((await request('finish',{commit:plan.sha}))?.releaseRecorded===true,'service_final_record_required');
 return{environment:'staging',commit:plan.sha,serviceUuid:plan.serviceUuid,previous:initial.apps.map(a=>({kind:a.kind,imageId:a.imageId,commit:a.sourceCommit})),infrastructure:initial.infrastructure,finished};
}
