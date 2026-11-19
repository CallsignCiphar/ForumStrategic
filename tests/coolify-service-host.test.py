"""Exercise real local files and Docker archive metadata without touching Docker."""
import hashlib
import gzip
import importlib.util
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
import unittest

MODULE = Path(__file__).resolve().parents[1] / 'deploy/coolify/service-host.py'


class ServiceHostTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.host = None
        if MODULE.exists():
            spec = importlib.util.spec_from_file_location('psf_service_host', MODULE)
            cls.host = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(cls.host)

    def test_host_validation_module_exists(self):
        self.assertIsNotNone(self.host, 'The native host adapter is not implemented')

    def test_private_operator_record_requires_owner_only_regular_file(self):
        self.assertIsNotNone(self.host)
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            p = base / 'approval.json'
            p.write_text('{"approved":true}')
            p.chmod(0o600)
            self.assertEqual(self.host.read_private_json(p, base, os.getuid()), {'approved': True})
            for mode in [0o644, 0o640, 0o666]:
                p.chmod(mode)
                with self.assertRaises(self.host.ReleaseError):
                    self.host.read_private_json(p, base, os.getuid())
            p.chmod(0o600)
            with self.assertRaises(self.host.ReleaseError):
                self.host.read_private_json(p, base, os.getuid()+1)
            link = base / 'link.json'
            link.symlink_to(p)
            with self.assertRaises(self.host.ReleaseError):
                self.host.read_private_json(link, base, os.getuid())
            directory_link=base/'linked-directory'
            directory_link.symlink_to(base, target_is_directory=True)
            with self.assertRaises(self.host.ReleaseError):
                self.host.read_private_json(directory_link/p.name, base, os.getuid())
            with self.assertRaises(self.host.ReleaseError):
                self.host.read_private_json(p, base/'other', os.getuid())

    def make_bundle(self, path, *, bad_tag=False, bad_revision=False, foreign=False, symlink=False, oci=False):
        revision = 'a'*40
        expected = {}
        entries = []
        configs = {}
        for kind in ['api', 'portal', 'cms', 'website']:
            config = json.dumps({'config': {'Labels': {
                'org.opencontainers.image.revision': 'b'*40 if bad_revision else revision,
                'org.opencontainers.image.source': 'https://github.com/yaseenayub97/ForumStrategic',
                'psf.environment': 'staging', 'psf.service.kind': kind,
                'psf.allow-indexing': 'false', 'psf.show-preview': 'false',
            }}}).encode()
            digest = hashlib.sha256(config).hexdigest()
            reference = f'psf-staging-release/{kind}:{revision}'
            config_name='blobs/sha256/'+digest if oci else digest+'.json'
            entries.append({'Config': config_name, 'RepoTags': ['psf-migration/api:20261107' if bad_tag else reference], 'Layers': []})
            expected[kind] = {'reference': reference, 'id': 'sha256:'+digest}
            configs[config_name] = config
        if foreign:
            entries.append(dict(entries[0], RepoTags=['foreign/image:latest']))
        with tarfile.open(path, 'w') as tar:
            data=json.dumps(entries).encode();info=tarfile.TarInfo('manifest.json');info.size=len(data);tar.addfile(info,io.BytesIO(data))
            for name,data in configs.items():
                info=tarfile.TarInfo(name);info.size=len(data);tar.addfile(info,io.BytesIO(data))
            if symlink:
                info=tarfile.TarInfo('escape');info.type=tarfile.SYMTYPE;info.linkname='/root/secret';tar.addfile(info)
        return {'commit': revision, 'images': expected, 'bundle': {'file': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}}

    def test_bundle_verifies_every_config_digest_revision_and_bounded_tag(self):
        self.assertIsNotNone(self.host)
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'images.tar';manifest=self.make_bundle(p)
            self.host.validate_image_bundle(p,manifest)
            manifest=self.make_bundle(p,oci=True)
            self.host.validate_image_bundle(p,manifest)
            manifest['bundle']['sha256']='0'*64
            with self.assertRaises(self.host.ReleaseError):self.host.validate_image_bundle(p,manifest)
            for key in ['bad_tag','bad_revision','foreign','symlink']:
                manifest=self.make_bundle(p,**{key:True})
                with self.assertRaises(self.host.ReleaseError):self.host.validate_image_bundle(p,manifest)

    def test_deploy_payload_has_no_arbitrary_service_command_or_image_path(self):
        self.assertIsNotNone(self.host)
        good={'kind':'api','commit':'a'*40,'imageId':'sha256:'+'1'*64,'expectedConfigurationDigest':'d'*64}
        self.host.validate_deploy_payload(good, 'a'*40)
        for patch in [{'kind':'postgres'},{'kind':'api; touch /tmp/x'},{'commit':'main'},{'imageId':'latest'},{'expectedConfigurationDigest':''},{'command':'docker rm postgres'}]:
            with self.assertRaises(self.host.ReleaseError):self.host.validate_deploy_payload(dict(good,**patch),'a'*40)

    def test_gate_definition_must_protect_every_tls_router_and_remove_credentials(self):
        prefix='traefik.http.middlewares.psf-stage-website-'
        labels={prefix+'basic-auth.basicauth.usersfile':'/traefik/psf-staging-auth/website.htpasswd',prefix+'basic-auth.basicauth.removeheader':'true',prefix+'noindex.headers.customresponseheaders.X-Robots-Tag':'noindex, nofollow, noarchive'}
        router='traefik.http.routers.https-stage'
        labels.update({router+'.rule':'Host(`staging.forumstrategic.com`)',router+'.tls':'true',router+'.middlewares':'psf-stage-website-noindex,psf-stage-website-basic-auth'})
        self.assertTrue(self.host.private_gate(labels,'website'))
        for patch in [{router+'.middlewares':'psf-stage-website-noindex'},{prefix+'basic-auth.basicauth.removeheader':'false'},{router+'.middlewares':'psf-stage-website-basic-auth'},{'traefik.http.routers.other.rule':'Host(`other.example`)', 'traefik.http.routers.other.tls':'true','traefik.http.routers.other.middlewares':''}]:
            self.assertFalse(self.host.private_gate(dict(labels,**patch),'website'))

    def public_website_labels(self):
        prefix='traefik.http.middlewares.psf-stage-website-'
        labels={'psf.staging.website-access':'public',prefix+'basic-auth.basicauth.usersfile':'/traefik/psf-staging-auth/website.htpasswd',prefix+'basic-auth.basicauth.removeheader':'true',prefix+'noindex.headers.customresponseheaders.X-Robots-Tag':'noindex, nofollow, noarchive'}
        for identifier,host in [('canonical','staging.forumstrategic.com'),('legacy','psf-website-test.103.73.102.158.sslip.io')]:
            router='traefik.http.routers.https-'+identifier
            chain='gzip-sse,psf-stage-website-noindex,psf-stage-website-basic-auth'
            labels.update({router+'.rule':'Host(`'+host+'`) && PathPrefix(`/`)',router+'.tls':'true',router+'.entryPoints':'https',router+'.middlewares':chain})
            router='traefik.http.routers.http-'+identifier
            labels.update({router+'.rule':'Host(`'+host+'`) && PathPrefix(`/`)',router+'.entryPoints':'http',router+'.middlewares':'redirect-to-https'})
        router='traefik.http.routers.psf-stage-website-public'
        labels.update({
            router+'.rule':'Host(`staging.forumstrategic.com`) && PathPrefix(`/`)',router+'.entryPoints':'https',
            router+'.tls':'true',router+'.tls.certresolver':'letsencrypt',router+'.priority':'1000',
            router+'.service':'psf-stage-website-public',router+'.middlewares':'gzip-sse,psf-stage-website-noindex',
            'traefik.http.services.psf-stage-website-public.loadbalancer.server.port':'3001',
        })
        return labels

    def test_public_website_opens_only_the_declared_canonical_https_router(self):
        labels=self.public_website_labels()
        mode=self.host.staging_website_access(labels)
        self.assertEqual(mode,'public')
        self.assertFalse(self.host.private_gate(labels,'website'))
        public='traefik.http.routers.psf-stage-website-public'
        for patch in [
            {public+'.priority':'0'},
            {public+'.service':'another-service'},
            {'traefik.http.services.psf-stage-website-public.loadbalancer.server.port':'4000'},
            {'traefik.http.routers.https-canonical.priority':'1100'},
            {'psf.staging.website-access':''},
            {public+'.rule':'Host(`www.forumstrategic.com`)'},
            {public+'.rule':'Host(`staging.forumstrategic.com`) || Host(`other.invalid`)'},
            {public+'.middlewares':'gzip-sse'},
            {public+'.middlewares':'psf-stage-website-noindex,psf-stage-website-basic-auth'},
            {'traefik.http.routers.https-legacy.middlewares':'psf-stage-website-noindex'},
            {'traefik.http.routers.http-canonical.middlewares':''},
            {'traefik.http.routers.https-legacy.extra':'ignored','traefik.http.routers.unclassified.rule':'Host(`another.invalid`)'},
        ]: self.assertIsNone(self.host.staging_website_access(dict(labels,**patch)))
        private={key:value for key,value in labels.items() if key!='psf.staging.website-access' and not key.startswith(public+'.')}
        self.assertEqual(self.host.staging_website_access(private),'private')

    def test_public_website_requires_actual_noindex_and_workspace_authentication(self):
        noindex={'X-Robots-Tag':'noindex, nofollow, noarchive'}
        pages={
            '/':(200,noindex,b'PSF'),
            '/robots.txt':(200,noindex,b'User-Agent: *\nDisallow: /\n'),
            '/admin':(307,dict(noindex,Location='/sign-in?next=%2Fadmin'),b''),
            '/portal':(307,dict(noindex,Location='/sign-in?next=%2Fportal'),b''),
            '/api/v1/admin/overview':(401,noindex,b''),
        }
        self.assertTrue(self.host.public_staging_website_is_protected(pages.__getitem__))
        for path,result in [
            ('/',(401,noindex,b'')),
            ('/',(200,{},b'')),
            ('/robots.txt',(200,noindex,b'User-Agent: *\nAllow: /\n')),
            ('/admin',(200,noindex,b'')),
            ('/admin',(307,dict(noindex,Location='https://www.forumstrategic.com/sign-in'),b'')),
            ('/portal',(307,dict(noindex,Location='/'),b'')),
            ('/api/v1/admin/overview',(200,noindex,b'')),
        ]: self.assertFalse(self.host.public_staging_website_is_protected(dict(pages,**{path:result}).__getitem__))

    def test_application_environment_excludes_service_wide_secret_copies(self):
        good={'API_URL':'http://api:4000','REVALIDATE_SECRET':'website-only','PSF_STAGE_API_SESSION_SECRET':''}
        self.assertTrue(self.host.scoped_environment(good,'website'))
        self.assertTrue(self.host.scoped_environment(dict(good,PSF_STAGE_API_SESSION_SECRET='PSF_SCOPED'),'website'))
        self.assertFalse(self.host.scoped_environment(dict(good,PSF_STAGE_API_SESSION_SECRET='PSF_SCOPED_not_exact'),'website'))
        self.assertTrue(self.host.scoped_environment({'DATABASE_URL':'private','SESSION_SECRET':'api-only'},'api'))
        for key in ['PSF_STAGE_API_SESSION_SECRET','DATABASE_URL','SESSION_SECRET','RESEND_API_KEY','TURNSTILE_SECRET_KEY','OPS_HEALTH_TOKEN']:
            self.assertFalse(self.host.scoped_environment(dict(good,**{key:'private'}),'website'))

    def test_host_independently_rejects_nonstaging_plan_and_untrusted_ci_approval(self):
        self.assertIsNotNone(self.host)
        fixed=self.host.RESOURCES['staging']
        plan=dict(fixed,transport='coolify-service',environment='staging',repository=self.host.RESOURCES['repository'],sha='a'*40,branch='staging',archiveRows=421)
        plan['apps']=[dict(kind=k,uuid=fixed['apps'][k]['uuid'],url='https://staging.forumstrategic.com' if k=='website' else f'https://psf-{k}-test.103.73.102.156.sslip.io') for k in self.host.ORDER]
        self.host.validate_host_plan(plan)
        for patch in [{'environment':'production'},{'environmentId':1},{'serviceUuid':'ladkkcaxy1sopnxczr7fl9yv'},{'sha':'main'},{'branch':'main'},{'volumes':['psf-articles','psf-media']}]:
            with self.assertRaises(self.host.ReleaseError):self.host.validate_host_plan(dict(plan,**patch))
        manifest={'commit':plan['sha'],'bundle':{'sha256':'1'*64}}
        approval={'schemaVersion':1,'repository':self.host.RESOURCES['repository'],'environment':'staging','commit':plan['sha'],'workflow':'PSF CI','event':'push','conclusion':'success','runnerId':21,'executedJobs':6,'runId':123,'manifestDigest':self.host.digest(manifest)}
        self.host.validate_operator_approval(approval,plan['sha'],manifest)
        for patch in [{'runnerId':22},{'executedJobs':5},{'conclusion':'skipped'},{'commit':'b'*40},{'event':'pull_request'}]:
            with self.assertRaises(self.host.ReleaseError):self.host.validate_operator_approval(dict(approval,**patch),plan['sha'],manifest)
        with self.assertRaises(self.host.ReleaseError):self.host.validate_operator_approval(approval,plan['sha'],dict(manifest,bundle={'sha256':'2'*64}))

    def test_docker_receives_only_canonical_legacy_inventory_without_foreign_oci_tags(self):
        with tempfile.TemporaryDirectory() as td:
            source=Path(td)/'images.tar';manifest=self.make_bundle(source,oci=True)
            with tarfile.open(source,'a') as tar:
                for name,value in [('oci-layout',{'imageLayoutVersion':'1.0.0'}),('index.json',{'schemaVersion':2,'manifests':[{'annotations':{'io.containerd.image.name':'foreign/production:latest'}}]})]:
                    data=json.dumps(value).encode();info=tarfile.TarInfo(name);info.size=len(data);tar.addfile(info,io.BytesIO(data))
            manifest['bundle']['sha256']=self.host.file_digest(source)
            target=Path(td)/'load.tar';self.host.canonical_bundle(source,manifest,target)
            with tarfile.open(target) as tar:
                self.assertNotIn('index.json',tar.getnames());self.assertNotIn('oci-layout',tar.getnames())
                self.assertEqual(set(tar.getnames()),{'manifest.json',*[f'blobs/sha256/{v["id"][7:]}' for v in manifest['images'].values()]})
                self.assertEqual({tag for item in json.load(tar.extractfile('manifest.json')) for tag in item['RepoTags']},{v['reference'] for v in manifest['images'].values()})
            self.assertEqual(target.stat().st_mode&0o777,0o600)

    def make_indexed_bundle(self, path, defect=None):
        """Docker29: image ID is an OCI index digest, not its config digest."""
        blobs={};images={};entries=[];roots=[];revision='a'*40
        index_type='application/vnd.oci.image.index.v1+json'
        manifest_type='application/vnd.oci.image.manifest.v1+json'
        config_type='application/vnd.oci.image.config.v1+json'
        def blob(data,media):
            data=json.dumps(data,separators=(',',':')).encode() if isinstance(data,dict) else data
            digest='sha256:'+hashlib.sha256(data).hexdigest();blobs['blobs/sha256/'+digest[7:]]=data
            return {'mediaType':media,'digest':digest,'size':len(data)}
        for kind in ['api','portal','cms','website']:
            ref='psf-staging-release/'+kind+':'+revision
            raw=io.BytesIO()
            with tarfile.open(fileobj=raw,mode='w') as t:
                payload=b'0'*(2*1024**2) if defect=='bomb' and kind=='api' else kind.encode()
                info=tarfile.TarInfo('probe');info.size=len(payload);t.addfile(info,io.BytesIO(payload))
            raw=raw.getvalue();compressed=kind=='api' and defect in ['gzip','bomb','hidden_compression','zstd']
            payload=gzip.compress(raw) if compressed else raw
            media='application/vnd.oci.image.layer.v1.tar'+('+zstd' if defect=='zstd' and kind=='api' else '+gzip' if compressed and defect!='hidden_compression' else '')
            layer=blob(payload,media);diff='sha256:'+hashlib.sha256(raw).hexdigest()
            if defect=='diff_id' and kind=='api':diff='sha256:'+'0'*64
            config=blob({'architecture':'amd64','os':'windows' if defect=='platform' and kind=='api' else 'linux',
                'rootfs':{'type':'layers','diff_ids':[diff]},'config':{'Labels':{
                'org.opencontainers.image.revision':revision,'org.opencontainers.image.source':'https://github.com/yaseenayub97/ForumStrategic',
                'psf.environment':'staging','psf.service.kind':kind,'psf.allow-indexing':'false','psf.show-preview':'false'}}},config_type)
            runtime=blob({'schemaVersion':2,'mediaType':manifest_type,'config':config,'layers':[layer]},manifest_type)
            runtime['platform']={'architecture':'amd64','os':'linux'}
            if defect=='nested_name' and kind=='api':runtime['annotations']={'io.containerd.image.name':'foreign/image:latest'}
            if defect=='nested_alias' and kind=='api':runtime['Annotations']={'io.containerd.image.name':'foreign/image:latest'}
            empty=blob({},'application/vnd.oci.empty.v1+json');empty['data']='e30='
            attest=blob({'schemaVersion':2,'mediaType':manifest_type,'artifactType':'application/vnd.docker.attestation.manifest.v1+json','config':empty,
                'layers':[blob(b'{"statement":"provenance"}','application/vnd.in-toto+json')],
                'subject':{k:v for k,v in runtime.items() if k in ['mediaType','digest','size']}},manifest_type)
            attest.update(platform={'architecture':'unknown','os':'unknown'},annotations={
                'vnd.docker.reference.type':'attestation-manifest','vnd.docker.reference.digest':'sha256:'+'0'*64 if defect=='attestation' and kind=='api' else runtime['digest']})
            root=blob({'schemaVersion':2,'mediaType':index_type,'manifests':[runtime,attest]},index_type)
            images[kind]={'reference':ref,'id':root['digest']}
            root['annotations']={'io.containerd.image.name':'docker.io/'+ref,'org.opencontainers.image.ref.name':revision};roots.append(root)
            entries.append({'Config':'blobs/sha256/'+config['digest'][7:],'RepoTags':[ref], 'Layers':['blobs/sha256/'+layer['digest'][7:]]})
            if defect=='missing' and kind=='api':del blobs['blobs/sha256/'+layer['digest'][7:]]
            if defect=='corrupt' and kind=='api':blobs['blobs/sha256/'+config['digest'][7:]]+=b' '
        if defect=='foreign_root':roots.append(dict(roots[0],annotations={'io.containerd.image.name':'foreign/image:latest'}))
        if defect=='legacy_tag':entries[0]['RepoTags']=['foreign/image:latest']
        junk=blob(b'unreferenced foreign content','unused')
        with tarfile.open(path,'w') as tar:
            values={'manifest.json':json.dumps(entries).encode(),'oci-layout':b'{"imageLayoutVersion":"1.0.0"}',
                'index.json':json.dumps({'schemaVersion':2,'mediaType':index_type,'manifests':roots}).encode(),
                'repositories':b'{"foreign/image":{"latest":"untrusted"}}',**blobs}
            for name,data in values.items():
                info=tarfile.TarInfo(name);info.size=len(data);tar.addfile(info,io.BytesIO(data))
        return {'commit':revision,'images':images,'bundle':{'file':path.name,'sha256':self.host.file_digest(path)}},'blobs/sha256/'+junk['digest'][7:]

    def test_real_docker29_index_identity_survives_a_canonical_oci_archive(self):
        with tempfile.TemporaryDirectory() as td:
            source=Path(td)/'images.tar';manifest,junk=self.make_indexed_bundle(source);target=Path(td)/'load.tar'
            self.host.canonical_bundle(source,manifest,target)
            with tarfile.open(target) as tar:
                self.assertNotIn('manifest.json',tar.getnames());self.assertNotIn('repositories',tar.getnames());self.assertNotIn(junk,tar.getnames())
                roots=json.load(tar.extractfile('index.json'))['manifests']
                self.assertEqual({r['digest'] for r in roots},{i['id'] for i in manifest['images'].values()})
                self.assertEqual({r['annotations']['io.containerd.image.name'] for r in roots},{'docker.io/'+i['reference'] for i in manifest['images'].values()})
                for root in roots:
                    data=tar.extractfile('blobs/sha256/'+root['digest'][7:]).read();self.assertEqual('sha256:'+hashlib.sha256(data).hexdigest(),root['digest'])

    def test_indexed_oci_rejects_foreign_names_corruption_missing_blobs_and_wrong_platform(self):
        with tempfile.TemporaryDirectory() as td:
            for defect in ['foreign_root','nested_name','nested_alias','legacy_tag','corrupt','missing','platform','attestation','diff_id','hidden_compression','zstd']:
                source=Path(td)/'images.tar';manifest,_=self.make_indexed_bundle(source,defect)
                with self.subTest(defect=defect),self.assertRaises(self.host.ReleaseError):self.host.canonical_bundle(source,manifest,Path(td)/('load-'+defect+'.tar'))

    def test_gzip_layers_are_verified_and_expansion_is_bounded_before_import(self):
        with tempfile.TemporaryDirectory() as td:
            source=Path(td)/'images.tar';manifest,_=self.make_indexed_bundle(source,'gzip')
            self.host.canonical_bundle(source,manifest,Path(td)/'valid.tar')
            manifest,_=self.make_indexed_bundle(source,'bomb')
            with tarfile.open(source) as archive:self.assertLess(sum(m.size for m in archive),100000)
            limit=self.host.MAX_LAYER_BYTES
            try:
                self.host.MAX_LAYER_BYTES=100000
                with self.assertRaisesRegex(self.host.ReleaseError,'bundle_expanded_layer_limit'):self.host.canonical_bundle(source,manifest,Path(td)/'bomb.tar')
            finally:self.host.MAX_LAYER_BYTES=limit

    def test_hidden_outer_pax_metadata_is_bounded_before_stdlib_decoding(self):
        with tempfile.TemporaryDirectory() as td:
            source=Path(td)/'images.tar';manifest=self.make_bundle(source)
            with tarfile.open(source,'a') as archive:
                info=tarfile.TarInfo('unused');info.size=1;info.pax_headers={'unused.padding':'x'*(2*1024**2)}
                archive.addfile(info,io.BytesIO(b'x'))
            manifest['bundle']['sha256']=self.host.file_digest(source)
            with self.assertRaisesRegex(self.host.ReleaseError,'bundle_tar_metadata_limit'):self.host.canonical_bundle(source,manifest,Path(td)/'load.tar')

    def test_recovery_journal_is_private_atomic_and_retains_previous_state_on_failure(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'recovery.json';original={'phase':'checkpointed','previous':{'api':'original-image'},'events':[]}
            self.host.write_recovery(p,original)
            self.assertEqual(p.stat().st_mode&0o777,0o600)
            original['phase']='deploy_requested_api';original['events'].append({'kind':'api'})
            self.host.write_recovery(p,original)
            self.assertEqual(json.loads(p.read_text())['previous'],{'api':'original-image'})
            self.assertEqual(json.loads(p.read_text())['phase'],'deploy_requested_api')
            self.assertEqual([x.name for x in Path(td).iterdir()],['recovery.json'])

    def test_effective_mapped_values_preserve_dollar_signs_and_credentials(self):
        native={'compose':{'services':{'api':{'environment':{'SESSION_SECRET':'${PSF_STAGE_API_SESSION_SECRET}','SOURCE_COMMIT':'${PSF_STAGE_API_SOURCE_COMMIT}'}}}}}
        before={'Config':{'Env':['SESSION_SECRET=a$B${OTHER}$$end','SOURCE_COMMIT=old']}}
        after={'Config':{'Env':['SESSION_SECRET=a$B${OTHER}$$end','SOURCE_COMMIT=new','PSF_STAGE_API_SESSION_SECRET=']}}
        self.host.verify_effective_environment(native,before,after,'api')
        after['Config']['Env'][0]='SESSION_SECRET=a$$B$${OTHER}$$$$end'
        with self.assertRaises(self.host.ReleaseError):self.host.verify_effective_environment(native,before,after,'api')


if __name__ == '__main__':
    unittest.main()
