#!/usr/bin/env python3
"""Root-only, PSF-specific host preparation. No token, registration or deployment.
Requires the owner-authorised production-VPS plan. Never run from a CI job.
"""
import json
import os
from pathlib import Path
import pwd
import shutil
import subprocess
import sys

ACCOUNT = 'psf-ci'
BASE = Path('/srv/psf-ci')
PUBLIC_IP = '103.73.102.158'

def run(*args):
    subprocess.run(args, check=True, timeout=60)

def write(path, data, mode=0o644, uid=0, gid=0):
    path = Path(path)
    if path.is_symlink() or any(parent.is_symlink() for parent in path.parents):
        raise SystemExit('refusing_symlink_destination')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data)
    os.chmod(path, mode)
    os.chown(path, uid, gid)

def main():
    if os.geteuid() != 0 or sys.platform != 'linux':
        raise SystemExit('requires_scoped_root_provisioning')
    for binary in ['nft', 'newuidmap', 'newgidmap', 'slirp4netns', 'dockerd-rootless-setuptool.sh']:
        if not shutil.which(binary):
            raise SystemExit('missing_prerequisite_'+binary)
    try:
        user = pwd.getpwnam(ACCOUNT)
    except KeyError:
        if BASE.exists():
            raise SystemExit('refusing_existing_unowned_home')
        run('useradd', '--create-home', '--user-group', '--home-dir', str(BASE), '--shell', '/usr/sbin/nologin', ACCOUNT)
        user = pwd.getpwnam(ACCOUNT)
    if user.pw_dir != str(BASE) or user.pw_shell != '/usr/sbin/nologin' or user.pw_uid < 1001:
        raise SystemExit('account_identity_mismatch')
    if any((BASE/'runner'/name).exists() for name in ['.runner', '.credentials']):
        raise SystemExit('already_registered_use_scoped_maintenance')
    uid, gid = user.pw_uid, user.pw_gid
    run('chmod', '0700', str(BASE))
    for kind in ['subuid','subgid']:
        if not any(line.startswith(ACCOUNT+':') and int(line.split(':')[2]) >= 65536 for line in Path('/etc/'+kind).read_text().splitlines()):
            raise SystemExit('missing_subordinate_ids')
    for folder in ['.config', '.config/docker', '.config/systemd', '.config/systemd/user', 'runner']:
        target=BASE/folder
        target.mkdir(exist_ok=True)
        os.chown(target, uid, gid)
        os.chmod(target, 0o700)
    write(BASE/'.config/docker/daemon.json', json.dumps({
        'log-driver':'local','log-opts':{'max-size':'10m','max-file':'2'},
        'default-address-pools':[{'base':'10.241.0.0/16','size':24}],
        'default-network-opts':{'bridge':{'com.docker.network.bridge.host_binding_ipv4':'127.0.0.1'}},
        'builder':{'gc':{'enabled':True,'defaultKeepStorage':'12GB'}}
    },indent=2)+'\n',0o600,uid,gid)
    identities = [str(uid)]
    for line in Path('/etc/subuid').read_text().splitlines():
        if line.startswith(ACCOUNT+':'):
            _, start, count = line.split(':')
            identities.append(f'{int(start)}-{int(start)+int(count)-1}')
    uid_scope = '{ '+', '.join(identities)+' }'
    write('/etc/psf-ci/network.nft',f"""table inet psf_ci {{
 chain output {{
  type filter hook output priority -5; policy accept;
  meta skuid {uid_scope} ip daddr 127.0.0.0/8 udp dport 53 accept
  meta skuid {uid_scope} ip daddr 127.0.0.0/8 tcp dport {{ 53, 3011, 4000, 4110, 5433, 32768-65535 }} accept
  meta skuid {uid_scope} ip6 daddr ::1 tcp dport {{ 3011, 4000, 4110, 5433, 32768-65535 }} accept
  meta skuid {uid_scope} ip daddr {{ 0.0.0.0/8, 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, 192.168.0.0/16, {PUBLIC_IP} }} reject
  meta skuid {uid_scope} ip6 daddr {{ ::1, fc00::/7, fe80::/10 }} reject
 }}
}}
""",0o600)
    write('/etc/systemd/system/psf-ci-network.service',f"""[Unit]
Description=PSF CI account egress boundary
Before=user@{uid}.service
[Service]
Type=oneshot
RemainAfterExit=yes
ExecStartPre=-/usr/sbin/nft delete table inet psf_ci
ExecStart=/usr/sbin/nft -f /etc/psf-ci/network.nft
ExecStop=/usr/sbin/nft delete table inet psf_ci
[Install]
WantedBy=multi-user.target
""")
    write(f'/etc/systemd/system/user-{uid}.slice.d/psf-ci.conf',"""[Slice]
CPUAccounting=yes
CPUQuota=200%
CPUWeight=10
MemoryAccounting=yes
MemoryHigh=3G
MemoryMax=4G
MemorySwapMax=0
IOAccounting=yes
IOWeight=10
TasksMax=2048
""")
    write(f'/etc/systemd/system/user@{uid}.service.d/psf-ci.conf',f"""[Unit]
Requires=psf-ci-network.service
BindsTo=psf-ci-network.service
After=psf-ci-network.service
[Service]
Delegate=cpu cpuset io memory pids
PrivateTmp=yes
ProtectSystem=strict
ReadWritePaths={BASE} /run/user/{uid}
ProtectHome=tmpfs
BindPaths=/run/user/{uid}
InaccessiblePaths=-/data -/var/lib/docker -/root -/home -/run/docker.sock -/var/run/docker.sock
UMask=0077
""")
    write(BASE/'.config/systemd/user/psf-ci-runner.service',f"""[Unit]
Description=PSF repository-only rootless build worker
Requires=docker.service
After=docker.service
[Service]
WorkingDirectory={BASE}/runner
ExecStart={BASE}/runner/run.sh
Restart=on-failure
RestartSec=10
Environment=DOCKER_HOST=unix:///run/user/{uid}/docker.sock
Environment=NEXT_TELEMETRY_DISABLED=1
Environment=NODE_OPTIONS=--max-old-space-size=1536
Environment=ACTIONS_RUNNER_HOOK_JOB_STARTED=/usr/local/libexec/psf-ci/job-start.sh
Environment=ACTIONS_RUNNER_HOOK_JOB_COMPLETED=/usr/local/libexec/psf-ci/job-completed.sh
NoNewPrivileges=yes
Nice=10
UMask=0077
[Install]
WantedBy=default.target
""")
    for filename in ['runner-guard.py','job-start.sh','job-completed.sh']:
        source=Path(__file__).parent/filename
        write('/usr/local/libexec/psf-ci/'+filename,source.read_text(),0o755)
    run('nft','--check','--file','/etc/psf-ci/network.nft')
    if subprocess.run(['nft','list','table','inet','psf_ci'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=10).returncode == 0:
        subprocess.run(['nft','--file','-'],input='flush table inet psf_ci\n'+Path('/etc/psf-ci/network.nft').read_text(),text=True,check=True,timeout=10)
    run('systemctl','daemon-reload')
    run('systemctl','enable','--now','psf-ci-network.service')
    run('loginctl','enable-linger',ACCOUNT)
    run('systemctl','start',f'user@{uid}.service')
    print(json.dumps({'prepared':True,'account':ACCOUNT,'uid':uid,'runnerRegistered':False,'productionDockerChanged':False}))

if __name__ == '__main__':
    main()
