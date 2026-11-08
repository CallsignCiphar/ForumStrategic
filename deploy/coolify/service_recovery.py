"""Bounded private recovery records. No database restore or arbitrary command API."""
import json
import os
from pathlib import Path
import re

def load_recovery_attempt(host,base,attempt_id,plan,manifest):
    host.require(isinstance(attempt_id,str) and re.fullmatch('attempt-[a-z0-9_]{8,32}',attempt_id),'bounded_recovery_attempt_required')
    record=host.read_private_json(Path(base)/attempt_id/'recovery.json',base,0)
    expected={'schemaVersion':1,'environment':plan['environment'],'serviceUuid':plan['serviceUuid'],'commit':plan['sha'],'manifestDigest':host.digest(manifest)}
    host.require(all(record.get(k)==v for k,v in expected.items()),'recovery_attempt_context')
    targets=record.get('targets')
    host.require(isinstance(targets,list) and [t.get('kind') for t in targets]==host.ORDER,'recovery_target_inventory')
    for t in targets:
        host.require(isinstance(t.get('commit'),str) and re.fullmatch('[a-f0-9]{40}',t['commit']) and isinstance(t.get('imageId'),str) and re.fullmatch('sha256:[a-f0-9]{64}',t['imageId']),'recovery_exact_target_required')
    return record

def validate_known_transition(host,plan,manifest,journal,state):
    host.require(state.get('protectedConfigurationDigest')==journal.get('protectedConfigurationDigest'),'recovery_protected_configuration_changed')
    intended={e.get('kind') for e in journal.get('events',[]) if e.get('action')=='deploy'}
    host.require(len(state.get('apps',[]))==4 and {a['kind'] for a in state['apps']}==set(host.ORDER),'recovery_runtime_inventory')
    for app in state['apps']:
        prior=next(t for t in journal['targets'] if t['kind']==app['kind'])
        old=app['imageId']==prior['imageId'] and app['sourceCommit']==prior['commit']
        new=app['kind'] in intended and app['imageId']==manifest['images'][app['kind']]['id'] and app['sourceCommit']==plan['sha']
        host.require(old or new,'recovery_unknown_current_image')

def consume_authorization(host,directory,permit,attempt_id):
    directory=Path(directory);directory.mkdir(mode=0o700,parents=True,exist_ok=True)
    info=directory.stat();host.require(not directory.is_symlink() and info.st_uid==os.getuid() and not info.st_mode&0o077,'authorization_registry_permissions')
    path=directory/(host.digest(permit)+'.json')
    try:fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|getattr(os,'O_NOFOLLOW',0),0o600)
    except FileExistsError:raise host.ReleaseError('operation_authorization_already_used') from None
    with os.fdopen(fd,'w') as out:
        json.dump({'attemptId':attempt_id,'authorizationDigest':host.digest(permit)},out,separators=(',',':'));out.flush();os.fsync(out.fileno())
    fd=os.open(directory,os.O_RDONLY)
    try:os.fsync(fd)
    finally:os.close(fd)

def native_target_matches(app,target,original_reference):
    return app.get('nativeImage') in (original_reference,target['imageId']) and app.get('nativeSourceCommit')==target['commit']


def verify_retained_targets(h,plan,targets):
    for target in targets:
        image=json.loads(h.command(['docker','image','inspect',target['imageId']]))[0]
        h.require(image['Id']==target['imageId'],'recovery_retained_image_missing')
        labels=image['Config'].get('Labels') or {}
        for key,value in {'psf.environment':plan['environment'],'psf.service.kind':target['kind'],'org.opencontainers.image.revision':target['commit']}.items():
            h.require(key not in labels or labels[key]==value,'recovery_foreign_image_label')


class RecoverySession:
    def __init__(self,host,plan,base,manifest,approval,authorization,evidence):
        self.h=host;self.plan=plan;self.base=Path(base);self.manifest=manifest;self.approval=approval;self.authorization=authorization;self.evidence=evidence
        self.origin=None;self.journal=None;self.directory=None;self.activities={};self.completed=set();self.pending=[]

    def current(self,recovery=True):
        state=self.h.snapshot(self.plan,recovery=recovery,projection=self.initial.get('dataProjection') if hasattr(self,'initial') else None,baseline=self.baseline,migration_metadata=False)
        for app in state['apps']:
            target=next(t for t in self.origin['targets'] if t['kind']==app['kind'])
            app['nativeTargetMatches']=native_target_matches(app,target,self.origin['nativeBefore']['compose']['services'][app['kind']]['image'])
        return state

    def preserve(self,state):
        h=self.h;peer='productionDigest' if self.plan['environment']=='staging' else 'stagingDigest'
        h.require(state['dataDigest']==self.initial['dataDigest'] and state['filesDigest']==self.initial['filesDigest'] and state['schemaDigest']==self.initial['schemaDigest'] and state[peer]==self.initial[peer],'recovery_current_data_or_schema_changed')
        h.require(state['infrastructure']==self.initial['infrastructure'] and state['protectedConfigurationDigest']==self.initial['protectedConfigurationDigest'],'recovery_protected_configuration_changed')
        for app in state['apps']:
            expected=self.expected[app['kind']]
            h.require(app['imageId']==expected['imageId'] and app['sourceCommit']==expected['commit'],'recovery_unexpected_runtime')

    def prepare(self,attempt_id):
        h=self.h;h.require(self.origin is None,'recovery_prepare_once');h.assert_native_idle(self.plan)
        self.attempt_id=attempt_id;self.origin=load_recovery_attempt(h,self.base,attempt_id,self.plan,self.manifest)
        self.baseline=dict(self.origin,candidateManifest=self.manifest)
        state=self.current();validate_known_transition(h,self.plan,self.manifest,self.origin,state)
        private=h.native({'action':'snapshot'},self.plan['environment']);target=private['stage' if self.plan['environment']=='staging' else 'production']
        intended={e.get('kind') for e in self.origin['events'] if e.get('action')=='deploy'}
        for kind in h.ORDER:
            ref=target['compose']['services'][kind]['image'];old=self.origin['nativeBefore']['compose']['services'][kind]['image']
            h.require(ref==old or ref==next(t['imageId'] for t in self.origin['targets'] if t['kind']==kind) or kind in intended and ref==self.manifest['images'][kind]['reference'],'recovery_unknown_native_pin')
        h.assert_snapshot(state,recovery=True)
        h.require(self.authorization is not None and self.authorization.get('attemptId')==attempt_id,'recovery_authorization_attempt')
        h.operation_authorized(self.plan,self.manifest,state,self.authorization,self.evidence,operation='rollback',targets=self.origin['targets'])
        verify_retained_targets(h,self.plan,self.origin['targets'])
        self.initial=state;self.expected={a['kind']:{'imageId':a['imageId'],'commit':a['sourceCommit']} for a in state['apps']}
        self.pending=[kind for kind in reversed(h.ORDER) if not any(a['kind']==kind and a['imageId']==t['imageId'] and a['sourceCommit']==t['commit'] and a['healthy'] and a['nativeTargetMatches'] for a in state['apps'] for t in self.origin['targets'] if t['kind']==kind)]
        return {'snapshot':state,'manifest':self.manifest,'approval':self.approval,'authorization':self.authorization,'evidence':self.evidence,'targets':self.origin['targets']}

    def checkpoint(self,payload):
        import tempfile
        h=self.h;h.require(self.origin is not None and self.journal is None and set(payload)=={'attemptId','configurationDigest'} and payload['attemptId']==self.attempt_id,'recovery_checkpoint_context')
        h.assert_native_idle(self.plan);verify_retained_targets(h,self.plan,self.origin['targets'])
        state=self.current();self.preserve(state);h.assert_snapshot(state,recovery=True)
        h.require(state['configurationDigest']==payload['configurationDigest'],'recovery_configuration_changed')
        h.operation_authorized(self.plan,self.manifest,state,self.authorization,self.evidence,operation='rollback',targets=self.origin['targets'])
        private=h.native({'action':'snapshot'},self.plan['environment']);h.require(private['configurationDigest']==payload['configurationDigest'],'recovery_configuration_changed')
        self.native_before=private['stage' if self.plan['environment']=='staging' else 'production']
        self.directory=Path(tempfile.mkdtemp(prefix='rollback-',dir=self.base/self.attempt_id));self.directory.chmod(0o700)
        self.journal={'schemaVersion':1,'environment':self.plan['environment'],'serviceUuid':self.plan['serviceUuid'],'commit':self.plan['sha'],'originAttempt':self.attempt_id,'authorizationDigest':h.digest(self.authorization),'phase':'checkpointed','runtimeSnapshotBefore':state,'targets':self.origin['targets'],'nativeBefore':self.native_before,'events':[]}
        h.write_recovery(self.directory/'recovery.json',self.journal)
        consume_authorization(h,Path('/root/psf-release-authorizations/used'),self.authorization,self.attempt_id+'/'+self.directory.name)
        return {'checkpointSaved':True}

    def recover(self,payload):
        h=self.h;h.require(self.journal is not None,'recovery_checkpoint_required');kind=payload.get('kind')
        h.require(len(self.completed)<len(self.pending) and kind==self.pending[len(self.completed)],'recovery_application_order')
        target=next(t for t in self.origin['targets'] if t['kind']==kind);h.validate_deploy_payload(payload,target['commit']);h.require(payload['imageId']==target['imageId'],'recovery_target_image_mismatch')
        h.assert_native_idle(self.plan);state=self.current();self.preserve(state);h.assert_snapshot(state,recovery=True);h.require(state['configurationDigest']==payload['expectedConfigurationDigest'],'recovery_configuration_changed')
        h.operation_authorized(self.plan,self.manifest,state,self.authorization,self.evidence,operation='rollback',targets=self.origin['targets'])
        image=json.loads(h.command(['docker','image','inspect',target['imageId']]))[0];h.require(image['Id']==target['imageId'],'recovery_retained_image_missing')
        labels=image['Config'].get('Labels') or {}
        for key,value in {'psf.environment':self.plan['environment'],'psf.service.kind':kind,'org.opencontainers.image.revision':target['commit']}.items():h.require(key not in labels or labels[key]==value,'recovery_foreign_image_label')
        self.journal['phase']='recover_requested_'+kind;self.journal['events'].append(dict(payload,action='recover'));h.write_recovery(self.directory/'recovery.json',self.journal)
        result=h.native(dict(payload,action='deploy',reference=target['imageId'],recovery=True),self.plan['environment'])
        h.require(type(result.get('activityId')) is int and result['activityId']>0 and result['activityId'] not in self.activities,'recovery_activity_required')
        self.activities[result['activityId']]=kind;self.journal['events'].append({'activityId':result['activityId'],'kind':kind});h.write_recovery(self.directory/'recovery.json',self.journal)
        service=Path('/data/coolify/services')/self.plan['serviceUuid'];service.chmod(0o700);(service/'.env').chmod(0o600)
        return result

    def operation(self,payload):
        h=self.h;h.require(set(payload)=={'activityId'} and type(payload['activityId']) is int and payload['activityId'] in self.activities,'recovery_activity_not_this_attempt')
        result=h.native(dict(payload,action='operation'),self.plan['environment']);h.require(result.get('status') in ('queued','in_progress','finished'),'recovery_native_activity_failed')
        kind=self.activities[payload['activityId']]
        if result['status']=='finished' and kind not in self.completed:
            previous=next(c for c in self.origin['runtimeBefore'] if c['Name']=='/'+kind+'-'+self.plan['serviceUuid']);current=h.inspect([kind+'-'+self.plan['serviceUuid']])[0]
            h.verify_effective_environment(self.native_before,previous,current,kind)
            self.expected[kind]=next(t for t in self.origin['targets'] if t['kind']==kind);state=self.current();self.preserve(state);h.assert_snapshot(state,recovery=True)
            restored=next(a for a in state['apps'] if a['kind']==kind);h.require(restored['healthy'] and restored['scopedEnvironment'],'recovery_app_unhealthy')
            self.completed.add(kind);self.journal['phase']='completed_'+kind;h.write_recovery(self.directory/'recovery.json',self.journal)
        return result

    def finish(self,payload):
        h=self.h;h.require(self.journal is not None and payload=={'attemptId':self.attempt_id} and len(self.completed)==len(self.pending),'recovery_incomplete')
        h.assert_native_idle(self.plan);state=self.current(recovery=False);self.preserve(state);h.assert_snapshot(state)
        for app in state['apps']:
            target=next(t for t in self.origin['targets'] if t['kind']==app['kind']);h.require(app['imageId']==target['imageId'] and app['sourceCommit']==target['commit'] and app['healthy'] and app['scopedEnvironment'] and app['nativeTargetMatches'],'recovery_final_runtime_mismatch')
        self.journal['phase']='recovered';self.journal['finalPublicSnapshot']=state;h.write_recovery(self.directory/'recovery.json',self.journal)
        return {'rollbackRecorded':True,'snapshot':state}
