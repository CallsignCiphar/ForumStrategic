#!/usr/bin/env python3
"""Bounded root-operator transport for PSF staging; no production write action."""
import hashlib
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
MAX_BUNDLE_BYTES = 8*1024**3
MAX_LAYER_BYTES = 16*1024**3
SCOPE_REDACTED = 'PSF_SCOPED'


class ReleaseError(Exception):
    """Only bounded reason codes may leave the privileged transport."""


def require(condition, code):
    if not condition:
        raise ReleaseError(code)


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


def validate_image_bundle(path, manifest):
    """Inspect rather than extract; reject foreign tags/configs before Docker load."""
    path=Path(path)
    require(path.is_file() and not path.is_symlink() and path.name in ['images.tar','images.tar.gz'], 'bundle_path_required')
    require(0<path.stat().st_size<=MAX_BUNDLE_BYTES, 'bundle_size')
    require(file_digest(path)==manifest['bundle']['sha256'], 'bundle_checksum')
    configs={}
    config_names={name for image in manifest['images'].values() for name in [image['id'][7:]+'.json','blobs/sha256/'+image['id'][7:]]}
    entries=None
    total=count=0
    try:
        with tarfile.open(path,'r|*') as archive:
            for member in archive:
                count+=1;total+=member.size
                require(count<=10000 and total<=MAX_LAYER_BYTES, 'bundle_archive_limit')
                require(member.isfile() or member.isdir(), 'bundle_unsafe_member')
                require(not member.name.startswith('/') and '..' not in Path(member.name).parts, 'bundle_unsafe_path')
                if member.name=='manifest.json' or member.name in config_names:
                    require(member.size<=2*1024**2, 'bundle_metadata_limit')
                    data=archive.extractfile(member).read()
                    if member.name=='manifest.json':
                        require(entries is None, 'bundle_duplicate_manifest')
                        entries=json.loads(data)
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
    for entry in entries:
        require(isinstance(entry,dict),'bundle_manifest_entry')
        tags=entry.get('RepoTags')
        require(isinstance(tags,list) and len(tags)==1 and tags[0] in expected and tags[0] not in seen, 'bundle_foreign_image')
        seen.add(tags[0]);kind,want=expected[tags[0]]
        layers=entry.get('Layers')
        require(isinstance(layers,list) and len(layers)<=256 and all(isinstance(name,str) and re.fullmatch(r'(?:[a-f0-9]{64}/layer\.tar|blobs/sha256/[a-f0-9]{64})',name) for name in layers),'bundle_layer_inventory')
        data=configs.get(entry.get('Config'))
        require(data is not None and 'sha256:'+hashlib.sha256(data).hexdigest()==want['id'], 'bundle_image_digest')
        try:
            labels=json.loads(data)['config']['Labels']
        except (ValueError,KeyError,TypeError):
            raise ReleaseError('bundle_image_labels') from None
        for key,value in {
            'org.opencontainers.image.revision':manifest['commit'],
            'org.opencontainers.image.source':'https://github.com/'+RESOURCES['repository'],
            'psf.environment':'staging','psf.service.kind':kind,
            'psf.allow-indexing':'false','psf.show-preview':'false',
        }.items():
            require(labels.get(key)==value, 'bundle_label_'+key.replace('.','_'))
    require(seen==set(expected), 'bundle_image_inventory')
    return entries


def canonical_bundle(path,manifest,target):
    """Docker sees ONLY a validated legacy inventory, never candidate OCI metadata."""
    entries=validate_image_bundle(path,manifest)
    required={entry['Config'] for entry in entries}|{name for entry in entries for name in entry['Layers']}
    target=Path(target);fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL|getattr(os,'O_NOFOLLOW',0),0o600)
    try:
        with os.fdopen(fd,'wb') as output,tarfile.open(fileobj=output,mode='w') as canonical:
            data=json.dumps(entries,separators=(',',':')).encode();info=tarfile.TarInfo('manifest.json');info.size=len(data);info.mode=0o444;canonical.addfile(info,io.BytesIO(data))
            seen=set()
            with tarfile.open(path,'r|*') as source:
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
    fixed=RESOURCES['staging']
    require(plan.get('transport')=='coolify-service' and plan.get('environment')=='staging' and plan.get('branch')=='staging', 'host_staging_only')
    require(plan.get('repository')==RESOURCES['repository'] and re.fullmatch(r'[a-f0-9]{40}',plan.get('sha','')), 'host_exact_source_required')
    for key in ['host','serverId','environmentId','serviceUuid','database','databaseResourceUuid','volumes']:
        require(plan.get(key)==fixed[key], 'host_resource_mismatch_'+key)
    require(plan.get('archiveRows')==421, 'host_archive_baseline')
    apps=plan.get('apps')
    require(isinstance(apps,list) and len(apps)==4 and [a.get('kind') for a in apps]==ORDER, 'host_application_inventory')
    for app in apps:
        kind=app['kind'];u=urlsplit(app.get('url',''))
        allowed=['https://staging.forumstrategic.com'] if kind=='website' else [f'https://psf-{kind}-test.103.73.102.{last}.sslip.io' for last in [156,158]]
        require(app.get('uuid')==fixed['apps'][kind]['uuid'] and app.get('url') in allowed and u.scheme=='https' and not u.username and not u.password, 'host_application_mismatch_'+kind)
    return plan


def validate_operator_approval(approval, commit, manifest):
    expected={'schemaVersion':1,'repository':RESOURCES['repository'],'environment':'staging','commit':commit,'workflow':'PSF CI','event':'push','conclusion':'success','runnerId':21,'executedJobs':6}
    require(all(approval.get(k)==v for k,v in expected.items()), 'host_current_ci_approval_required')
    require(type(approval.get('runId')) is int and approval['runId']>0, 'host_ci_run_required')
    require(approval.get('manifestDigest')==digest(manifest),'host_approved_artifact_required')
    return approval


def command(args, *, input=None, timeout=90):
    try:
        result=subprocess.run(args,input=input,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,check=False)
        require(result.returncode==0,'host_command_failed')
        return result.stdout
    except (OSError,subprocess.TimeoutExpired):
        raise ReleaseError('host_command_unavailable') from None


def native(request):
    source=(Path(__file__).parent/'service-native.php').read_text().removeprefix('<?php')
    encoded=base64.b64encode(json.dumps(request).encode()).decode()
    source+='\ntry { psf_guard(PSF_SCOPED_ENV_VALUE==='+json.dumps(SCOPE_REDACTED)+',"scope_contract_mismatch"); echo "PSF_RESULT:".json_encode(psf_service_rpc(json_decode(base64_decode("'+encoded+'"),true,512,JSON_THROW_ON_ERROR)),JSON_THROW_ON_ERROR); } catch (Throwable $e) { echo "PSF_ERROR:".(preg_match("/^[a-z_]+$/D",$e->getMessage())?$e->getMessage():"native_operation_failed"); }'
    output=command(['docker','exec','-i','coolify','php','artisan','tinker','--execute','eval(stream_get_contents(STDIN));'],input=source.encode()).decode()
    require('PSF_RESULT:' in output,'native_request_failed')
    try:return json.loads(output.split('PSF_RESULT:',1)[1])
    except ValueError:raise ReleaseError('native_response_invalid') from None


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


def scoped_environment(values,kind):
    if any(value not in ('',None,SCOPE_REDACTED) for key,value in values.items() if key.startswith('PSF_STAGE_')):return False
    api_only=['DATABASE_URL','DATABASE_OWNER_URL','SESSION_SECRET','OPS_HEALTH_TOKEN','RESEND_API_KEY','RESEND_WEBHOOK_SECRET','TURNSTILE_SECRET_KEY']
    return kind=='api' or not any(values.get(key) for key in api_only)


def verify_effective_environment(native_before,runtime_before,runtime_after,kind):
    before=env(runtime_before);after=env(runtime_after)
    for key in native_before['compose']['services'][kind].get('environment',{}):
        if key=='SOURCE_COMMIT' or key.startswith('PSF_STAGE_'):continue
        require(before.get(key)==after.get(key),'effective_environment_changed_'+kind)


def snapshot(plan):
    """Raw native values remain in this process; return only identities/booleans/digests."""
    private=native({'action':'snapshot'});stage=private['stage'];prod=private['production']
    fixed=RESOURCES['staging'];p=RESOURCES['productionInspection']
    for key in ['serviceUuid','serverId','environmentId']:require(stage[key]==fixed[key],'snapshot_stage_identity')
    for key in ['serviceUuid','serverId','environmentId']:require(prod[key]==p[key],'snapshot_production_identity')
    cs={c['Name'].lstrip('/').split('-'+stage['serviceUuid'])[0]:c for c in inspect([k+'-'+stage['serviceUuid'] for k in ORDER+fixed['infrastructure']])}
    pcs={c['Name'].lstrip('/').split('-'+prod['serviceUuid'])[0]:c for c in inspect([k+'-'+prod['serviceUuid'] for k in ORDER+['postgres','scanner']])}
    se={k:env(c) for k,c in cs.items()};pe={k:env(c) for k,c in pcs.items()}
    def v(state,kind,key):return state['variables'].get('PSF_'+('STAGE_' if state is stage else 'PROD_')+kind.upper()+'_'+key,{}).get('value')
    def mounted(c,target):return next((m.get('Name') for m in c['Mounts'] if m['Destination']==target),None)
    for target,volume in zip(['/app/articles','/app/media'],fixed['volumes']):require(mounted(cs['api'],target)==volume,'snapshot_volume_mismatch')
    for key,user in [('DATABASE_URL','psf_app'),('DATABASE_OWNER_URL','psf_owner')]:
        u=urlsplit(se['api'][key]);require(u.hostname=='postgres' and u.path=='/'+fixed['database'] and u.username==user,'snapshot_database_mismatch')
    require(stage['databases']['postgres']['uuid']==fixed['databaseResourceUuid'],'snapshot_database_identity')
    health=json.loads(http('http://127.0.0.1:24000/v1/health')[2])
    production_health=json.loads(http('https://api.forumstrategic.com/v1/health')[2])
    _,headers,body=http('https://www.forumstrategic.com/')
    body=body.decode();lower_headers={k.lower():v for k,v in headers.items()}
    stage_networks=set(cs['api']['NetworkSettings']['Networks']);prod_networks=set(pcs['api']['NetworkSettings']['Networks'])
    role=database_rows(stage['serviceUuid'],fixed['database'],"select rolsuper::int||'|'||rolcreatedb::int||'|'||rolcreaterole::int||'|'||rolbypassrls::int from pg_roles where rolname='psf_app'")
    audit=database_rows(stage['serviceUuid'],fixed['database'],"select has_table_privilege('psf_app','public.audit_log','INSERT')::int||'|'||has_table_privilege('psf_app','public.audit_log','UPDATE')::int||'|'||has_table_privilege('psf_app','public.audit_log','DELETE')::int")
    # Stable original business records exclude worker leases, last-seen timestamps and QA sessions.
    data={k:database_rows(stage['serviceUuid'],fixed['database'],f"select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb)::text from public.{k} t") for k in ['users','user_roles','id_cards','posts']}
    production_data={k:database_rows(prod['serviceUuid'],p['database'],f"select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb)::text from public.{k} t") for k in ['users','user_roles','id_cards','posts']}
    def off(k,key):return se[k].get(key)=='false' and v(stage,k,key)=='false'
    gates=[]
    for kind in ['website','portal','cms']:
        labels=cs[kind]['Config'].get('Labels',{})
        gates.append(private_gate(labels,kind))
    stage_secret_keys=['SESSION_SECRET','REVALIDATE_SECRET','TURNSTILE_SECRET_KEY']
    safety={
      'hostOnlyCookies':se['api'].get('COOKIE_DOMAIN')=='' and v(stage,'api','COOKIE_DOMAIN')=='' and health.get('authentication',{}).get('hostOnlyCookie') is True,
      'productionHostOnlyCookies':pe['api'].get('COOKIE_DOMAIN')=='' and production_health.get('authentication',{}).get('hostOnlyCookie') is True,
      'productionComingSoon':'coming soon' in body.lower() and 'launch-title' in body,
      'productionIndexingOff':pe['website'].get('ALLOW_INDEXING')=='false' and ('noindex' in lower_headers.get('x-robots-tag','') or 'noindex' in body),
      'indexingOff':off('website','ALLOW_INDEXING'),
      'previewOff':off('website','NEXT_PUBLIC_SHOW_PREVIEW'),
      'mailCatcherOnly':se['api'].get('SMTP_URL')=='smtp://mailpit:1025' and not se['api'].get('RESEND_API_KEY') and not v(stage,'api','RESEND_API_KEY'),
      'separateSecrets':all(len(se['api'].get(key,''))>=20 and se['api'][key]!=pe['api'].get(key) for key in stage_secret_keys),
      'separateNetworks':not stage_networks.intersection(prod_networks),
      'restrictedDatabase':role=='0|0|0|0',
      'appendOnlyAudit':audit=='1|0|0',
      'privateGate':all(gates),
      'resourceBudget':all(c['HostConfig'].get('CgroupParent')==fixed['cgroupParent'] and 0<c['HostConfig'].get('Memory',0)<=3*1024**3 for c in cs.values()),
      'autoDeploymentOff':True, # Native service has no Git webhook/source build or auto-deploy setting.
    }
    apps=[]
    for app in plan['apps']:
        kind=app['kind'];current=stage['apps'][kind];c=cs[kind]
        require(current['uuid']==app['uuid'] and app['url'] in (current['fqdn'] or '').split(','),'snapshot_app_domain')
        apps.append(dict(app,imageId=c['Image'],sourceCommit=se[kind].get('SOURCE_COMMIT',''),scopedEnvironment=scoped_environment(se[kind],kind),healthy=c['State'].get('Health',{}).get('Status')=='healthy' and not c['State'].get('OOMKilled')))
    return dict(serviceUuid=stage['serviceUuid'],environmentId=stage['environmentId'],serverId=stage['serverId'],database=fixed['database'],databaseResourceUuid=fixed['databaseResourceUuid'],volumes=fixed['volumes'],archiveRows=health.get('total',health.get('full')),fullArticles=health.get('full'),safety=safety,configurationDigest=private['configurationDigest'],productionDigest=digest({'native':prod,'images':{k:c['Image'] for k,c in pcs.items()},'records':production_data}),dataDigest=digest(data),infrastructure={k:cs[k]['Id'] for k in fixed['infrastructure']},apps=apps)


def validate_host_manifest(plan,manifest):
    require(all(manifest.get(k)==v for k,v in {'schemaVersion':1,'repository':RESOURCES['repository'],'environment':'staging','serviceUuid':plan['serviceUuid'],'commit':plan['sha']}.items()),'host_manifest_source')
    require(set(manifest.get('images',{}))==set(ORDER),'host_manifest_inventory')
    require(manifest.get('bundle',{}).get('file') in ['images.tar','images.tar.gz'] and re.fullmatch(r'[a-f0-9]{64}',manifest['bundle'].get('sha256','')),'host_bundle_identity')
    for kind,image in manifest['images'].items():
        require(image.get('reference')=='psf-staging-release/'+kind+':'+plan['sha'] and re.fullmatch(r'sha256:[a-f0-9]{64}',image.get('id','')),'host_manifest_image')


def imported_images(manifest):
    for kind,image in manifest['images'].items():
        current=json.loads(command(['docker','image','inspect',image['reference']]))[0]
        require(current['Id']==image['id'],'host_loaded_image_mismatch')
        labels=current['Config'].get('Labels',{})
        for key,value in {'org.opencontainers.image.revision':manifest['commit'],'org.opencontainers.image.source':'https://github.com/'+RESOURCES['repository'],'psf.environment':'staging','psf.service.kind':kind,'psf.allow-indexing':'false','psf.show-preview':'false'}.items():require(labels.get(key)==value,'host_loaded_label_mismatch')


def serve():
    import argparse
    import fcntl
    parser=argparse.ArgumentParser();parser.add_argument('--sha',required=True);parser.add_argument('--inspect',action='store_true');args=parser.parse_args()
    require(os.geteuid()==0,'root_operator_required');require(re.fullmatch(r'[a-f0-9]{40}',args.sha),'host_exact_source_required')
    lock=open('/run/lock/psf-staging-release.lock','a')
    try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BlockingIOError:raise ReleaseError('staging_release_already_running') from None
    base=Path('/root/psf-releases/staging')/args.sha
    plan=validate_host_plan(read_private_json(base/'plan.json',base,0))
    require(plan['sha']==args.sha,'host_plan_source')
    manifest=approval=None
    if not args.inspect:
        require(os.environ.get('PSF_DEPLOY_ENABLED')=='true','host_deployment_not_enabled')
        manifest=read_private_json(base/'manifest.json',base,0);validate_host_manifest(plan,manifest)
        approval=validate_operator_approval(read_private_json(Path('/root/psf-release-approvals')/(args.sha+'.json'),'/root/psf-release-approvals',0),args.sha,manifest)
    print(json.dumps({'ready':True,'plan':plan,'manifest':manifest,'approval':approval}),flush=True)
    imported=False;recovery=None;attempt=None;completed=set();activities={}
    for line in sys.stdin:
        require(len(line)<=8192,'host_request_limit')
        request=json.loads(line);action=request.get('action');payload=request.get('payload',{})
        if action=='snapshot':result=snapshot(plan)
        else:
            require(not args.inspect and os.environ.get('PSF_DEPLOY_ENABLED')=='true','host_inspection_only')
            if action=='checkpoint':
                require(recovery is None and set(payload)=={'configurationDigest'},'host_checkpoint_once')
                before=native({'action':'snapshot'})
                require(before['configurationDigest']==payload['configurationDigest'],'host_checkpoint_configuration_changed')
                attempt=Path(tempfile.mkdtemp(prefix='attempt-',dir=base));attempt.chmod(0o700)
                recovery={'phase':'checkpointed','commit':args.sha,'manifestDigest':digest(manifest),'nativeStageBefore':before['stage'],'runtimeBefore':inspect([k+'-'+plan['serviceUuid'] for k in ORDER]),'events':[]}
                write_recovery(attempt/'recovery.json',recovery)
                result={'checkpointSaved':True}
            elif action=='import':
                require(recovery is not None,'host_checkpoint_required')
                require(payload=={'commit':args.sha},'host_import_source')
                bundle=base/manifest['bundle']['file'];load=attempt/'load.tar'
                recovery['canonicalBundleDigest']=canonical_bundle(bundle,manifest,load);recovery['phase']='import_requested';write_recovery(attempt/'recovery.json',recovery)
                try:command(['docker','image','load','--input',str(load)],timeout=900)
                finally:load.unlink(missing_ok=True)
                imported_images(manifest);imported=True;result={'imagesVerified':True}
            elif action=='deploy':
                require(imported,'host_import_required');validate_deploy_payload(payload,args.sha)
                require(payload['imageId']==manifest['images'][payload['kind']]['id'],'host_deploy_image_mismatch')
                imported_images(manifest)
                require(payload['kind']==ORDER[len(completed)],'host_application_order')
                recovery['phase']='deploy_requested_'+payload['kind'];recovery['events'].append({'action':'deploy',**payload});write_recovery(attempt/'recovery.json',recovery)
                result=native(dict(payload,action='deploy',reference=manifest['images'][payload['kind']]['reference']))
                activities[result['activityId']]=payload['kind'];recovery['events'].append({'activityId':result['activityId'],'kind':payload['kind']});write_recovery(attempt/'recovery.json',recovery)
                service_path=Path('/data/coolify/services')/plan['serviceUuid'];service_path.chmod(0o700);(service_path/'.env').chmod(0o600)
            elif action=='operation':
                require(set(payload)=={'activityId'} and type(payload['activityId']) is int and payload['activityId']>0,'host_activity_required')
                result=native(dict(payload,action='operation'))
                require(payload['activityId'] in activities,'host_activity_not_this_release')
                if result['status']=='finished':
                    kind=activities[payload['activityId']]
                    before=next(c for c in recovery['runtimeBefore'] if c['Name']=='/'+kind+'-'+plan['serviceUuid'])
                    verify_effective_environment(recovery['nativeStageBefore'],before,inspect([kind+'-'+plan['serviceUuid']])[0],kind)
                    completed.add(kind);recovery['phase']='completed_'+kind;write_recovery(attempt/'recovery.json',recovery)
            elif action=='finish':
                require(payload=={'commit':args.sha} and completed==set(ORDER),'host_release_incomplete')
                current=snapshot(plan)
                require(all(app['sourceCommit']==args.sha and app['imageId']==manifest['images'][app['kind']]['id'] and app['healthy'] and app['scopedEnvironment'] for app in current['apps']),'host_final_runtime_mismatch')
                recovery['phase']='finished';recovery['finalPublicSnapshot']=current;write_recovery(attempt/'recovery.json',recovery);result={'releaseRecorded':True}
            else:raise ReleaseError('host_action_forbidden')
        print(json.dumps({'result':result}),flush=True)


if __name__=='__main__':
    try:serve()
    except Exception as error:
        # Never dump provider responses, decrypted settings, subprocess output or tracebacks.
        code=str(error) if isinstance(error,ReleaseError) else 'host_operation_failed'
        print(json.dumps({'error':code}),flush=True);sys.exit(1)
