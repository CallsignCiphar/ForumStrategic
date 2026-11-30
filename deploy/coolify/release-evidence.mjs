/** Independent operator evidence, never authority supplied by a candidate artifact. */
import {readFileSync} from 'node:fs';
const migrationContract=JSON.parse(readFileSync(new URL('./migration-contract.json',import.meta.url),'utf8'));
import {manifestDigest,requireServiceValue as check} from './service-release.mjs';
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const time=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(value)?Date.parse(value):NaN;
const fresh=(value,now,age)=>Number.isFinite(time(value))&&time(value)<=now&&now-time(value)<=age;
const HOUR=3600000;
export function validateOperationAuthorization(plan,manifest,state,permit,records,{operation='deploy',now=Date.now(),targets}={}){
 check(['deploy','rollback'].includes(operation),'operation_required');
 check(permit?.schemaVersion===1&&permit.environment===plan.environment&&permit.serviceUuid===plan.serviceUuid&&permit.operation===operation&&permit.commit===plan.sha,'operation_authorization_context');
 check(permit.manifestDigest===manifestDigest(manifest),'operation_authorization_artifact');
 check(permit.authorizer===(plan.environment==='production'?'owner':'staging-rehearsal'),'operation_authorizer_required');
 const issued=time(permit.issuedAt),expires=time(permit.expiresAt);
 check(Number.isFinite(issued)&&Number.isFinite(expires)&&issued<=now&&now<expires&&expires>issued&&expires-issued<=4*HOUR,'operation_authorization_expired');
 check(digest(state.schemaDigest)&&permit.schemaBeforeDigest===state.schemaDigest&&digest(permit.schemaAfterDigest),'operation_schema_mismatch');
 if(plan.environment==='production')check(state.launchMode==='coming_soon','production_must_remain_coming_soon');
 const record=(key,kind,age,environment=plan.environment,serviceUuid=plan.serviceUuid)=>{
  const value=records?.[key];
  check(value?.schemaVersion===1&&value.kind===kind&&value.environment===environment&&value.serviceUuid===serviceUuid,'operation_proof_context_'+key);
  check(digest(permit.proofs?.[key])&&manifestDigest(value)===permit.proofs[key],'operation_proof_digest_'+key);
  check(fresh(value.observedAt,now,age),'operation_proof_stale_'+key);return value;
 };
 const checkpoint=record('checkpoint','checkpoint',HOUR);
 check(checkpoint.schemaDigest===state.schemaDigest&&checkpoint.dataDigest===state.dataDigest&&digest(checkpoint.backupSha256)&&digest(state.filesDigest)&&checkpoint.filesDigest===state.filesDigest&&checkpoint.completeAuthentication===true&&checkpoint.restored===true,'verified_current_checkpoint_required');
 let transitionRequired=false,profile=migrationContract;
 const stageProfile=migrationContract.stagingForward;
 if(operation==='deploy'&&plan.environment==='production'){
  const targetCount=manifest.migrationDigest===migrationContract.migrationDigest?migrationContract.toMigrationCount:manifest.migrationDigest===migrationContract.baselineMigrationDigest?migrationContract.fromMigrationCount:undefined;
  check(Number.isSafeInteger(state.migrationCount)&&Number.isSafeInteger(targetCount)&&targetCount>=state.migrationCount,'production_migration_inventory_required');
  transitionRequired=targetCount>state.migrationCount;
  check(transitionRequired===(permit.schemaAfterDigest!==state.schemaDigest),'production_migration_schema_outcome_mismatch');
  const stage=record('staging','staging-acceptance',24*HOUR,'staging','yvfjwt6ulrbgp22zzae3z2jg');
  check(digest(manifest.applicationDigest)&&stage.applicationDigest===manifest.applicationDigest&&stage.passed===true&&stage.lighthousePassed===true&&Number.isSafeInteger(stage.ciRunId)&&stage.ciRunId>0,'same_application_staging_acceptance_required');
 }
 if(operation==='deploy'&&plan.environment==='staging'&&manifest.migrationDigest===stageProfile.migrationDigest){
  profile=stageProfile;
  check(plan.serviceUuid==='yvfjwt6ulrbgp22zzae3z2jg'&&[profile.fromMigrationCount,profile.toMigrationCount].includes(state.migrationCount),'staging_migration_inventory_required');
  transitionRequired=state.migrationCount===profile.fromMigrationCount;
  check(transitionRequired===(permit.schemaAfterDigest!==state.schemaDigest),'staging_migration_schema_outcome_mismatch');
 }
 if(transitionRequired){
  const staging=plan.environment==='staging';
  const proof=record('migration',staging?'staging-data-transition':'production-data-transition',HOUR);
  check(proof.contractId===profile.id&&proof.normalizationVersion===profile.normalizationVersion&&manifest.migrationDigest===profile.migrationDigest&&proof.migrationDigest===profile.migrationDigest&&proof.applicationDigest===manifest.applicationDigest,'production_migration_source_contract_required');
  check(state.migrationCount===profile.fromMigrationCount&&proof.fromMigrationCount===profile.fromMigrationCount&&proof.toMigrationCount===profile.toMigrationCount&&proof.beforeSchemaDigest===state.schemaDigest&&proof.afterSchemaDigest===permit.schemaAfterDigest,'production_migration_schema_contract_required');
  check(proof.beforeDataDigest===state.dataDigest&&digest(state.migrationPreservationDigest)&&proof.preservationDigest===state.migrationPreservationDigest&&digest(state.migrationProjectionDigest)&&proof.projectionDigest===state.migrationProjectionDigest&&Number.isSafeInteger(state.migrationProtectedTableCount)&&state.migrationProtectedTableCount>=4&&proof.protectedTableCount===state.migrationProtectedTableCount,'production_migration_preservation_contract_required');
  check(digest(state.migrationCatalogDigest)&&proof.beforeCatalogDigest===state.migrationCatalogDigest&&digest(proof.afterCatalogDigest)&&digest(state.migrationIdentitiesDigest)&&proof.identitiesDigest===state.migrationIdentitiesDigest,'production_migration_catalogue_contract_required');
  check(JSON.stringify(proof.transformedTables)===JSON.stringify(profile.transformedTables)&&proof.passed===true&&digest(proof.verificationDigest),'production_migration_table_contract_required');
  if(staging)check(proof.afterCatalogDigest===state.migrationExpectedCatalogDigest&&proof.checkpointDigest===manifestDigest(checkpoint),'staging_migration_rehearsal_binding_required');
  for(const key of profile.checks)check(proof.checks?.[key]===true,plan.environment+'_migration_'+key);
 }
 if(operation==='rollback'){
  check(permit.schemaAfterDigest===state.schemaDigest,'rollback_schema_changes_forbidden');
  const proof=record('compatibility','rollback-compatibility',24*HOUR);
  check(proof.passed===true&&proof.schemaDigest===state.schemaDigest&&Array.isArray(targets)&&targets.length===4&&manifestDigest(proof.targets)===manifestDigest(targets),'rollback_exact_compatibility_required');
  check(digest(manifest.applicationDigest)&&proof.sourceApplicationDigest===manifest.applicationDigest&&digest(proof.targetApplicationDigest),'rollback_application_binding_required');
  if(proof.method==='identical-application-tree')check(proof.sourceApplicationDigest===proof.targetApplicationDigest,'rollback_different_application_trees');
  else{
   check(proof.method==='isolated-compatibility'&&digest(proof.verificationDigest),'rollback_verified_isolated_compatibility_required');
   for(const key of ['schemaReadWrite','rolesAndSessions','privateFiles','currentContent','migrationNoOp','apiContract'])check(proof.checks?.[key]===true,'rollback_compatibility_'+key);
  }
 }
 return permit;
}
