"""Independent fixed-target and recovery guards; never connects to a VPS."""
import importlib.util
import json
from pathlib import Path
import unittest
import tempfile
import hashlib
import os
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('production_controls_host',Path(__file__).resolve().parents[1]/'deploy/coolify/service-host.py')
host=importlib.util.module_from_spec(spec);spec.loader.exec_module(host)

class ProductionHostTests(unittest.TestCase):
    def plan(self):
        fixed=host.RESOURCES['production']
        p=dict(fixed,transport='coolify-service',environment='production',repository=host.RESOURCES['repository'],sha='a'*40,branch='main',archiveRows=421)
        p['apps']=[dict(kind=k,uuid=fixed['apps'][k]['uuid'],url='https://'+{'api':'api','portal':'portal','cms':'cms','website':'www'}[k]+'.forumstrategic.com') for k in host.ORDER]
        return p

    def test_host_independently_accepts_only_complete_production_target(self):
        p=self.plan();self.assertEqual(host.validate_host_plan(p)['environment'],'production')
        for key,value in [('environmentId',2),('branch','staging'),('serviceUuid',host.RESOURCES['staging']['serviceUuid']),('database','psf_staging')]:
            with self.assertRaises(host.ReleaseError):host.validate_host_plan(dict(p,**{key:value}))

    def test_native_environment_selector_rejects_unbounded_target_before_subprocess(self):
        with patch.object(host,'command') as call:
            with self.assertRaises(host.ReleaseError):host.native({'action':'snapshot'},environment='arbitrary')
            call.assert_not_called()

    def test_schema_fingerprint_is_stable_across_pg_dump_restrict_nonces(self):
        self.assertTrue(callable(getattr(host,'schema_fingerprint',None)),'Offline schema fingerprint is implemented')
        first=b'-- header\n\\restrict random-a\nCREATE TABLE public.example(id int);\n\\unrestrict random-a\n'
        other=first.replace(b'random-a',b'random-b')
        self.assertEqual(host.schema_fingerprint(first,'ledger90'),host.schema_fingerprint(other,'ledger90'))
        self.assertNotEqual(host.schema_fingerprint(first,'ledger90'),host.schema_fingerprint(first,'ledger91'))
        self.assertNotEqual(host.schema_fingerprint(first,'ledger90'),host.schema_fingerprint(first.replace(b'int',b'text'),'ledger90'))

    def test_offline_launch_fallback_is_used_only_for_an_absent_setting(self):
        self.assertTrue(callable(getattr(host,'effective_launch_mode',None)),'Offline launch fallback is implemented')
        self.assertEqual(host.effective_launch_mode('__absent__',{'INITIAL_LAUNCH_MODE':'coming_soon'}),'coming_soon')
        self.assertEqual(host.effective_launch_mode('__absent__',{}),'open')
        self.assertEqual(host.effective_launch_mode('open',{'INITIAL_LAUNCH_MODE':'coming_soon'}),'open')
        with self.assertRaises(host.ReleaseError):host.effective_launch_mode('__invalid__',{'INITIAL_LAUNCH_MODE':'coming_soon'})

    def test_business_projection_covers_private_and_editorial_records_beyond_four_core_tables(self):
        tables=['users','user_roles','id_cards','posts','private_files','user_profiles','review_assignments']
        def rows(service,database,sql):
            if 'jsonb_object_agg' in sql:return json.dumps({t:['id'] for t in tables})
            if 'column_name' in sql:return '["id"]'
            if 'BEGIN' in sql:return '\n'.join(['BEGIN']+[json.dumps({'table':t,'rows':1,'digest':'a'*64}) for t in tables]+['COMMIT'])
            return '[{"id":"original"}]'
        with patch.object(host,'database_rows',side_effect=rows):
            _,projection=host.business_state('owned-service','owned-database')
        self.assertIn('private_files',projection)
        self.assertIn('review_assignments',projection)
        self.assertEqual(set(projection),set(tables))

    def test_missing_app_recovery_uses_only_bound_prior_configuration_and_known_image(self):
        self.assertTrue(callable(getattr(host,'service_inventory',None)),'Missing-app recovery inventory is implemented')
        plan=self.plan();service=plan['serviceUuid'];source='a'*40;old='b'*40
        prior={'Name':'/api-'+service,'Id':'old-id','Image':'sha256:'+'1'*64,'Config':{'Env':['SOURCE_COMMIT='+old,'COOKIE_DOMAIN=']},'HostConfig':{'Memory':100},'NetworkSettings':{'Networks':{'owned':{}}},'Mounts':[],'State':{'Running':True}}
        target={'compose':{'services':{'api':{'image':'psf-production-release/api:'+source}}},'variables':{'PSF_API_SOURCE_COMMIT':{'value':source}}}
        baseline={'environment':'production','serviceUuid':service,'runtimeBefore':[prior],'targets':[{'kind':'api','imageId':prior['Image'],'commit':old}],'events':[{'action':'deploy','kind':'api'}],'candidateManifest':{'images':{'api':{'id':'sha256:'+'2'*64}}}}
        names=['api','portal','cms','website','postgres','scanner'];present=[dict(prior,Name='/'+k+'-'+service) for k in names if k!='api']
        def command(args,**options):
            if args[:3]==['docker','container','ls']:return '\n'.join(c['Name'].lstrip('/') for c in present).encode()
            return json.dumps([{'Id':'sha256:'+'2'*64,'Config':{'Labels':{'psf.environment':'production','psf.service.kind':'api','org.opencontainers.image.revision':source}}}]).encode()
        with patch.object(host,'command',side_effect=command),patch.object(host,'inspect',return_value=present):
            result=host.service_inventory(plan,target,recovery=True,baseline=baseline)
            self.assertFalse(result['api']['State']['Running']);self.assertEqual(result['api']['Image'],'sha256:'+'2'*64)
            self.assertEqual(host.env(result['api'])['SOURCE_COMMIT'],source)
            with self.assertRaises(host.ReleaseError):host.service_inventory(plan,target,recovery=False,baseline=baseline)
            wrong=dict(baseline,serviceUuid='foreign')
            with self.assertRaises(host.ReleaseError):host.service_inventory(plan,target,recovery=True,baseline=wrong)

    def test_content_fingerprint_detects_changes_without_following_links(self):
        self.assertTrue(callable(getattr(host,'content_state',None)),'Content preservation fingerprint is implemented')
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);a=root/'articles';b=root/'media';a.mkdir();b.mkdir();(a/'post.json').write_text('original');(b/'photo.png').write_bytes(b'image')
            def command(args,**kwargs):return json.dumps([{'Mountpoint':str(a if args[-1]=='owned-articles' else b)}]).encode()
            with patch.object(host,'command',side_effect=command):
                first=host.content_state(['owned-articles','owned-media']);self.assertEqual(first['files'],2)
                (a/'post.json').write_text('changed');self.assertNotEqual(first['digest'],host.content_state(['owned-articles','owned-media'])['digest'])
                (a/'unsafe').symlink_to(b/'photo.png')
                with self.assertRaises(host.ReleaseError):host.content_state(['owned-articles','owned-media'])

    def test_checkpoint_ciphertext_requires_actual_private_unchanged_bytes(self):
        self.assertTrue(callable(getattr(host,'private_blob_digest',None)),'Physical checkpoint verification is implemented')
        with tempfile.TemporaryDirectory() as td:
            base=Path(td);p=base/'checkpoint.dump.gpg';data=b'owned-disposable-ciphertext';p.write_bytes(data);p.chmod(0o600)
            self.assertEqual(host.private_blob_digest(p,base,os.getuid()),hashlib.sha256(data).hexdigest())
            p.chmod(0o644)
            with self.assertRaises(host.ReleaseError):host.private_blob_digest(p,base,os.getuid())
            p.chmod(0o600);q=base/'link';q.symlink_to(p)
            with self.assertRaises(host.ReleaseError):host.private_blob_digest(q,base,os.getuid())

    def test_installed_production_interpolation_namespace_and_secret_copies(self):
        self.assertEqual(host.RESOURCES['production']['variablePrefix'],'PSF_')
        self.assertTrue(callable(getattr(host,'native_value',None)),'Installed native binding lookup is implemented')
        state={'serviceUuid':host.RESOURCES['production']['serviceUuid'],'variables':{'PSF_API_COOKIE_DOMAIN':{'value':''},'PSF_WEBSITE_ALLOW_INDEXING':{'value':'false'}}}
        self.assertEqual(host.native_value(state,'api','COOKIE_DOMAIN'),'')
        self.assertEqual(host.native_value(state,'website','ALLOW_INDEXING'),'false')
        self.assertIsNone(host.native_value(state,'website','NEXT_PUBLIC_SHOW_PREVIEW'))
        with self.assertRaises(host.ReleaseError):host.native_value(dict(state,serviceUuid='foreign'),'api','COOKIE_DOMAIN')
        self.assertFalse(host.scoped_environment({'PSF_API_SESSION_SECRET':'synthetic-runtime-copy'},'website','production'))
        self.assertFalse(host.scoped_environment({'PSF_API_SESSION_SECRET':'synthetic-runtime-copy'},'api','production'))
        self.assertTrue(host.scoped_environment({'PSF_API_SESSION_SECRET':'PSF_SCOPED','SESSION_SECRET':'expected-api-only'},'api','production'))

    def test_rebuildable_search_refresh_does_not_mask_or_change_business_preservation(self):
        values={t:'original' for t in ['users','user_roles','id_cards','posts','private_files','public_search_state','public_search_documents','public_search_terms']}
        def rows(service,database,sql):
            if 'jsonb_object_agg' in sql:return json.dumps({t:['id'] for t in values if "'"+t+"'" not in sql})
            tables=__import__('re').findall(r'from public\.([a-z_]+)\)',sql)
            return '\n'.join(['BEGIN']+[json.dumps({'table':t,'rows':1,'digest':hashlib.sha256(values[t].encode()).hexdigest()}) for t in tables]+['COMMIT'])
        with patch.object(host,'database_rows',side_effect=rows):
            first,projection=host.business_state('owned','owned')
            for t in ['public_search_state','public_search_documents','public_search_terms']:values[t]='fresh rebuild'
            self.assertEqual(host.business_state('owned','owned')[0],first,'Five-minute derived cache refresh must not appear to alter original records')
            values['posts']='changed authoritative content'
            self.assertNotEqual(host.business_state('owned','owned')[0],first)
            self.assertIn('private_files',projection);self.assertIn('id_cards',projection)

    def test_migration_preservation_projection_is_fixed_and_keeps_private_identity_content(self):
        self.assertTrue(callable(getattr(host,'migration_preservation_state',None)),'Bounded migration projection is implemented')
        projection={t:['id'] for t in ['users','user_roles','id_cards','posts','private_files','sessions','platform_roles','taxonomy_aliases','taxonomy_categories']}
        def business(service,database,selected):
            self.assertEqual(set(selected),set(projection)-{'platform_roles','taxonomy_aliases','taxonomy_categories'})
            return 'a'*64,selected
        with patch.object(host,'business_state',side_effect=business),patch.object(host,'migration_catalogue_state',return_value={}):
            state=host.migration_preservation_state('fixed','fixed',projection)
            self.assertEqual(state['migrationPreservationDigest'],'a'*64);self.assertEqual(state['migrationProtectedTableCount'],6)
            self.assertEqual(state['migrationProjectionDigest'],host.digest({k:v for k,v in projection.items() if k not in ['platform_roles','taxonomy_aliases','taxonomy_categories']}))

if __name__=='__main__':unittest.main()
