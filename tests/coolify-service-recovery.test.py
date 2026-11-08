import copy
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import types
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]/'deploy/coolify'
def module(name,path):
    s=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
host=module('recovery_test_host',ROOT/'service-host.py')

class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.assertTrue((ROOT/'service_recovery.py').exists(),'Host recovery implementation exists')
        self.r=module('recovery_test_impl',ROOT/'service_recovery.py')
        self.plan={'environment':'staging','serviceUuid':'yvfjwt6ulrbgp22zzae3z2jg','sha':'a'*40}
        self.manifest={'images':{k:{'id':'sha256:'+str(i+1)*64} for i,k in enumerate(host.ORDER)}}
        self.targets=[{'kind':k,'commit':'b'*40,'imageId':'sha256:'+str(i+5)*64} for i,k in enumerate(host.ORDER)]
        self.journal={'schemaVersion':1,'environment':'staging','serviceUuid':self.plan['serviceUuid'],'commit':self.plan['sha'],'manifestDigest':host.digest(self.manifest),'protectedConfigurationDigest':'c'*64,'targets':self.targets,'events':[{'action':'deploy','kind':'api'}]}

    def test_private_journal_is_bound_to_artifact_and_bounded_attempt(self):
        with tempfile.TemporaryDirectory() as td:
            base=Path(td);p=base/'attempt-test0001';p.mkdir(mode=0o700);(p/'recovery.json').write_text(json.dumps(self.journal));(p/'recovery.json').chmod(0o600)
            reader=lambda path,base,owner:host.read_private_json(path,base,os.getuid())
            h=types.SimpleNamespace(require=host.require,digest=host.digest,read_private_json=reader,ORDER=host.ORDER)
            self.assertEqual(self.r.load_recovery_attempt(h,base,'attempt-test0001',self.plan,self.manifest)['targets'],self.targets)
            for attempt in ['../attempt-test0001','attempt-X','/root/attempt-test0001']:
                with self.assertRaises(host.ReleaseError):self.r.load_recovery_attempt(h,base,attempt,self.plan,self.manifest)
            changed=dict(self.manifest,other=True)
            with self.assertRaises(host.ReleaseError):self.r.load_recovery_attempt(h,base,'attempt-test0001',self.plan,changed)
            (p/'recovery.json').chmod(0o644)
            with self.assertRaises(host.ReleaseError):self.r.load_recovery_attempt(h,base,'attempt-test0001',self.plan,self.manifest)

    def test_only_recorded_partial_transitions_are_recoverable(self):
        state={'protectedConfigurationDigest':'c'*64,'apps':[dict(t,sourceCommit=t['commit']) for t in self.targets]}
        state['apps'][0].update(imageId=self.manifest['images']['api']['id'],sourceCommit=self.plan['sha'])
        self.r.validate_known_transition(host,self.plan,self.manifest,self.journal,state)
        for kind in ['portal','cms','website']:
            changed=copy.deepcopy(state);app=next(a for a in changed['apps'] if a['kind']==kind);app.update(imageId=self.manifest['images'][kind]['id'],sourceCommit=self.plan['sha'])
            with self.assertRaises(host.ReleaseError):self.r.validate_known_transition(host,self.plan,self.manifest,self.journal,changed)
        changed=copy.deepcopy(state);changed['protectedConfigurationDigest']='0'*64
        with self.assertRaises(host.ReleaseError):self.r.validate_known_transition(host,self.plan,self.manifest,self.journal,changed)

    def test_authorization_is_consumed_once_with_durable_owner_only_reference(self):
        with tempfile.TemporaryDirectory() as td:
            base=Path(td);permit={'owner':'unit-test','context':'exact'}
            self.r.consume_authorization(host,base,permit,'attempt-test0001')
            record=base/(host.digest(permit)+'.json');self.assertEqual(record.stat().st_mode&0o777,0o600);self.assertEqual(json.loads(record.read_text())['attemptId'],'attempt-test0001')
            with self.assertRaises(host.ReleaseError):self.r.consume_authorization(host,base,permit,'attempt-other002')

    def test_unknown_runtime_is_denied_before_recovery_checkpoint_or_native_deploy(self):
        self.assertTrue(callable(getattr(self.r,'RecoverySession',None)),'Host recovery session is implemented')
        state={'protectedConfigurationDigest':'c'*64,'apps':[dict(t,sourceCommit=t['commit']) for t in self.targets]};state['apps'][0]['imageId']='sha256:'+'0'*64
        self.journal['nativeBefore']={'compose':{'services':{t['kind']:{'image':t['imageId']} for t in self.targets}}}
        with tempfile.TemporaryDirectory() as td:
            base=Path(td);p=base/'attempt-test0001';p.mkdir(mode=0o700);(p/'recovery.json').write_text(json.dumps(self.journal));(p/'recovery.json').chmod(0o600)
            original=host.read_private_json
            with patch.object(host,'snapshot',return_value=state),patch.object(host,'native',return_value={'stage':self.journal['nativeBefore']}) as native,patch.object(host,'read_private_json',side_effect=lambda path,base,uid:original(path,base,os.getuid())):
                session=self.r.RecoverySession(host,self.plan,base,self.manifest,{},None,{})
                with self.assertRaises(host.ReleaseError):session.prepare('attempt-test0001')
                self.assertEqual(list(p.iterdir()),[p/'recovery.json'])
                self.assertTrue(all(c.args[0]['action'] in ('snapshot','active') for c in native.call_args_list))

    def test_orphaned_native_work_blocks_new_recovery_before_journal_or_mutation(self):
        for status in ['queued','in_progress','unknown',None]:
            with patch.object(host,'native',return_value={'activities':[{'activityId':19,'kind':'api','status':status}]}) as native:
                with tempfile.TemporaryDirectory() as td:
                    session=self.r.RecoverySession(host,self.plan,td,self.manifest,{},None,{})
                    with self.assertRaises(host.ReleaseError):session.prepare('attempt-test0001')
                    self.assertEqual([c.args[0]['action'] for c in native.call_args_list],['active'])
                    self.assertEqual(list(Path(td).iterdir()),[])

    def test_native_pin_drift_is_recovery_work_even_with_healthy_prior_runtime(self):
        self.assertTrue(callable(getattr(self.r,'native_target_matches',None)),'Native rollback identity check exists')
        target=self.targets[0];original='psf-staging-release/api:'+target['commit']
        app=dict(target,sourceCommit=target['commit'],healthy=True,nativeImage='psf-staging-release/api:'+self.plan['sha'],nativeSourceCommit=self.plan['sha'])
        self.assertFalse(self.r.native_target_matches(app,target,original))
        app.update(nativeImage=original,nativeSourceCommit=target['commit']);self.assertTrue(self.r.native_target_matches(app,target,original))
        app['nativeImage']=target['imageId'];self.assertTrue(self.r.native_target_matches(app,target,original))
        app['nativeSourceCommit']=self.plan['sha'];self.assertFalse(self.r.native_target_matches(app,target,original))

    def test_all_retained_images_preflight_before_any_recovery_mutation(self):
        self.assertTrue(callable(getattr(self.r,'verify_retained_targets',None)),'All rollback image targets are preflighted')
        for missing in host.ORDER:
            calls=[]
            def command(args,**options):
                calls.append(args);target=next(t for t in self.targets if t['imageId']==args[-1])
                if target['kind']==missing:raise host.ReleaseError('host_command_failed')
                return json.dumps([{'Id':target['imageId'],'Config':{'Labels':{}}}]).encode()
            with patch.object(host,'command',side_effect=command),patch.object(host,'native') as native:
                with self.assertRaises(host.ReleaseError):self.r.verify_retained_targets(host,self.plan,self.targets)
                native.assert_not_called()

    def test_preparation_schedules_native_drift_and_preflights_all_images(self):
        self.manifest['commit']=self.plan['sha']
        for kind,image in self.manifest['images'].items():image['reference']='psf-staging-release/'+kind+':'+self.plan['sha']
        original={'compose':{'services':{t['kind']:{'image':'psf-staging-release/'+t['kind']+':'+t['commit']} for t in self.targets}}}
        self.journal['nativeBefore']=original
        current=copy.deepcopy(original);current['compose']['services']['api']['image']=self.manifest['images']['api']['reference']
        apps=[dict(t,sourceCommit=t['commit'],healthy=True,nativeImage=current['compose']['services'][t['kind']]['image'],nativeSourceCommit=self.plan['sha'] if t['kind']=='api' else t['commit']) for t in self.targets]
        state={'protectedConfigurationDigest':'c'*64,'apps':apps}
        def native(request,environment):return {'activities':[]} if request['action']=='active' else {'stage':current}
        with tempfile.TemporaryDirectory() as td,patch.object(self.r,'load_recovery_attempt',return_value=self.journal),patch.object(host,'snapshot',return_value=state),patch.object(host,'native',side_effect=native) as calls,patch.object(host,'assert_snapshot'),patch.object(host,'operation_authorized'),patch.object(self.r,'verify_retained_targets') as images:
            session=self.r.RecoverySession(host,self.plan,td,self.manifest,{}, {'attemptId':'attempt-test0001'},{});session.prepare('attempt-test0001')
            self.assertEqual(session.pending,['api']);self.assertFalse(session.initial['apps'][0]['nativeTargetMatches']);images.assert_called_once()
            images.side_effect=host.ReleaseError('target_missing')
            other=self.r.RecoverySession(host,self.plan,td,self.manifest,{}, {'attemptId':'attempt-test0001'}, {})
            with self.assertRaises(host.ReleaseError):other.prepare('attempt-test0001')
            self.assertFalse(any(c.args[0]['action']=='deploy' for c in calls.call_args_list))
            self.assertEqual(list(Path(td).iterdir()),[])

    def test_orphaned_work_blocks_interrupted_recovery_at_each_mutation_boundary(self):
        with tempfile.TemporaryDirectory() as td,patch.object(host,'native',return_value={'activities':[{'activityId':23,'kind':'api','status':'queued'}]}) as native:
            session=self.r.RecoverySession(host,self.plan,td,self.manifest,{},None,{})
            session.origin=self.journal;session.attempt_id='attempt-test0001';session.pending=['api']
            with self.assertRaises(host.ReleaseError):session.checkpoint({'attemptId':session.attempt_id,'configurationDigest':'c'*64})
            session.journal={'phase':'checkpointed'}
            payload=dict(self.targets[0],expectedConfigurationDigest='c'*64);payload.pop('kind',None);payload['kind']='api'
            with self.assertRaises(host.ReleaseError):session.recover(payload)
            session.pending=[]
            with self.assertRaises(host.ReleaseError):session.finish({'attemptId':session.attempt_id})
            self.assertTrue(all(c.args[0]['action']=='active' for c in native.call_args_list))
            self.assertEqual(list(Path(td).iterdir()),[])

if __name__=='__main__':unittest.main()
