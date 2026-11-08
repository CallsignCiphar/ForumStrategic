"""Independent host validation for private, time-bounded release/recovery evidence."""
import datetime
import hashlib
import json
import re
import time

class EvidenceError(ValueError):pass

def check(value,code):
    if not value:raise EvidenceError(code)

def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def hashed(value):return isinstance(value,str) and re.fullmatch('[a-f0-9]{64}',value) is not None

def milliseconds(value):
    try:
        if not isinstance(value,str) or not re.match(r'^\d{4}-\d\d-\d\dT',value):return float('nan')
        date=datetime.datetime.fromisoformat(value.replace('Z','+00:00'))
        return date.timestamp()*1000 if date.tzinfo else float('nan')
    except (ValueError,OverflowError):return float('nan')

def validate_operation_authorization(plan,manifest,state,permit,records,operation='deploy',targets=None,now=None):
    now=time.time()*1000 if now is None else now;hour=3600000
    check(operation in ('deploy','rollback'),'operation_required')
    fields={'schemaVersion':1,'environment':plan['environment'],'serviceUuid':plan['serviceUuid'],'operation':operation,'commit':plan['sha']}
    check(isinstance(permit,dict) and type(permit.get('schemaVersion')) is int and all(permit.get(k)==v for k,v in fields.items()),'operation_authorization_context')
    check(permit.get('manifestDigest')==digest(manifest),'operation_authorization_artifact')
    check(permit.get('authorizer')==('owner' if plan['environment']=='production' else 'staging-rehearsal'),'operation_authorizer_required')
    issued=milliseconds(permit.get('issuedAt'));expires=milliseconds(permit.get('expiresAt'))
    check(issued<=now<expires and 0<expires-issued<=4*hour,'operation_authorization_expired')
    check(hashed(state.get('schemaDigest')) and permit.get('schemaBeforeDigest')==state['schemaDigest'] and hashed(permit.get('schemaAfterDigest')),'operation_schema_mismatch')
    if plan['environment']=='production':check(state.get('launchMode')=='coming_soon','production_must_remain_coming_soon')
    def proof(key,kind,age,environment=None,service=None):
        value=records.get(key);expected={'schemaVersion':1,'kind':kind,'environment':environment or plan['environment'],'serviceUuid':service or plan['serviceUuid']}
        check(isinstance(value,dict) and type(value.get('schemaVersion')) is int and all(value.get(k)==v for k,v in expected.items()),'operation_proof_context_'+key)
        check(hashed(permit.get('proofs',{}).get(key)) and permit['proofs'][key]==digest(value),'operation_proof_digest_'+key)
        observed=milliseconds(value.get('observedAt'));check(observed<=now and now-observed<=age,'operation_proof_stale_'+key)
        return value
    cp=proof('checkpoint','checkpoint',hour)
    check(cp.get('schemaDigest')==state['schemaDigest'] and cp.get('dataDigest')==state['dataDigest'] and hashed(cp.get('backupSha256')) and hashed(state.get('filesDigest')) and cp.get('filesDigest')==state['filesDigest'] and cp.get('completeAuthentication') is True and cp.get('restored') is True,'verified_current_checkpoint_required')
    if operation=='deploy' and plan['environment']=='production':
        stage=proof('staging','staging-acceptance',24*hour,'staging','yvfjwt6ulrbgp22zzae3z2jg')
        check(hashed(manifest.get('applicationDigest')) and stage.get('applicationDigest')==manifest['applicationDigest'] and stage.get('passed') is True and stage.get('lighthousePassed') is True and type(stage.get('ciRunId')) is int and 0<stage['ciRunId']<=9007199254740991,'same_application_staging_acceptance_required')
    if operation=='rollback':
        check(permit['schemaAfterDigest']==state['schemaDigest'],'rollback_schema_changes_forbidden')
        compatible=proof('compatibility','rollback-compatibility',24*hour)
        check(compatible.get('passed') is True and compatible.get('schemaDigest')==state['schemaDigest'] and isinstance(targets,list) and len(targets)==4 and digest(compatible.get('targets'))==digest(targets),'rollback_exact_compatibility_required')
        check(hashed(manifest.get('applicationDigest')) and compatible.get('sourceApplicationDigest')==manifest['applicationDigest'] and hashed(compatible.get('targetApplicationDigest')),'rollback_application_binding_required')
        if compatible.get('method')=='identical-application-tree':check(compatible['sourceApplicationDigest']==compatible['targetApplicationDigest'],'rollback_different_application_trees')
        else:
            check(compatible.get('method')=='isolated-compatibility' and hashed(compatible.get('verificationDigest')),'rollback_verified_isolated_compatibility_required')
            for key in ['schemaReadWrite','rolesAndSessions','privateFiles','currentContent','migrationNoOp','apiContract']:check(compatible.get('checks',{}).get(key) is True,'rollback_compatibility_'+key)
    return permit
