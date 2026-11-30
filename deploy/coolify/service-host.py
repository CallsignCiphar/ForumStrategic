#!/usr/bin/env python3
"""Fixed-resource root-operator transport; production needs separate owner authorization."""
import hashlib
import copy
import gzip
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import base64
import io
import tempfile
import tarfile
from urllib.parse import urlsplit

RESOURCES = json.loads((Path(__file__).parent/'service-resources.json').read_text())
ORDER = RESOURCES['order']
MIGRATION_CONTRACT=json.loads((Path(__file__).parent/'migration-contract.json').read_text())
MAX_BUNDLE_BYTES = 8*1024**3
MAX_LAYER_BYTES = 16*1024**3
SCOPE_REDACTED = 'PSF_SCOPED'


class ReleaseError(Exception):
    """Only bounded reason codes may leave the privileged transport."""


def require(condition, code):
    if not condition:
        raise ReleaseError(code)


class BoundedTarInfo(tarfile.TarInfo):
    """Tarfile consumes extension headers before yielding ordinary members."""
    def metadata_budget(self,archive):
        require(0<=self.size<=2*1024**2,'bundle_tar_metadata_limit')
        archive._psf_metadata_bytes=getattr(archive,'_psf_metadata_bytes',0)+self.size
        archive._psf_metadata_headers=getattr(archive,'_psf_metadata_headers',0)+1
        require(archive._psf_metadata_bytes<=64*1024**2 and archive._psf_metadata_headers<=128,'bundle_tar_metadata_limit')

    def _proc_pax(self,archive):
        self.metadata_budget(archive);return super()._proc_pax(archive)

    def _proc_gnulong(self,archive):
        self.metadata_budget(archive);return super()._proc_gnulong(archive)

    def _proc_sparse(self,*args):raise ReleaseError('bundle_unsafe_sparse_member')
    def _proc_gnusparse_00(self,*args):raise ReleaseError('bundle_unsafe_sparse_member')
    def _proc_gnusparse_01(self,*args):raise ReleaseError('bundle_unsafe_sparse_member')
    def _proc_gnusparse_10(self,*args):raise ReleaseError('bundle_unsafe_sparse_member')


def read_private_json(path, base, owner_uid):
    """CLI callers always use uid0; the generic helper also tests real owner files."""
    path, base = Path(path), Path(base)
    try:
        resolved_base, resolved = base.resolve(strict=True), path.resolve(strict=True)
        relative=path.absolute().relative_to(base.absolute())
        require(not path.is_symlink() and resolved_base/relative==resolved, 'private_file_symlink')
        require(os.path.commonpath([str(resolved_base),str(resolved)])==str(resolved_base), 'private_file_scope')
        parent=base.stat()
        require(parent.st_uid==owner_uid and not parent.st_mode&0o077, 'private_directory_permissions')
        fd=os.open(path,os.O_RDONLY|getattr(os,'O_NOFOLLOW',0))
        with os.fdopen(fd,'rb') as source:
            info=os.fstat(source.fileno())
            require(stat.S_ISREG(info.st_mode) and info.st_uid==owner_uid and not info.st_mode&0o077, 'private_file_permissions')
            require(info.st_size<=1024**2, 'private_json_too_large')
            result=json.load(source)
        require(isinstance(result,dict), 'private_json_object_required')
        return result
    except ReleaseError:
        raise
    except (OSError,ValueError,TypeError):
        raise ReleaseError('private_file_unavailable') from None


def file_digest(path):
    digest=hashlib.sha256()
    with Path(path).open('rb') as source:
        for chunk in iter(lambda:source.read(1024**2),b''):
            digest.update(chunk)
    return digest.hexdigest()


def private_blob_digest(path,base,owner_uid):
    path=Path(path);base=Path(base)
    try:
        resolved=path.resolve(strict=True);relative=path.absolute().relative_to(base.absolute());parent=base.stat()
        require(not path.is_symlink() and base.resolve(strict=True)/relative==resolved and parent.st_uid==owner_uid and not parent.st_mode&0o077,'private_checkpoint_scope')
        fd=os.open(path,os.O_RDONLY|getattr(os,'O_NOFOLLOW',0))
        with os.fdopen(fd,'rb') as source:
            before=os.fstat(source.fileno());require(stat.S_ISREG(before.st_mode) and before.st_uid==owner_uid and not before.st_mode&0o077 and 0<before.st_size<=MAX_BUNDLE_BYTES,'private_checkpoint_permissions')
            sha=hashlib.sha256()
            for chunk in iter(lambda:source.read(1024**2),b''):sha.update(chunk)
            after=os.fstat(source.fileno());require((before.st_ino,before.st_size,before.st_mtime_ns)==(after.st_ino,after.st_size,after.st_mtime_ns),'checkpoint_changed_during_verification')
        return sha.hexdigest()
    except ReleaseError:raise
    except (OSError,ValueError):raise ReleaseError('private_checkpoint_unavailable') from None


def decode_bundle_json(data):
    def unique(pairs):
        keys=[key.casefold() for key,_ in pairs]
        require(len(keys)==len(set(keys)),'bundle_duplicate_json_key')
        return dict(pairs)
    return json.loads(data,object_pairs_hook=unique)


def validate_bundle_labels(data,kind,commit,environment='staging'):
    require(environment in ('staging','production'),'bundle_environment_required')
    try:
        config=decode_bundle_json(data);labels=config['config']['Labels']
        require(isinstance(labels,dict),'bundle_image_labels')
    except (ValueError,KeyError,TypeError):
        raise ReleaseError('bundle_image_labels') from None
    for key,value in {
        'org.opencontainers.image.revision':commit,
        'org.opencontainers.image.source':'https://github.com/'+RESOURCES['repository'],
        'psf.environment':environment,'psf.service.kind':kind,
        'psf.allow-indexing':'false','psf.show-preview':'false',
    }.items():require(labels.get(key)==value,'bundle_label_'+key.replace('.','_'))
    return config


def validate_indexed_inventory(index,blobs,metadata,entries,manifest):
    """Bind Docker29 index IDs to a complete local, nameless descendant graph."""
    index_type='application/vnd.oci.image.index.v1+json'
    manifest_type='application/vnd.oci.image.manifest.v1+json'
    config_type='application/vnd.oci.image.config.v1+json'
    name_keys={'io.containerd.image.name','org.opencontainers.image.ref.name'}
    required=set();roots=[];seen=set();layer_diffs={}
    def unnamed(value):
        if isinstance(value,dict):
            annotations=value.get('annotations',{})
            require(isinstance(annotations,dict) and not name_keys.intersection(annotations),'bundle_oci_nested_name')
            require('urls' not in value,'bundle_oci_external_content')
            for child in value.values():unnamed(child)
        elif isinstance(value,list):
            for child in value:unnamed(child)
    def ref(desc,media):
        require(isinstance(desc,dict) and desc.get('mediaType') in media,'bundle_oci_descriptor')
        require(set(desc)<= {'mediaType','digest','size','platform','annotations','data'},'bundle_oci_descriptor_fields')
        require(isinstance(desc.get('digest'),str) and re.fullmatch(r'sha256:[a-f0-9]{64}',desc['digest']),'bundle_oci_digest')
        name='blobs/sha256/'+desc['digest'][7:]
        require(name in blobs and type(desc.get('size')) is int and desc['size']==blobs[name],'bundle_oci_missing_content')
        if 'data' in desc:
            inline=desc['data'];require(isinstance(inline,str) and len(inline)<=2*1024**2 and name in metadata,'bundle_oci_inline_content')
            try:decoded=base64.b64decode(inline,validate=True)
            except ValueError:raise ReleaseError('bundle_oci_inline_content') from None
            require(decoded==metadata[name],'bundle_oci_inline_content')
        require('urls' not in desc,'bundle_oci_external_content');required.add(name);return name
    def obj(name):
        require(name in metadata,'bundle_oci_metadata_limit')
        try:value=decode_bundle_json(metadata[name])
        except ValueError:raise ReleaseError('bundle_oci_json') from None
        require(isinstance(value,dict),'bundle_oci_json');return value
    def image_manifest(desc,attestation=False):
        name=ref(desc,{manifest_type});value=obj(name);unnamed(value)
        allowed={'schemaVersion','mediaType','config','layers','annotations'}|({'artifactType','subject'} if attestation else set())
        require(set(value)<=allowed,'bundle_oci_manifest_fields')
        require(value.get('schemaVersion')==2 and value.get('mediaType')==manifest_type,'bundle_oci_manifest')
        require(isinstance(value.get('layers'),list) and len(value['layers'])<=256,'bundle_oci_layers')
        return value
    require(isinstance(index,dict) and index.get('schemaVersion')==2 and index.get('mediaType')==index_type,'bundle_oci_index')
    require(set(index)<= {'schemaVersion','mediaType','manifests'},'bundle_oci_index_fields')
    require(isinstance(index.get('manifests'),list) and len(index['manifests'])==4,'bundle_oci_root_count')
    expected={'docker.io/'+v['reference']:(k,v) for k,v in manifest['images'].items()}
    compat={e['RepoTags'][0]:e for e in entries}
    for desc in index['manifests']:
        require(isinstance(desc,dict) and isinstance(desc.get('annotations'),dict),'bundle_oci_root_name')
        annotations=desc['annotations'];name=annotations.get('io.containerd.image.name')
        require(name in expected and name not in seen and set(annotations)==name_keys and annotations['org.opencontainers.image.ref.name']==manifest['commit'],'bundle_oci_root_name');seen.add(name)
        kind,want=expected[name];require(desc.get('digest')==want['id'],'bundle_oci_root_digest')
        root_name=ref(desc,{index_type});root=obj(root_name);unnamed(root)
        require(set(root)<= {'schemaVersion','mediaType','manifests','annotations'},'bundle_oci_image_index_fields')
        require(root.get('schemaVersion')==2 and root.get('mediaType')==index_type,'bundle_oci_image_index')
        children=root.get('manifests');require(isinstance(children,list) and 1<=len(children)<=2 and all(isinstance(c,dict) for c in children),'bundle_oci_platforms')
        runtime=[c for c in children if c.get('platform')=={'architecture':'amd64','os':'linux'}]
        require(len(runtime)==1,'bundle_oci_platform');runtime=runtime[0];image=image_manifest(runtime)
        config_name=ref(image.get('config'),{config_type});config=validate_bundle_labels(metadata.get(config_name,b''),kind,manifest['commit'],manifest.get('environment','staging'))
        require(config.get('architecture')=='amd64' and config.get('os')=='linux','bundle_oci_config_platform')
        rootfs=config.get('rootfs',{});diffs=rootfs.get('diff_ids') if isinstance(rootfs,dict) else None
        require(isinstance(rootfs,dict) and rootfs.get('type')=='layers' and isinstance(diffs,list) and len(diffs)==len(image['layers']) and all(isinstance(d,str) and re.fullmatch(r'sha256:[a-f0-9]{64}',d) for d in diffs),'bundle_oci_rootfs')
        layers=[ref(d,{'application/vnd.oci.image.layer.v1.tar','application/vnd.oci.image.layer.v1.tar+gzip','application/vnd.oci.image.layer.v1.tar+zstd','application/vnd.docker.image.rootfs.diff.tar.gzip'}) for d in image['layers']]
        for layer,diff,descriptor in zip(layers,diffs,image['layers']):
            layer_expectation={'diffId':diff,'mediaType':descriptor['mediaType']}
            require(layer not in layer_diffs or layer_diffs[layer]==layer_expectation,'bundle_oci_layer_conflict');layer_diffs[layer]=layer_expectation
        require(compat[want['reference']]['Config']==config_name and compat[want['reference']]['Layers']==layers,'bundle_oci_legacy_mismatch')
        for child in children:
            if child is runtime:continue
            require(child.get('platform')=={'architecture':'unknown','os':'unknown'} and child.get('annotations')=={'vnd.docker.reference.type':'attestation-manifest','vnd.docker.reference.digest':runtime['digest']},'bundle_oci_attestation')
            attestation=image_manifest(child,attestation=True)
            require('artifactType' not in attestation or attestation['artifactType']=='application/vnd.docker.attestation.manifest.v1+json','bundle_oci_attestation_type')
            if 'subject' in attestation:
                subject=attestation['subject'];ref(subject,{manifest_type});require(subject['digest']==runtime['digest'] and subject['size']==runtime['size'],'bundle_oci_attestation_subject')
            require(obj(ref(attestation.get('config'),{config_type,'application/vnd.oci.empty.v1+json'}))=={},'bundle_oci_attestation_config')
            for layer in attestation['layers']:ref(layer,{'application/vnd.in-toto+json'})
        roots.append({'mediaType':index_type,'digest':want['id'],'size':blobs[root_name],'annotations':{'io.containerd.image.name':name,'org.opencontainers.image.ref.name':manifest['commit']}})
    require(seen==set(expected),'bundle_oci_image_inventory')
    return {'ociIndex':{'schemaVersion':2,'mediaType':index_type,'manifests':roots},'required':required,'layerDiffs':layer_diffs}


def validate_layer_content(path,layers):
    """Bound decompression, tar metadata and sparse expansion without extracting."""
    if not layers:return
    expanded=headers=0;seen=set()
    compressed_magic=(b'\x1f\x8b',b'\x28\xb5\x2f\xfd',b'BZh',b'\xfd7zXZ\x00')
    try:
        with tarfile.open(path,'r|*',tarinfo=BoundedTarInfo) as archive:
            for member in archive:
                if member.name not in layers:continue
                require(member.name not in seen,'bundle_duplicate_layer');seen.add(member.name)
                expected=layers[member.name];source=archive.extractfile(member);magic=source.peek(6)[:6];media=expected['mediaType']
                gz=media in ['application/vnd.oci.image.layer.v1.tar+gzip','application/vnd.docker.image.rootfs.diff.tar.gzip'] or media=='auto' and magic.startswith(b'\x1f\x8b')
                require(gz or media in ['auto','application/vnd.oci.image.layer.v1.tar'],'bundle_layer_compression')
                require(magic.startswith(b'\x1f\x8b') if gz else not magic.startswith(compressed_magic),'bundle_layer_compression')
                stream=gzip.GzipFile(fileobj=source) if gz else source;hashed=hashlib.sha256()
                def read(size):
                    nonlocal expanded
                    require(0<=size<=1024**2,'bundle_layer_read_limit')
                    data=stream.read(size);expanded+=len(data)
                    require(expanded<=MAX_LAYER_BYTES,'bundle_expanded_layer_limit');hashed.update(data);return data
                def exact(size):
                    data=read(size);require(len(data)==size,'bundle_layer_truncated');return data
                def skip(size):
                    while size:
                        amount=min(size,1024**2);exact(amount);size-=amount
                while True:
                    header=read(512)
                    if not header:break
                    require(len(header)==512,'bundle_layer_tar_header')
                    if header==b'\0'*512:
                        while True:
                            padding=read(1024**2)
                            if not padding:break
                            require(not padding.strip(b'\0'),'bundle_layer_trailing_content')
                        break
                    headers+=1;require(headers<=1000000,'bundle_layer_file_count')
                    info=tarfile.TarInfo.frombuf(header,'utf-8','surrogateescape')
                    require(info.type!=b'S','bundle_layer_sparse')
                    require(0<=info.size<=MAX_LAYER_BYTES-expanded,'bundle_expanded_layer_limit')
                    if info.type in [b'x',b'g',b'L',b'K']:
                        require(info.size<=1024**2,'bundle_layer_tar_metadata_limit');payload=exact(info.size)
                        if info.type in [b'x',b'g']:
                            position=0
                            while position<len(payload):
                                space=payload.find(b' ',position);require(space>position and payload[position:space].isdigit(),'bundle_layer_pax')
                                length=int(payload[position:space]);require(0<length<=len(payload)-position,'bundle_layer_pax')
                                record=payload[space+1:position+length];require(record.endswith(b'\n') and b'=' in record,'bundle_layer_pax')
                                key,value=record[:-1].split(b'=',1);key=key.lower()
                                require(key!=b'size' and not key.startswith(b'gnu.sparse') and key!=b'schily.realsize' and not(key==b'schily.filetype' and value.lower()==b'sparse'),'bundle_layer_sparse_or_size_override')
                                position+=length
                        skip((-info.size)%512)
                    else:skip((info.size+511)//512*512)
                require('sha256:'+hashed.hexdigest()==expected['diffId'],'bundle_layer_diff_digest')
                stream.close()
        require(seen==set(layers),'bundle_missing_layer_content')
    except ReleaseError:raise
    except (OSError,EOFError,ValueError,tarfile.TarError):raise ReleaseError('bundle_layer_invalid') from None


def validate_image_bundle(path, manifest):
    """Inspect rather than extract; reject foreign tags/configs before Docker load."""
    path=Path(path)
    require(path.is_file() and not path.is_symlink() and path.name in ['images.tar','images.tar.gz'], 'bundle_path_required')
    require(0<path.stat().st_size<=MAX_BUNDLE_BYTES, 'bundle_size')
    require(file_digest(path)==manifest['bundle']['sha256'], 'bundle_checksum')
    configs={}
    config_names={name for image in manifest['images'].values() for name in [image['id'][7:]+'.json','blobs/sha256/'+image['id'][7:]]}
    entries=None;index=None;blobs={};member_names=set()
    total=count=metadata_bytes=0
    try:
        with tarfile.open(path,'r|*',tarinfo=BoundedTarInfo) as archive:
            for member in archive:
                count+=1;total+=member.size
                require(count<=10000 and total<=MAX_LAYER_BYTES, 'bundle_archive_limit')
                require(member.isfile() or member.isdir(), 'bundle_unsafe_member')
                require(not member.name.startswith('/') and '..' not in Path(member.name).parts, 'bundle_unsafe_path')
                require(member.name not in member_names,'bundle_duplicate_member');member_names.add(member.name)
                is_blob=bool(re.fullmatch(r'blobs/sha256/[a-f0-9]{64}',member.name)) and member.isfile()
                if is_blob:
                    source=archive.extractfile(member);hashed=hashlib.sha256();small=[]
                    for chunk in iter(lambda:source.read(1024**2),b''):
                        hashed.update(chunk)
                        if member.size<=2*1024**2:small.append(chunk)
                    require(hashed.hexdigest()==member.name.rsplit('/',1)[1],'bundle_blob_digest');blobs[member.name]=member.size
                    if member.size<=2*1024**2:
                        metadata_bytes+=member.size;require(metadata_bytes<=64*1024**2,'bundle_metadata_total_limit');configs[member.name]=b''.join(small)
                elif member.name in ['manifest.json','index.json'] or member.name in config_names:
                    require(member.size<=2*1024**2, 'bundle_metadata_limit')
                    metadata_bytes+=member.size;require(metadata_bytes<=64*1024**2,'bundle_metadata_total_limit')
                    data=archive.extractfile(member).read()
                    if member.name=='manifest.json':
                        require(entries is None, 'bundle_duplicate_manifest')
                        entries=decode_bundle_json(data)
                    elif member.name=='index.json':index=decode_bundle_json(data)
                    else:
                        require(member.name not in configs, 'bundle_duplicate_config')
                        configs[member.name]=data
    except ReleaseError:
        raise
    except (OSError,ValueError,tarfile.TarError):
        raise ReleaseError('bundle_archive_invalid') from None
    require(isinstance(entries,list) and len(entries)==4, 'bundle_image_count')
    expected={value['reference']:(kind,value) for kind,value in manifest['images'].items()}
    seen=set()
    legacy=True;legacy_layers={}
    for entry in entries:
        require(isinstance(entry,dict),'bundle_manifest_entry')
        tags=entry.get('RepoTags')
        require(isinstance(tags,list) and len(tags)==1 and tags[0] in expected and tags[0] not in seen, 'bundle_foreign_image')
        seen.add(tags[0]);kind,want=expected[tags[0]]
        layers=entry.get('Layers')
        require(isinstance(layers,list) and len(layers)<=256 and all(isinstance(name,str) and re.fullmatch(r'(?:[a-f0-9]{64}/layer\.tar|blobs/sha256/[a-f0-9]{64})',name) for name in layers),'bundle_layer_inventory')
        data=configs.get(entry.get('Config'))
        if data is None or 'sha256:'+hashlib.sha256(data).hexdigest()!=want['id']:legacy=False
        else:
            config=validate_bundle_labels(data,kind,manifest['commit'],manifest.get('environment','staging'))
            if layers:
                rootfs=config.get('rootfs',{});diffs=rootfs.get('diff_ids') if isinstance(rootfs,dict) else None
                require(isinstance(diffs,list) and len(diffs)==len(layers) and all(isinstance(d,str) and re.fullmatch(r'sha256:[a-f0-9]{64}',d) for d in diffs),'bundle_legacy_rootfs')
                for layer,diff in zip(layers,diffs):
                    value={'diffId':diff,'mediaType':'auto'};require(layer not in legacy_layers or legacy_layers[layer]==value,'bundle_legacy_layer_conflict');legacy_layers[layer]=value
    require(seen==set(expected), 'bundle_image_inventory')
    if not legacy:return validate_indexed_inventory(index,blobs,configs,entries,manifest)
    return {'legacyEntries':entries,'layerDiffs':legacy_layers}


def canonical_bundle(path,manifest,target):
    """Docker sees one canonical validated representation, never extra names/graphs."""
    inventory=validate_image_bundle(path,manifest)
    validate_layer_content(path,inventory['layerDiffs'])
    if 'ociIndex' in inventory:
        required=inventory['required'];headers={'oci-layout':{'imageLayoutVersion':'1.0.0'},'index.json':inventory['ociIndex']}
    else:
        entries=inventory['legacyEntries'];required={entry['Config'] for entry in entries}|{name for entry in entries for name in entry['Layers']};headers={'manifest.json':entries}
    target=Path(target);fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL|getattr(os,'O_NOFOLLOW',0),0o600)
    try:
        with os.fdopen(fd,'wb') as output,tarfile.open(fileobj=output,mode='w') as canonical:
            for name,value in headers.items():
                data=json.dumps(value,separators=(',',':')).encode();info=tarfile.TarInfo(name);info.size=len(data);info.mode=0o444;canonical.addfile(info,io.BytesIO(data))
            seen=set()
            with tarfile.open(path,'r|*',tarinfo=BoundedTarInfo) as source:
                for member in source:
                    if member.name not in required:continue
                    require(member.isfile() and member.name not in seen,'bundle_duplicate_required_member')
                    seen.add(member.name)
                    # Drop all candidate PAX attributes, ownership, links and OCI indexes.
                    info=tarfile.TarInfo(member.name);info.size=member.size;info.mode=0o444
                    canonical.addfile(info,source.extractfile(member))
            require(seen==required,'bundle_missing_required_member')
        return file_digest(target)
    except BaseException:
        target.unlink(missing_ok=True);raise


def validate_deploy_payload(payload, commit):
    require(isinstance(payload,dict) and set(payload)=={'kind','commit','imageId','expectedConfigurationDigest'}, 'deploy_payload_fields')
    require(payload['kind'] in ORDER, 'deploy_application_required')
    require(re.fullmatch(r'[a-f0-9]{40}',payload['commit'] or '') and payload['commit']==commit, 'deploy_exact_source_required')
    require(re.fullmatch(r'sha256:[a-f0-9]{64}',payload['imageId'] or ''), 'deploy_image_id_required')
    require(re.fullmatch(r'[a-f0-9]{64}',payload['expectedConfigurationDigest'] or ''), 'deploy_configuration_guard_required')


def validate_host_plan(plan):
    environment=plan.get('environment')
    require(environment in ('staging','production'),'host_environment_required')
    fixed=RESOURCES[environment]
    require(plan.get('transport')=='coolify-service' and plan.get('branch')==('main' if environment=='production' else 'staging'), 'host_branch_environment_mismatch')
    require(plan.get('repository')==RESOURCES['repository'] and re.fullmatch(r'[a-f0-9]{40}',plan.get('sha','')), 'host_exact_source_required')
    for key in ['host','serverId','environmentId','serviceUuid','database','databaseResourceUuid','volumes']:
        require(plan.get(key)==fixed[key], 'host_resource_mismatch_'+key)
    require(plan.get('archiveRows')==421, 'host_archive_baseline')
    apps=plan.get('apps')
    require(isinstance(apps,list) and len(apps)==4 and [a.get('kind') for a in apps]==ORDER, 'host_application_inventory')
    for app in apps:
        kind=app['kind'];u=urlsplit(app.get('url',''))
        allowed=['https://'+{'api':'api','portal':'portal','cms':'cms','website':'www'}[kind]+'.forumstrategic.com'] if environment=='production' else ['https://staging.forumstrategic.com'] if kind=='website' else [f'https://psf-{kind}-test.103.73.102.{last}.sslip.io' for last in [156,158]]
        require(app.get('uuid')==fixed['apps'][kind]['uuid'] and app.get('url') in allowed and u.scheme=='https' and not u.username and not u.password, 'host_application_mismatch_'+kind)
    return plan


def validate_operator_approval(approval, commit, manifest):
    expected={'schemaVersion':1,'repository':RESOURCES['repository'],'environment':manifest.get('environment','staging'),'commit':commit,'workflow':'PSF CI','event':'push','conclusion':'success','runnerId':21,'executedJobs':6}
    require(all(approval.get(k)==v for k,v in expected.items()), 'host_current_ci_approval_required')
    require(type(approval.get('runId')) is int and approval['runId']>0, 'host_ci_run_required')
    require(approval.get('manifestDigest')==digest(manifest),'host_approved_artifact_required')
    if manifest.get('environment')=='production':require(approval.get('branch')=='main','production_main_ci_required')
    return approval


def command(args, *, input=None, timeout=90):
    try:
        result=subprocess.run(args,input=input,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,check=False)
        require(result.returncode==0,'host_command_failed')
        return result.stdout
    except (OSError,subprocess.TimeoutExpired):
        raise ReleaseError('host_command_unavailable') from None


def native(request,environment='staging'):
    require(environment in ('staging','production'),'native_environment_required')
    request=dict(request,environment=environment)
    source=(Path(__file__).parent/'service-native.php').read_text().removeprefix('<?php')
    encoded=base64.b64encode(json.dumps(request).encode()).decode()
    source+='\ntry { psf_guard(PSF_SCOPED_ENV_VALUE==='+json.dumps(SCOPE_REDACTED)+',"scope_contract_mismatch"); echo "PSF_RESULT:".json_encode(psf_service_rpc(json_decode(base64_decode("'+encoded+'"),true,512,JSON_THROW_ON_ERROR)),JSON_THROW_ON_ERROR); } catch (Throwable $e) { echo "PSF_ERROR:".(preg_match("/^[a-z_]+$/D",$e->getMessage())?$e->getMessage():"native_operation_failed"); }'
    output=command(['docker','exec','-i','coolify','php','artisan','tinker','--execute','eval(stream_get_contents(STDIN));'],input=source.encode()).decode()
    require('PSF_RESULT:' in output,'native_request_failed')
    try:return json.loads(output.split('PSF_RESULT:',1)[1])
    except ValueError:raise ReleaseError('native_response_invalid') from None


def assert_native_idle(plan):
    result=native({'action':'active'},plan['environment'])
    require(isinstance(result,dict) and isinstance(result.get('activities'),list),'native_work_inventory_required')
    require(len(result['activities'])==0,'native_work_still_active')


def inspect(names):
    return json.loads(command(['docker','inspect',*names]))


def digest(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()


def write_recovery(path,value):
    """A killed operator still leaves the last durable pre-mutation state."""
    path=Path(path);fd,name=tempfile.mkstemp(prefix='.recovery-',dir=path.parent)
    try:
        os.fchmod(fd,0o600)
        with os.fdopen(fd,'w') as output:
            json.dump(value,output,separators=(',',':'));output.flush();os.fsync(output.fileno())
        os.replace(name,path)
        directory=os.open(path.parent,os.O_RDONLY)
        try:os.fsync(directory)
        finally:os.close(directory)
    finally:
        if os.path.exists(name):os.unlink(name)


def env(container):
    return dict(row.split('=',1) for row in container['Config']['Env'])


def database_rows(service,database,sql):
    return command(['docker','exec','postgres-'+service,'psql','-U','postgres','-d',database,'-XAt','-v','ON_ERROR_STOP=1','-c',sql]).decode().strip()


def http(url):
    from urllib.request import urlopen
    try:
        with urlopen(url,timeout=20) as response:return response.status,dict(response.headers),response.read()
    except Exception:raise ReleaseError('host_http_failed') from None


def private_gate(labels,kind):
    prefix='traefik.http.middlewares.psf-stage-'+kind+'-'
    auth='psf-stage-'+kind+'-basic-auth';noindex='psf-stage-'+kind+'-noindex'
    if labels.get(prefix+'basic-auth.basicauth.usersfile')!='/traefik/psf-staging-auth/'+kind+'.htpasswd' or labels.get(prefix+'basic-auth.basicauth.removeheader')!='true':return False
    if not re.search(r'\bnoindex\b',labels.get(prefix+'noindex.headers.customresponseheaders.X-Robots-Tag','')):return False
    routers=[k[:-5] for k in labels if k.startswith('traefik.http.routers.') and k.endswith('.rule')]
    tls=[r for r in routers if labels.get(r+'.tls')=='true' or labels.get(r+'.tls.certresolver') or '.https-' in r]
    return bool(tls) and all({auth,noindex}.issubset(set(labels.get(r+'.middlewares','').split(','))) for r in tls)


STAGING_WEBSITE_HOST='staging.forumstrategic.com'
STAGING_WEBSITE_ORIGIN='https://'+STAGING_WEBSITE_HOST
STAGING_WEBSITE_LEGACY_HOSTS={
    'psf-website-test.103.73.102.156.sslip.io',
    'psf-website-test.103.73.102.158.sslip.io',
}


STAGING_PUBLIC_ROUTER='psf-stage-website-public'


def staging_public_route_labels():
    router='traefik.http.routers.'+STAGING_PUBLIC_ROUTER
    return {
        'psf.staging.website-access':'public',
        router+'.rule':'Host(`'+STAGING_WEBSITE_HOST+'`) && PathPrefix(`/`)',
        router+'.entryPoints':'https',
        router+'.tls':'true',
        router+'.tls.certresolver':'letsencrypt',
        router+'.priority':'1000',
        router+'.service':STAGING_PUBLIC_ROUTER,
        router+'.middlewares':'gzip-sse,psf-stage-website-noindex',
        'traefik.http.services.'+STAGING_PUBLIC_ROUTER+'.loadbalancer.server.port':'3001',
    }


def staging_website_access(labels):
    """Public access must be explicit and limited to the canonical TLS router."""
    mode=labels.get('psf.staging.website-access')
    if mode is None:
        return 'private' if private_gate(labels,'website') else None
    if mode!='public' or any(labels.get(key)!=value for key,value in staging_public_route_labels().items()):
        return None
    auth='psf-stage-website-basic-auth';noindex='psf-stage-website-noindex'
    prefix='traefik.http.middlewares.'
    if labels.get(prefix+auth+'.basicauth.usersfile')!='/traefik/psf-staging-auth/website.htpasswd':
        return None
    if labels.get(prefix+auth+'.basicauth.removeheader')!='true':
        return None
    if not re.search(r'\bnoindex\b',labels.get(prefix+noindex+'.headers.customresponseheaders.X-Robots-Tag','')):
        return None
    public_router='traefik.http.routers.'+STAGING_PUBLIC_ROUTER
    for key,rule in labels.items():
        if not key.startswith('traefik.http.routers.') or not key.endswith('.rule'):
            continue
        router=key[:-5]
        if router==public_router:
            continue
        match=re.fullmatch(r'Host\(`([a-z0-9.-]+)`\)(?: && PathPrefix\(`/`\))?',rule)
        if not match:
            return None
        host=match[1]
        if host!=STAGING_WEBSITE_HOST and host not in STAGING_WEBSITE_LEGACY_HOSTS:
            return None
        middleware=set(labels.get(router+'.middlewares','').split(','))
        entry=labels.get(router+'.entryPoints')
        if entry=='http' and not labels.get(router+'.tls') and middleware=={'redirect-to-https'}:
            continue
        if entry!='https' or labels.get(router+'.tls')!='true':
            return None
        priority=labels.get(router+'.priority','0')
        if not re.fullmatch(r'[0-9]{1,3}',priority) or not {auth,noindex}.issubset(middleware):
            return None
    return 'public'


def public_staging_response(path):
    from urllib.error import HTTPError
    from urllib.request import HTTPRedirectHandler, build_opener

    class ObserveRedirect(HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None

    try:
        with build_opener(ObserveRedirect()).open(STAGING_WEBSITE_ORIGIN+path,timeout=20) as response:
            return response.status,dict(response.headers),response.read(16384) if path=='/robots.txt' else b''
    except HTTPError as response:
        with response:
            return response.code,dict(response.headers),b''
    except OSError:
        raise ReleaseError('host_public_staging_http_failed') from None


def public_staging_website_is_protected(request=public_staging_response):
    from urllib.parse import urljoin, urlsplit
    for path,statuses in (
        ('/',{200}),('/robots.txt',{200}),('/admin',{302,303,307,308}),
        ('/portal',{302,303,307,308}),('/api/v1/admin/overview',{401,403}),
    ):
        status,headers,body=request(path)
        headers={k.lower():v for k,v in headers.items()}
        if status not in statuses or not re.search(r'\bnoindex\b',headers.get('x-robots-tag','')):
            return False
        if path=='/robots.txt' and not re.search(rb'^Disallow:[ \t]*/[ \t]*\r?$',body,re.I|re.M):
            return False
        if path in ('/admin','/portal'):
            redirect=urlsplit(urljoin(STAGING_WEBSITE_ORIGIN,headers.get('location','')))
            if (redirect.scheme,redirect.netloc,redirect.path)!=('https',STAGING_WEBSITE_HOST,'/sign-in'):
                return False
    return True

def scoped_environment(values,kind,environment='staging'):
    if any(value not in ('',None,SCOPE_REDACTED) for key,value in values.items() if key.startswith('PSF_')):return False
    api_only=['DATABASE_URL','DATABASE_OWNER_URL','SESSION_SECRET','OPS_HEALTH_TOKEN','RESEND_API_KEY','RESEND_WEBHOOK_SECRET','TURNSTILE_SECRET_KEY']
    return kind=='api' or not any(values.get(key) for key in api_only)


def verify_effective_environment(native_before,runtime_before,runtime_after,kind):
    before=env(runtime_before);after=env(runtime_after)
    for key in native_before['compose']['services'][kind].get('environment',{}):
        if key=='SOURCE_COMMIT' or key.startswith('PSF_'):continue
        require(before.get(key)==after.get(key),'effective_environment_changed_'+kind)


def schema_fingerprint(dump,ledger):
    stable=b'\n'.join(line for line in dump.splitlines() if not re.match(rb'^\\(?:un)?restrict(?: |$)',line))
    return digest({'schema':stable.decode(),'ledger':ledger})


def effective_launch_mode(row,values):
    mode=values.get('INITIAL_LAUNCH_MODE','open') if row=='__absent__' else row
    require(mode in ('open','coming_soon'),'launch_configuration_invalid')
    return mode


# These live bookkeeping/measurement tables may advance during a rollout.
# Rebuildable search projections refresh every five minutes; authoritative source
# publications, profiles and taxonomy remain in the protected projection.
# All other existing public tables and columns are fingerprinted, including private
# manuscripts/files, identity/security records, editorial/CMS and card data.
VOLATILE_TABLES=['public_search_state','public_search_documents','public_search_terms','audit_log','security_audit_buckets','background_jobs','rate_limits','email_outbox','post_presence','workspace_views','analytics_events','analytics_receipts','analytics_sessions','analytics_views','analytics_read_locks','ad_daily_stats','item_read_counts','daily_page_stats','daily_item_stats','daily_geo_stats','hourly_traffic','analytics_daily_totals','id_card_scans','id_card_scan_days']


def business_state(service,database,projection=None):
    if projection is None:
        excluded=','.join("'"+name+"'" for name in VOLATILE_TABLES)
        sql="select coalesce(jsonb_object_agg(table_name,columns),'{}'::jsonb)::text from (select table_name,jsonb_agg(column_name order by ordinal_position) columns from information_schema.columns where table_schema='public' and not (table_name='sessions' and column_name in ('last_seen_at','idle_expires_at')) and table_name not in ("+excluded+") group by table_name) t"
        projection=json.loads(database_rows(service,database,sql))
    require(isinstance(projection,dict) and {'users','user_roles','id_cards','posts'}.issubset(projection) and len(projection)<=200,'business_projection_tables')
    queries=[]
    for table,columns in sorted(projection.items()):
        require(re.fullmatch('[a-z_][a-z0-9_]{0,62}',table) and table not in VOLATILE_TABLES,'business_projection_table')
        require(isinstance(columns,list) and columns and len(columns)<=300 and len(set(columns))==len(columns) and all(isinstance(c,str) and re.fullmatch('[a-z_][a-z0-9_]{0,62}',c) for c in columns),'business_projection_columns')
        selected=','.join('"'+c+'"' for c in columns)
        queries.append("select json_build_object('table','"+table+"','rows',count(*),'digest',encode(sha256(convert_to(coalesce(string_agg(row_hash,'' order by row_hash),''),'UTF8')),'hex'))::text from (select encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') row_hash from (select "+selected+" from public."+table+") t) h;")
    raw=database_rows(service,database,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;'+''.join(queries)+'COMMIT;')
    records=[json.loads(line) for line in raw.splitlines() if line not in ('BEGIN','COMMIT')]
    require(len(records)==len(projection) and {r.get('table') for r in records}==set(projection) and all(type(r.get('rows')) is int and r['rows']>=0 and re.fullmatch('[a-f0-9]{64}',r.get('digest','')) for r in records),'business_fingerprint_inventory')
    return digest(sorted(records,key=lambda r:r['table'])),projection


def content_state(volumes):
    require(isinstance(volumes,list) and 0<len(volumes)<=4 and len(set(volumes))==len(volumes) and all(isinstance(v,str) and re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}',v) for v in volumes),'content_volume_inventory')
    entries=[];total=0
    for volume in volumes:
        root=Path(json.loads(command(['docker','volume','inspect',volume]))[0]['Mountpoint'])
        require(root.is_dir() and not root.is_symlink(),'content_volume_unavailable')
        for directory,children,files,dirfd in os.fwalk(root,follow_symlinks=False):
            for name in children:require(not stat.S_ISLNK(os.stat(name,dir_fd=dirfd,follow_symlinks=False).st_mode),'content_symlink_forbidden')
            for name in files:
                info=os.stat(name,dir_fd=dirfd,follow_symlinks=False);require(stat.S_ISREG(info.st_mode),'content_nonregular_file')
                fd=os.open(name,os.O_RDONLY|getattr(os,'O_NOFOLLOW',0),dir_fd=dirfd)
                with os.fdopen(fd,'rb') as source:
                    before=os.fstat(source.fileno());require(stat.S_ISREG(before.st_mode),'content_nonregular_file');sha=hashlib.sha256()
                    for chunk in iter(lambda:source.read(1024**2),b''):sha.update(chunk)
                    after=os.fstat(source.fileno());require((before.st_ino,before.st_size,before.st_mtime_ns)==(after.st_ino,after.st_size,after.st_mtime_ns),'content_changed_during_capture')
                relative=str((Path(directory)/name).relative_to(root));entries.append([volume,relative,sha.hexdigest(),after.st_size]);total+=after.st_size
    return {'digest':digest(sorted(entries)),'files':len(entries),'bytes':total}


def service_inventory(plan,target,recovery=False,baseline=None):
    fixed=RESOURCES[plan['environment']];kinds=ORDER+fixed['infrastructure'];suffix='-'+plan['serviceUuid']
    available=set(command(['docker','container','ls','--all','--format','{{.Names}}']).decode().splitlines())
    existing=[k+suffix for k in kinds if k+suffix in available]
    result={c['Name'].lstrip('/')[:-len(suffix)]:c for c in inspect(existing)} if existing else {}
    for kind in kinds:
        if kind in result:continue
        require(recovery and kind in ORDER and isinstance(baseline,dict) and baseline.get('environment')==plan['environment'] and baseline.get('serviceUuid')==plan['serviceUuid'],'missing_service_not_recoverable')
        previous=next((c for c in baseline['runtimeBefore'] if c['Name']=='/'+kind+suffix),None)
        require(previous is not None,'recovery_previous_runtime_required')
        reference=target['compose']['services'][kind]['image'];prefix=f'psf-{plan["environment"]}-release/{kind}:'
        original=baseline.get('nativeBefore',{}).get('compose',{}).get('services',{}).get(kind,{}).get('image')
        require(reference==original or reference.startswith(prefix) and re.fullmatch('[a-f0-9]{40}',reference[len(prefix):]) or re.fullmatch('sha256:[a-f0-9]{64}',reference),'recovery_bounded_pinned_image')
        image=json.loads(command(['docker','image','inspect',reference]))[0]
        commit=target['variables'][fixed['variablePrefix']+kind.upper()+'_SOURCE_COMMIT']['value']
        prior=next(t for t in baseline['targets'] if t['kind']==kind)
        old=image['Id']==prior['imageId'] and commit==prior['commit']
        intended=any(e.get('action')=='deploy' and e.get('kind')==kind for e in baseline.get('events',[]))
        new=intended and image['Id']==baseline['candidateManifest']['images'][kind]['id'] and commit==plan['sha']
        require(old or new,'recovery_unknown_pinned_image')
        labels=image['Config'].get('Labels') or {}
        for key,value in {'psf.environment':plan['environment'],'psf.service.kind':kind,'org.opencontainers.image.revision':commit}.items():
            require(key not in labels or labels[key]==value,'recovery_foreign_image_label')
        c=copy.deepcopy(previous);c.update(Id='',Image=image['Id'],State={'Running':False},psfMissing=True)
        values=env(c);values['SOURCE_COMMIT']=commit;c['Config']['Env']=[k+'='+v for k,v in values.items()];result[kind]=c
    require(set(result)==set(kinds),'runtime_service_inventory')
    return result


def migration_preservation_state(service,database,projection,identities=None):
    protected={table:columns for table,columns in projection.items() if table not in MIGRATION_CONTRACT['transformedTables']}
    value,_=business_state(service,database,protected)
    return dict(migration_catalogue_state(service,database,identities),migrationPreservationDigest=value,migrationProjectionDigest=digest(protected),migrationProtectedTableCount=len(protected))


def migration_catalogue_rows(service,database,tables):
    rows={}
    for table in tables:
        raw=database_rows(service,database,"select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb)::text from (select * from public."+table+" limit 10001) t")
        require(len(raw.encode())<=2*1024**2,'migration_catalogue_size');rows[table]=json.loads(raw)
    return rows


def migration_catalogue_state(service,database,identities=None):
    module=sibling('migration_catalogue');rows=migration_catalogue_rows(service,database,MIGRATION_CONTRACT['transformedTables'])
    try:
        original=module.identities(rows) if identities is None else identities
        return {'migrationIdentities':original,'migrationIdentitiesDigest':digest(original),'migrationCatalogDigest':module.catalogue_digest(rows,original)}
    except ValueError:raise ReleaseError('migration_catalogue_invalid') from None



def staging_migration_state(service,database,projection,count,choices=None):
    profile=MIGRATION_CONTRACT['stagingForward']
    tables=profile['transformedTables']
    require(set(tables)<=set(projection),'staging_migration_catalogue_missing')
    protected={table:columns for table,columns in projection.items() if table not in tables}
    value,_=business_state(service,database,protected)
    rows=migration_catalogue_rows(service,database,tables)
    module=sibling('migration_catalogue')
    try:
        if count==profile['fromMigrationCount']:
            choices,expected=module.staging_catalogue_expectation(rows,profile)
            catalogue=module.staging_catalogue_digest(rows,{'newEditor':False,'activatedCategories':[]})
        else:
            require(count==profile['toMigrationCount'] and choices is not None,'staging_migration_ledger_mismatch')
            catalogue=module.staging_catalogue_digest(rows,choices)
            expected=None
    except ValueError:raise ReleaseError('staging_migration_catalogue_invalid') from None
    return dict(migrationIdentities=choices,migrationIdentitiesDigest=digest(choices),migrationCatalogDigest=catalogue,
                migrationExpectedCatalogDigest=expected,migrationPreservationDigest=value,
                migrationProjectionDigest=digest(protected),migrationProtectedTableCount=len(protected))


def native_value(state,kind,key):
    fixed=next((RESOURCES[e] for e in ('staging','production') if RESOURCES[e]['serviceUuid']==state['serviceUuid']),None)
    require(fixed is not None and kind in ORDER,'native_value_resource_required')
    return state['variables'].get(fixed['variablePrefix']+kind.upper()+'_'+key,{}).get('value')


def snapshot(plan,recovery=False,projection=None,baseline=None,migration_identities=None,migration_metadata=False):
    """Recovery reads trusted configuration/Docker/Postgres without requiring app HTTP."""
    environment=plan['environment'];fixed=RESOURCES[environment];peer_environment='production' if environment=='staging' else 'staging';peer_fixed=RESOURCES[peer_environment]
    private=native({'action':'snapshot'},environment);stage=private['stage'];prod=private['production']
    target=stage if environment=='staging' else prod;peer=prod if environment=='staging' else stage
    for current,expected in [(target,fixed),(peer,peer_fixed)]:
        for key in ['serviceUuid','serverId','environmentId']:require(current[key]==expected[key],'snapshot_environment_identity')
    if baseline is not None:require(baseline.get('protectedConfigurationDigest')==private['protectedConfigurationDigest'],'recovery_protected_configuration_changed')
    cs=service_inventory(plan,target,recovery,baseline)
    pcs={k:c for k,c in zip(ORDER+peer_fixed['infrastructure'],inspect([k+'-'+peer_fixed['serviceUuid'] for k in ORDER+peer_fixed['infrastructure']]))}
    se={k:env(c) for k,c in cs.items()};pe={k:env(c) for k,c in pcs.items()}
    v=native_value
    for destination,volume in zip(['/app/articles','/app/media'],fixed['volumes']):require(next((m.get('Name') for m in cs['api']['Mounts'] if m['Destination']==destination),None)==volume,'snapshot_volume_mismatch')
    for key,user in [('DATABASE_URL','psf_app'),('DATABASE_OWNER_URL','psf_owner')]:
        u=urlsplit(se['api'][key]);require(u.hostname=='postgres' and u.path=='/'+fixed['database'] and u.username==user,'snapshot_database_mismatch')
    require(target['databases']['postgres']['uuid']==fixed['databaseResourceUuid'],'snapshot_database_identity')
    role=database_rows(fixed['serviceUuid'],fixed['database'],"select rolsuper::int||'|'||rolcreatedb::int||'|'||rolcreaterole::int||'|'||rolbypassrls::int from pg_roles where rolname='psf_app'")
    audit=database_rows(fixed['serviceUuid'],fixed['database'],"select has_table_privilege('psf_app','public.audit_log','INSERT')::int||'|'||has_table_privilege('psf_app','public.audit_log','UPDATE')::int||'|'||has_table_privilege('psf_app','public.audit_log','DELETE')::int")
    data,projection=business_state(fixed['serviceUuid'],fixed['database'],projection)
    peer_data,_=business_state(peer_fixed['serviceUuid'],peer_fixed['database'])
    files=content_state(fixed['volumes']);peer_files=content_state(peer_fixed['volumes'])
    dump=command(['docker','exec','postgres-'+fixed['serviceUuid'],'pg_dump','-U','postgres','-d',fixed['database'],'--schema-only','--no-owner','--no-privileges','--no-comments','--schema=public','--schema=drizzle'])
    ledger=database_rows(fixed['serviceUuid'],fixed['database'],"select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]'::jsonb)::text from drizzle.__drizzle_migrations t")
    mode_query="select case when count(*)=0 then '__absent__' else coalesce(max(value->>'mode'),'__invalid__') end from platform_settings where key='launch'"
    launch=effective_launch_mode(database_rows(fixed['serviceUuid'],fixed['database'],mode_query),se['api'])
    prod_values=se if environment=='production' else pe
    prod_mode=effective_launch_mode(database_rows(RESOURCES['production']['serviceUuid'],RESOURCES['production']['database'],mode_query),prod_values['api'])
    health={};production_health={};html=None;headers={}
    if not recovery:
        health=json.loads(http(next(a['url'] for a in plan['apps'] if a['kind']=='api')+'/v1/health')[2])
        production_health=json.loads(http('https://api.forumstrategic.com/v1/health')[2])
        _,headers,body=http('https://www.forumstrategic.com/');html=body.decode()
    def off(kind,key):return se[kind].get(key)=='false' and v(target,kind,key)=='false'
    stages=se if environment=='staging' else pe
    stage_apps=cs if environment=='staging' else pcs
    website_access=staging_website_access(stage_apps['website']['Config'].get('Labels',{}))
    website_boundary=website_access is not None and (recovery or website_access=='private' or public_staging_website_is_protected())
    safety={
      'hostOnlyCookies':se['api'].get('COOKIE_DOMAIN')=='' and v(target,'api','COOKIE_DOMAIN')=='' and (recovery or health.get('authentication',{}).get('hostOnlyCookie') is True),
      'productionHostOnlyCookies':prod_values['api'].get('COOKIE_DOMAIN')=='' and (recovery or production_health.get('authentication',{}).get('hostOnlyCookie') is True),
      'productionComingSoon':prod_mode=='coming_soon' and (recovery or 'coming soon' in html.lower() and 'launch-title' in html),
      'productionIndexingOff':prod_values['website'].get('ALLOW_INDEXING')=='false' and prod_values['website'].get('NEXT_PUBLIC_SHOW_PREVIEW')=='false' and (recovery or 'noindex' in {k.lower():v for k,v in headers.items()}.get('x-robots-tag','') or 'noindex' in html),
      'indexingOff':off('website','ALLOW_INDEXING'),'previewOff':off('website','NEXT_PUBLIC_SHOW_PREVIEW'),
      'mailCatcherOnly':stages['api'].get('SMTP_URL')=='smtp://mailpit:1025' and not stages['api'].get('RESEND_API_KEY'),
      'separateSecrets':all(len(se['api'].get(k,''))>=20 and se['api'][k]!=pe['api'].get(k) for k in ['SESSION_SECRET','REVALIDATE_SECRET','TURNSTILE_SECRET_KEY']),
      'separateNetworks':not set(cs['api']['NetworkSettings']['Networks']).intersection(pcs['api']['NetworkSettings']['Networks']) and fixed['network'] in cs['api']['NetworkSettings']['Networks'],
      'restrictedDatabase':role=='0|0|0|0','appendOnlyAudit':audit=='1|0|0',
      'privateGate':website_boundary and all(private_gate(stage_apps[k]['Config'].get('Labels',{}),k) for k in ('portal','cms')),
      'resourceBudget':all(c['HostConfig'].get('CgroupParent','')==fixed['cgroupParent'] and 0<c['HostConfig'].get('Memory',0)<=3*1024**3 for c in cs.values()),
      'autoDeploymentOff':True,
    }
    if environment=='production':safety['productionMailConfigured']=bool(se['api'].get('RESEND_API_KEY')) and not se['api'].get('SMTP_URL')
    apps=[]
    for app in plan['apps']:
        kind=app['kind'];current=target['apps'][kind];c=cs[kind]
        require(current['uuid']==app['uuid'] and app['url'] in (current['fqdn'] or '').split(','),'snapshot_app_domain')
        apps.append(dict(app,imageId=c['Image'],sourceCommit=se[kind].get('SOURCE_COMMIT',''),scopedEnvironment=scoped_environment(se[kind],kind,environment),nativeImage=target['compose']['services'][kind]['image'],nativeSourceCommit=v(target,kind,'SOURCE_COMMIT'),healthy=c['State'].get('Health',{}).get('Status')=='healthy' and c['State'].get('Running') is True and not c['State'].get('OOMKilled')))
    full=int(database_rows(fixed['serviceUuid'],fixed['database'],"select count(*) from posts where status='published'")) if recovery else health.get('full')
    result=dict(serviceUuid=fixed['serviceUuid'],environmentId=fixed['environmentId'],serverId=fixed['serverId'],database=fixed['database'],databaseResourceUuid=fixed['databaseResourceUuid'],volumes=fixed['volumes'],archiveRows=421,fullArticles=full,safety=safety,configurationDigest=private['configurationDigest'],protectedConfigurationDigest=private['protectedConfigurationDigest'],dataDigest=data,dataProjection=projection,schemaDigest=schema_fingerprint(dump,ledger),launchMode=launch,recoverySnapshot=recovery,infrastructure={k:cs[k]['Id'] for k in fixed['infrastructure']},apps=apps)
    result['productionDigest' if environment=='staging' else 'stagingDigest']=digest({'native':peer,'images':{k:c['Image'] for k,c in pcs.items()},'records':peer_data})
    result['productionDigest' if environment=='staging' else 'stagingDigest']=digest({'state':result['productionDigest' if environment=='staging' else 'stagingDigest'],'files':peer_files['digest']})
    result['migrationCount']=len(json.loads(ledger))
    if environment=='production' and migration_metadata and (result['migrationCount']==MIGRATION_CONTRACT['fromMigrationCount'] or migration_identities is not None):result.update(migration_preservation_state(fixed['serviceUuid'],fixed['database'],projection,migration_identities))
    stage_profile=MIGRATION_CONTRACT['stagingForward']
    if environment=='staging' and migration_metadata and (result['migrationCount']==stage_profile['fromMigrationCount'] or migration_identities is not None):
        result.update(staging_migration_state(fixed['serviceUuid'],fixed['database'],projection,result['migrationCount'],migration_identities))
    result.update(filesDigest=files['digest'],filesCount=files['files'],filesBytes=files['bytes'])
    return result


def validate_host_manifest(plan,manifest):
    require(all(manifest.get(k)==v for k,v in {'schemaVersion':1,'repository':RESOURCES['repository'],'environment':plan['environment'],'serviceUuid':plan['serviceUuid'],'commit':plan['sha']}.items()),'host_manifest_source')
    require(set(manifest.get('images',{}))==set(ORDER),'host_manifest_inventory')
    require(manifest.get('bundle',{}).get('file') in ['images.tar','images.tar.gz'] and re.fullmatch(r'[a-f0-9]{64}',manifest['bundle'].get('sha256','')),'host_bundle_identity')
    for kind,image in manifest['images'].items():
        require(image.get('reference')=='psf-'+plan['environment']+'-release/'+kind+':'+plan['sha'] and re.fullmatch(r'sha256:[a-f0-9]{64}',image.get('id','')),'host_manifest_image')


def imported_images(manifest):
    for kind,image in manifest['images'].items():
        current=json.loads(command(['docker','image','inspect',image['reference']]))[0]
        require(current['Id']==image['id'],'host_loaded_image_mismatch')
        labels=current['Config'].get('Labels',{})
        for key,value in {'org.opencontainers.image.revision':manifest['commit'],'org.opencontainers.image.source':'https://github.com/'+RESOURCES['repository'],'psf.environment':manifest.get('environment','staging'),'psf.service.kind':kind,'psf.allow-indexing':'false','psf.show-preview':'false'}.items():require(labels.get(key)==value,'host_loaded_label_mismatch')


def sibling(name):
    import importlib.util
    spec=importlib.util.spec_from_file_location('psf_'+name,Path(__file__).with_name(name+'.py'))
    result=importlib.util.module_from_spec(spec);spec.loader.exec_module(result);return result


def operation_authorized(plan,manifest,state,authorization,records,operation='deploy',targets=None):
    module=sibling('release_evidence')
    try:
        result=module.validate_operation_authorization(plan,manifest,state,authorization,records,operation=operation,targets=targets)
        base=Path('/root/psf-release-checkpoints')/plan['environment'];identity=records['checkpoint']['backupSha256']
        require(private_blob_digest(base/(identity+'.dump.gpg'),base,0)==identity,'checkpoint_ciphertext_mismatch')
        return result
    except module.EvidenceError as error:raise ReleaseError(str(error)) from None


def operation_context(plan,operation):
    root=Path('/root/psf-release-authorizations');path=root/(plan['environment']+'-'+plan['sha']+'-'+operation+'.json')
    authorization=read_private_json(path,root,0);proofs=authorization.get('proofs',{})
    require(isinstance(proofs,dict) and 1<=len(proofs)<=3 and set(proofs)<= {'checkpoint','staging','compatibility','migration'},'bounded_operation_proofs_required')
    evidence={};base=Path('/root/psf-release-evidence')
    for key,identity in proofs.items():
        require(isinstance(identity,str) and re.fullmatch('[a-f0-9]{64}',identity),'operation_proof_identity')
        evidence[key]=read_private_json(base/(identity+'.json'),base,0)
        require(digest(evidence[key])==identity,'operation_proof_file_digest')
    return authorization,evidence


def assert_snapshot(state,recovery=False):
    require(state.get('recoverySnapshot') is recovery and all(state.get('safety',{}).values()) and len(state['safety'])>=14,'host_runtime_safety_failed')
    require(type(state.get('fullArticles')) is int and state['fullArticles']>=421,'host_archive_readiness')
    require(len(state.get('apps',[]))==4 and (recovery or all(a['healthy'] for a in state['apps'])),'host_application_health_failed')
    require(re.fullmatch('[a-f0-9]{64}',state.get('filesDigest','')) and type(state.get('filesCount')) is int and state['filesCount']>0,'host_content_files_required')


def serve():
    import argparse
    import fcntl
    parser=argparse.ArgumentParser();parser.add_argument('--sha',required=True);parser.add_argument('--environment',choices=['staging','production'],default='staging');parser.add_argument('--inspect',action='store_true');parser.add_argument('--recovery');args=parser.parse_args()
    require(os.geteuid()==0,'root_operator_required');require(re.fullmatch(r'[a-f0-9]{40}',args.sha),'host_exact_source_required')
    require(not (args.inspect and args.recovery),'host_conflicting_modes')
    locks=[]
    for name in ['psf-native-release','psf-staging-release']:
        fd=os.open('/run/lock/'+name+'.lock',os.O_RDWR|os.O_CREAT|getattr(os,'O_NOFOLLOW',0),0o600)
        info=os.fstat(fd);require(stat.S_ISREG(info.st_mode) and info.st_uid==0,'release_lock_permissions')
        os.fchmod(fd,0o600)
        try:fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:raise ReleaseError('native_release_already_running') from None
        locks.append(fd)
    base=Path('/root/psf-releases')/args.environment/args.sha
    plan=validate_host_plan(read_private_json(base/'plan.json',base,0));require(plan['sha']==args.sha and plan['environment']==args.environment,'host_plan_source')
    manifest=approval=authorization=None;evidence={};recover=None
    if not args.inspect:
        require(os.environ.get('PSF_DEPLOY_ENABLED')=='true','host_deployment_not_enabled')
        manifest=read_private_json(base/'manifest.json',base,0);validate_host_manifest(plan,manifest)
        approvals=Path('/root/psf-release-approvals');approval=validate_operator_approval(read_private_json(approvals/(args.environment+'-'+args.sha+'.json'),approvals,0),args.sha,manifest)
        authorization,evidence=operation_context(plan,'rollback' if args.recovery else 'deploy')
        if args.recovery:
            module=sibling('service_recovery');recover=module.RecoverySession(sys.modules[__name__],plan,base,manifest,approval,authorization,evidence)
    print(json.dumps({'ready':True,'plan':plan,'manifest':manifest,'approval':approval,'authorization':authorization,'evidence':evidence}),flush=True)
    profile=MIGRATION_CONTRACT['stagingForward'] if args.environment=='staging' else MIGRATION_CONTRACT
    forward_metadata=not args.recovery and (args.inspect or (manifest or {}).get('migrationDigest')==profile['migrationDigest'])
    imported=False;recovery=None;attempt=None;completed=set();activities={};projection=None;initial=None;migration_identities=None
    def preserving(state,after_api=False):
        peer='productionDigest' if plan['environment']=='staging' else 'stagingDigest'
        transition=(plan['environment']=='production' or manifest.get('migrationDigest')==profile['migrationDigest']) and authorization['schemaBeforeDigest']!=authorization['schemaAfterDigest']
        key='migrationPreservationDigest' if transition else 'dataDigest'
        require(state[key]==initial[key] and state['filesDigest']==initial['filesDigest'] and state[peer]==initial[peer] and state['infrastructure']==initial['infrastructure'] and state['protectedConfigurationDigest']==initial['protectedConfigurationDigest'],'host_original_state_changed')
        require(state['schemaDigest']==authorization['schemaAfterDigest' if after_api else 'schemaBeforeDigest'],'host_schema_transition_mismatch')
        if transition:
            if after_api:
                require(state['migrationCount']==profile['toMigrationCount'],'host_migration_ledger_mismatch')
                require(state['migrationCatalogDigest']==evidence['migration']['afterCatalogDigest'] and state['migrationIdentitiesDigest']==initial['migrationIdentitiesDigest'],'host_migration_catalogue_mismatch')
            else:require(state['dataDigest']==initial['dataDigest'],'host_pre_migration_data_changed')
    for line in sys.stdin:
        require(len(line)<=8192,'host_request_limit');request=json.loads(line);action=request.get('action');payload=request.get('payload',{})
        require(isinstance(payload,dict),'host_payload_object_required')
        if action=='snapshot':
            if payload:
                require(recover is not None and recover.origin is not None and payload=={'recovery':True},'host_offline_snapshot_context');result=recover.current()
            else:result=snapshot(plan,projection=projection,migration_identities=migration_identities,migration_metadata=forward_metadata)
        else:
            require(not args.inspect and os.environ.get('PSF_DEPLOY_ENABLED')=='true','host_inspection_only')
            if recover is not None:
                if action=='recovery-prepare':
                    require(payload=={'attemptId':args.recovery},'recovery_attempt_context');result=recover.prepare(args.recovery)
                elif action=='recovery-checkpoint':result=recover.checkpoint(payload)
                elif action=='recover':result=recover.recover(payload)
                elif action=='operation':result=recover.operation(payload)
                elif action=='recovery-finish':result=recover.finish(payload)
                else:raise ReleaseError('host_recovery_action_forbidden')
            elif action=='checkpoint':
                require(recovery is None and set(payload)=={'configurationDigest'},'host_checkpoint_once')
                assert_native_idle(plan);initial=snapshot(plan,migration_metadata=forward_metadata);assert_snapshot(initial);operation_authorized(plan,manifest,initial,authorization,evidence)
                require(initial['configurationDigest']==payload['configurationDigest'],'host_checkpoint_configuration_changed')
                before=native({'action':'snapshot'},args.environment);require(before['configurationDigest']==initial['configurationDigest'],'host_checkpoint_configuration_changed')
                projection=initial['dataProjection'];migration_identities=initial.get('migrationIdentities');target=before['stage' if args.environment=='staging' else 'production']
                attempt=Path(tempfile.mkdtemp(prefix='attempt-',dir=base));attempt.chmod(0o700)
                recovery={'schemaVersion':1,'environment':args.environment,'serviceUuid':plan['serviceUuid'],'phase':'checkpointed','commit':args.sha,'manifestDigest':digest(manifest),'authorizationDigest':digest(authorization),'protectedConfigurationDigest':initial['protectedConfigurationDigest'],'nativeBefore':target,'runtimeBefore':inspect([k+'-'+plan['serviceUuid'] for k in ORDER]),'initialSnapshot':initial,'targets':[{'kind':a['kind'],'imageId':a['imageId'],'commit':a['sourceCommit']} for a in initial['apps']],'events':[]}
                write_recovery(attempt/'recovery.json',recovery);sibling('service_recovery').consume_authorization(sys.modules[__name__],Path('/root/psf-release-authorizations/used'),authorization,attempt.name);result={'checkpointSaved':True}
            elif action=='import':
                require(recovery is not None and payload=={'commit':args.sha},'host_import_context')
                operation_authorized(plan,manifest,initial,authorization,evidence)
                bundle=base/manifest['bundle']['file'];load=attempt/'load.tar';recovery['canonicalBundleDigest']=canonical_bundle(bundle,manifest,load)
                recovery['phase']='import_requested';write_recovery(attempt/'recovery.json',recovery)
                try:command(['docker','image','load','--input',str(load)],timeout=900)
                finally:load.unlink(missing_ok=True)
                imported_images(manifest);imported=True;result={'imagesVerified':True}
            elif action=='deploy':
                require(imported,'host_import_required');validate_deploy_payload(payload,args.sha)
                require(payload['imageId']==manifest['images'][payload['kind']]['id'],'host_deploy_image_mismatch')
                require(len(completed)<len(ORDER) and payload['kind']==ORDER[len(completed)] and not any(k==payload['kind'] for k in activities.values()),'host_application_order')
                assert_native_idle(plan);current=snapshot(plan,projection=projection,migration_identities=migration_identities,migration_metadata=forward_metadata);assert_snapshot(current);preserving(current,bool(completed));require(current['configurationDigest']==payload['expectedConfigurationDigest'],'host_deploy_configuration_changed')
                operation_authorized(plan,manifest,initial,authorization,evidence);imported_images(manifest)
                recovery['phase']='deploy_requested_'+payload['kind'];recovery['events'].append(dict(payload,action='deploy'));write_recovery(attempt/'recovery.json',recovery)
                result=native(dict(payload,action='deploy',reference=manifest['images'][payload['kind']]['reference']),args.environment)
                require(type(result.get('activityId')) is int and result['activityId']>0 and result['activityId'] not in activities,'host_activity_required')
                activities[result['activityId']]=payload['kind'];recovery['events'].append({'activityId':result['activityId'],'kind':payload['kind']});write_recovery(attempt/'recovery.json',recovery)
                service=Path('/data/coolify/services')/plan['serviceUuid'];service.chmod(0o700);(service/'.env').chmod(0o600)
            elif action=='operation':
                require(set(payload)=={'activityId'} and type(payload['activityId']) is int and payload['activityId'] in activities,'host_activity_not_this_release')
                result=native(dict(payload,action='operation'),args.environment)
                require(result.get('status') in ('queued','in_progress','finished'),'host_native_activity_failed')
                if result['status']=='finished':
                    kind=activities[payload['activityId']]
                    previous=next(c for c in recovery['runtimeBefore'] if c['Name']=='/'+kind+'-'+plan['serviceUuid']);verify_effective_environment(recovery['nativeBefore'],previous,inspect([kind+'-'+plan['serviceUuid']])[0],kind)
                    current=snapshot(plan,projection=projection,migration_identities=migration_identities,migration_metadata=forward_metadata);assert_snapshot(current);preserving(current,True)
                    completed.add(kind);recovery['phase']='completed_'+kind;write_recovery(attempt/'recovery.json',recovery)
            elif action=='finish':
                require(payload=={'commit':args.sha} and completed==set(ORDER),'host_release_incomplete')
                assert_native_idle(plan);current=snapshot(plan,projection=projection,migration_identities=migration_identities,migration_metadata=forward_metadata);assert_snapshot(current);preserving(current,True)
                require(all(a['sourceCommit']==args.sha and a['imageId']==manifest['images'][a['kind']]['id'] and a['healthy'] and a['scopedEnvironment'] for a in current['apps']),'host_final_runtime_mismatch')
                recovery['phase']='finished';recovery['finalPublicSnapshot']=current;write_recovery(attempt/'recovery.json',recovery);result={'releaseRecorded':True,'attemptId':attempt.name}
            else:raise ReleaseError('host_action_forbidden')
        print(json.dumps({'result':result}),flush=True)


if __name__=='__main__':
    try:serve()
    except Exception as error:
        # Never dump provider responses, decrypted settings, subprocess output or tracebacks.
        code=str(error) if isinstance(error,ReleaseError) else 'host_operation_failed'
        print(json.dumps({'error':code}),flush=True);sys.exit(1)
