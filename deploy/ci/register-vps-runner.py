#!/usr/bin/env python3
"""Register/start only the owner-approved repository worker; read token without echo."""
import getpass
import hashlib
import json
import os
from pathlib import Path
import pwd
import re
import subprocess

BASE=Path('/srv/psf-ci')
REPOSITORY='https://github.com/yaseenayub97/ForumStrategic'
DIGEST='baebf204307bac6193480852732f0aba2ae97b6c5597c244f4d5558390147c40'

def main():
    if os.geteuid()!=0:
        raise SystemExit('requires_scoped_administration')
    user=pwd.getpwnam('psf-ci')
    if user.pw_dir!=str(BASE) or user.pw_uid!=1001:
        raise SystemExit('unexpected_worker_identity')
    if (BASE/'runner/.runner').exists():
        raise SystemExit('refusing_to_replace_existing_registration')
    digest=hashlib.sha256()
    with (BASE/'runner-download.tar.gz').open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024**2),b''):
            digest.update(chunk)
    if digest.hexdigest()!=DIGEST:
        raise SystemExit('official_download_digest_mismatch')
    token=getpass.getpass('Repository runner registration token: ')
    if not re.fullmatch(r'[A-Za-z0-9_=-]{20,256}',token):
        raise SystemExit('invalid_registration_input')
    environment={
        'PATH':'/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
        'XDG_RUNTIME_DIR':f'/run/user/{user.pw_uid}',
        'DBUS_SESSION_BUS_ADDRESS':f'unix:path=/run/user/{user.pw_uid}/bus',
        'DOCKER_HOST':f'unix:///run/user/{user.pw_uid}/docker.sock',
        'ACTIONS_RUNNER_INPUT_TOKEN':token
    }
    os.umask(0o077)
    result=subprocess.run(['runuser','-u','psf-ci','--',str(BASE/'runner/config.sh'),
        '--url',REPOSITORY,'--name','psf-vps-rootless-01','--labels','psf-ci',
        '--work','_work','--unattended'],cwd=BASE/'runner',env=environment,timeout=120)
    environment.pop('ACTIONS_RUNNER_INPUT_TOKEN')
    token=None
    if result.returncode:
        raise SystemExit('runner_configuration_failed')
    for name in ['.runner','.credentials','.credentials_rsaparams']:
        target=BASE/'runner'/name
        if target.exists():
            os.chmod(target,0o600)
    for command in [['daemon-reload'],['enable','--now','psf-ci-runner.service']]:
        subprocess.run(['runuser','-u','psf-ci','--','systemctl','--user',*command],
            env=environment,check=True,timeout=30)
    print(json.dumps({'registered':True,'repository':'yaseenayub97/ForumStrategic','started':True,'productionCredentialsProvided':False}))

if __name__=='__main__':
    main()
