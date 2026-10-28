#!/usr/bin/env python3
"""Run only as the approved VPS CI account. Uses owned disposable containers."""
import argparse
import datetime
import json
import os
from pathlib import Path
import socket
import subprocess
import time
import tempfile
import urllib.error
import urllib.request

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--production-engine-id',required=True)
    parser.add_argument('--api-address',required=True)
    args=parser.parse_args()
    subprocess.run(['python3','/usr/local/libexec/psf-ci/runner-guard.py'],check=True,timeout=40)
    checks=[]
    def check(condition,label):
        if not condition:
            raise RuntimeError(label)
        checks.append(label)
    def docker(*command):
        return subprocess.check_output(['docker',*command],text=True,timeout=180).strip()
    def blocked(host,port):
        try:
            connection=socket.create_connection((host,port),2)
            connection.close()
            return False
        except OSError:
            return True
    check(os.getuid()!=0,'not_root')
    check(bool(os.statvfs('/').f_flag & os.ST_RDONLY),'root_filesystem_read_only')
    check(not bool(os.statvfs('/srv/psf-ci').f_flag & os.ST_RDONLY),'own_workspace_mount_writable')
    with tempfile.TemporaryFile(dir='/srv/psf-ci') as owned:
        owned.write(b'CI workspace proof')
        check(owned.tell()>0,'own_workspace_write_works')
    check(subprocess.run(['sudo','-n','true'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode!=0,'sudo_denied')
    for path in ['/data/coolify','/var/lib/docker','/var/run/docker.sock','/root','/home/hmd5']:
        check(not os.access(path,os.R_OK),'private_path_denied_'+path.rsplit('/',1)[-1])
    host_engine=subprocess.run(['docker','-H','unix:///var/run/docker.sock','info'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=10)
    check(host_engine.returncode!=0,'production_docker_engine_denied')
    engine=json.loads(docker('info','--format','{{json .}}'))
    check(engine['ID']!=args.production_engine_id,'independent_engine')
    check('name=rootless' in engine['SecurityOptions'],'rootless_engine')
    check(engine['CgroupDriver']=='systemd' and engine['CgroupVersion']=='2','cgroup_v2_systemd')
    check(not docker('ps','--all','--quiet'),'no_existing_containers')
    check(not docker('volume','ls','--quiet'),'no_existing_volumes')
    parent=Path(f'/sys/fs/cgroup/user.slice/user-{os.getuid()}.slice')
    check((parent/'memory.max').read_text().strip()=='4294967296','parent_4g_memory_cap')
    check((parent/'memory.swap.max').read_text().strip()=='0','parent_swap_disabled')
    quota,period=map(int,(parent/'cpu.max').read_text().split())
    check(quota/period==2,'parent_two_cpu_cap')
    for host,port,label in [
        ('127.0.0.1',8000,'local_management'),('127.0.0.1',8080,'local_management_proxy'),
        ('103.73.102.158',443,'production_public_host'),(args.api_address,4000,'production_private_api'),
        ('10.77.33.1',443,'other_project_private_network'),('169.254.169.254',80,'metadata_service')]:
        check(blocked(host,port),label+'_denied')
    for url in ['https://github.com/robots.txt','https://registry.npmjs.org/pnpm','https://registry-1.docker.io/v2/']:
        try:
            with urllib.request.urlopen(url,timeout=20) as response:
                response.read(1)
                code=response.status
        except urllib.error.HTTPError as error:
            code=error.code
        check(code in [200,401],'public_dependency_https_'+str(len(checks)))
    bounded=docker('run','--rm','--network','none','--memory','64m','--cpus','0.5','--pids-limit','64',
        'alpine:3.22','sh','-c','cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/cpu.max /sys/fs/cgroup/pids.max')
    values=bounded.splitlines()
    check(values[0]=='67108864','container_memory_cap')
    cpu_quota,cpu_period=map(int,values[1].split())
    check(cpu_quota/cpu_period==0.5,'container_cpu_cap')
    check(values[2]=='64','container_process_cap')
    net_probe = "const s=require('net').createConnection({host:process.argv[1],port:Number(process.argv[2])});s.setTimeout(2500);s.on('connect',()=>{s.destroy();process.exit(0)});s.on('error',()=>process.exit(1));s.on('timeout',()=>process.exit(1));"
    def mapped_connection(host,port):
        return subprocess.run(['docker','run','--rm','--network','host','--user','65532:65532','node:22-slim','node','-e',net_probe,host,str(port)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=180).returncode
    check(mapped_connection('github.com',443)==0,'mapped_container_user_public_network_works')
    for target, port in [('103.73.102.158',443),(args.api_address,4000)]:
        check(mapped_connection(target,port)!=0,'mapped_container_user_network_denied_'+str(port))
    with tempfile.TemporaryDirectory(prefix='psf-ci-build-',dir='/srv/psf-ci') as context:
        Path(context,'Dockerfile').write_text('FROM alpine:3.22\nRUN echo psf-ci-build-proof > /proof\n')
        tag='psf-ci:boundary-smoke'
        try:
            docker('build','--quiet','--tag',tag,context)
            check(docker('run','--rm','--network','none',tag,'cat','/proof')=='psf-ci-build-proof','rootless_image_build_and_run')
        finally:
            docker('image','rm',tag)
    name='psf-ci-boundary-'+str(os.getpid())
    created=False
    try:
        docker('run','--detach','--name',name,'--publish','127.0.0.1:5433:5432',
            '--memory','256m','--pids-limit','128','--env','POSTGRES_PASSWORD=ci-disposable-probe-only','postgres:17-alpine')
        created=True
        ready=False
        for _ in range(60):
            ready=subprocess.run(['docker','exec',name,'pg_isready','-h','127.0.0.1','-U','postgres'],
                stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=10).returncode==0
            if ready:
                break
            time.sleep(0.5)
        check(ready,'scratch_postgres_ready')
        check(not blocked('127.0.0.1',5433),'scratch_postgres_reachable')
        check(docker('port',name,'5432/tcp')=='127.0.0.1:5433','scratch_postgres_loopback_only')
        check(docker('exec',name,'psql','-U','postgres','-Atc','select 1')=='1','scratch_postgres_query')
    finally:
        if created:
            docker('rm','--force','--volumes',name)
    result=dict(schemaVersion=1,passed=True,checks=len(checks),passedChecks=checks,
        observedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        environment='vps-rootless-ci',productionMutation=False,applicationSecretsUsed=False,
        containerCleanupVerified=not bool(docker('ps','--all','--quiet')))
    print(json.dumps(result))

if __name__=='__main__':
    main()
