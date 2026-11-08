/** Data-preserving image recovery; authority and prior targets come from private host records. */
import {validateServiceManifest,validateServiceSnapshot,requireServiceValue as check,exactImage,exactCommit,SERVICE_RESOURCES} from './service-release.mjs';
import {validateOperationAuthorization} from './release-evidence.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pair=(app,target)=>app.imageId===target.imageId&&app.sourceCommit===target.commit;
export async function rollbackServicePlan(plan,attemptId,request,options={}){
 check(typeof attemptId==='string'&&/^attempt-[a-z0-9_]{8,32}$/.test(attemptId),'bounded_recovery_attempt_required');
 const prepared=await request('recovery-prepare',{attemptId});
 const {manifest,approval,authorization,evidence,targets}=prepared;
 validateServiceManifest(plan,manifest,approval);
 let state=validateServiceSnapshot(plan,prepared.snapshot,{recovery:true});
 check(Array.isArray(targets)&&same(targets.map(t=>t.kind),SERVICE_RESOURCES.order)&&targets.every(t=>exactImage(t.imageId)&&exactCommit(t.commit)),'recovery_target_inventory');
 check(authorization.attemptId===attemptId,'recovery_authorization_attempt');
 validateOperationAuthorization(plan,manifest,state,authorization,evidence,{operation:'rollback',targets,...options.now===undefined?{}:{now:options.now}});
 for(const app of state.apps){const prior=targets.find(t=>t.kind===app.kind);check(pair(app,prior)||pair(app,{imageId:manifest.images[app.kind].id,commit:plan.sha}),'recovery_unknown_current_image');}
 check(state.apps.every(a=>typeof a.nativeTargetMatches==='boolean'),'recovery_native_pin_inventory');
 const initial=structuredClone(state),peer=plan.environment==='staging'?'productionDigest':'stagingDigest',finished=[],skipped=[];
 check((await request('recovery-checkpoint',{attemptId,configurationDigest:state.configurationDigest}))?.checkpointSaved===true,'recovery_checkpoint_required');
 const expected=Object.fromEntries(state.apps.map(a=>[a.kind,{imageId:a.imageId,commit:a.sourceCommit}]));
 const sleep=options.sleep||((ms)=>new Promise(r=>setTimeout(r,ms)));
 const unchanged=next=>{
  check(next.dataDigest===initial.dataDigest&&next.filesDigest===initial.filesDigest&&next[peer]===initial[peer]&&next.schemaDigest===initial.schemaDigest,'recovery_current_data_or_schema_changed');
  check(next.protectedConfigurationDigest===initial.protectedConfigurationDigest&&same(next.infrastructure,initial.infrastructure),'recovery_protected_configuration_changed');
  for(const app of next.apps)check(pair(app,expected[app.kind]),'recovery_unexpected_image_'+app.kind);
 };
 for(const kind of [...SERVICE_RESOURCES.order].reverse()){
  const target=targets.find(t=>t.kind===kind),current=state.apps.find(a=>a.kind===kind);
  if(pair(current,target)&&current.healthy&&current.nativeTargetMatches){skipped.push(kind);continue;}
  const activity=await request('recover',{kind,commit:target.commit,imageId:target.imageId,expectedConfigurationDigest:state.configurationDigest});
  check(Number.isSafeInteger(activity?.activityId)&&activity.activityId>0,'recovery_native_activity_required');
  let complete=false;
  for(let i=0;i<(options.pollLimit??180);i++){
   const result=await request('operation',{activityId:activity.activityId});
   check(['queued','in_progress','finished'].includes(result?.status),'recovery_native_activity_failed_'+kind);
   if(result.status==='finished'){complete=true;break;}await sleep(1000);
  }
  check(complete,'recovery_native_activity_timeout_'+kind);expected[kind]=target;
  const next=validateServiceSnapshot(plan,await request('snapshot',{recovery:true}),{recovery:true});unchanged(next);
  const restored=next.apps.find(a=>a.kind===kind);check(restored.healthy&&restored.scopedEnvironment,'recovery_app_unhealthy_'+kind);
  finished.push({kind,activityId:activity.activityId,imageId:target.imageId,commit:target.commit});state=next;options.progress?.(kind);
 }
 const final=await request('recovery-finish',{attemptId});check(final?.rollbackRecorded===true,'recovery_final_record_required');
 const live=validateServiceSnapshot(plan,final.snapshot);unchanged(live);
 check(live.apps.every(a=>pair(a,targets.find(t=>t.kind===a.kind))&&a.healthy&&a.scopedEnvironment&&a.nativeTargetMatches),'recovery_final_runtime_mismatch');
 return{environment:plan.environment,attemptId,finished,skipped,currentDataPreserved:true,currentFilesPreserved:true,schemaDigest:initial.schemaDigest};
}
