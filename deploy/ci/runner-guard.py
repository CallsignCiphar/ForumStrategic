#!/usr/bin/env python3
"""Fail closed before repository code runs; print bounded metadata only."""
import grp
import json
import os
import socket
from pathlib import Path
import subprocess
import sys

REPOSITORY = 'yaseenayub97/ForumStrategic'
MAX_MEMORY = 4 * 1024**3

def problems(state):
    errors = []
    if state['platform'] != 'linux' or state['uid'] == 0 or state['user'] != 'psf-ci':
        errors.append('unapproved_runner_identity')
    if set(state['groups']) & {'root', 'sudo', 'docker', 'lxd', 'adm'}:
        errors.append('privileged_group')
    if state['dockerHost'] != f"unix:///run/user/{state['uid']}/docker.sock":
        errors.append('wrong_docker_socket')
    if 'name=rootless' not in state['dockerSecurity']:
        errors.append('docker_is_not_rootless')
    if state['cgroupVersion'] != '2' or state['cgroupDriver'] != 'systemd':
        errors.append('unbounded_docker_cgroups')
    if not isinstance(state['memoryMax'], int) or not 0 < state['memoryMax'] <= MAX_MEMORY:
        errors.append('missing_memory_cap')
    if not 0 < state['cpuCores'] <= 2:
        errors.append('missing_cpu_cap')
    if state['productionNetworkReachable']:
        errors.append('production_network_accessible')
    if state['productionReadable']:
        errors.append('production_files_accessible')
    if state['freeBytes'] < 40 * 1024**3:
        errors.append('insufficient_disk_headroom')
    if state['repository'] and state['repository'] != REPOSITORY:
        errors.append('wrong_repository')
    if state['event'] and state['event'] not in {'pull_request', 'push', 'workflow_dispatch'}:
        errors.append('privileged_or_unknown_trigger')
    if state['fork']:
        errors.append('fork_source_forbidden')
    if state['deploymentSecretsPresent']:
        errors.append('deployment_credentials_present')
    return errors

def collect():
    import pwd
    uid = os.getuid()
    info = json.loads(subprocess.check_output(['docker', 'info', '--format', '{{json .}}'], timeout=20))
    cgroup = Path(f'/sys/fs/cgroup/user.slice/user-{uid}.slice')
    memory = (cgroup / 'memory.max').read_text().strip()
    quota, period = (cgroup / 'cpu.max').read_text().split()
    event_path = os.environ.get('GITHUB_EVENT_PATH')
    event = json.loads(Path(event_path).read_text()) if event_path else {}
    head = event.get('pull_request', {}).get('head', {}).get('repo', {}).get('full_name')
    stat = os.statvfs('/srv/psf-ci')
    network_reachable = False
    for host, port in [('127.0.0.1', 8000), ('103.73.102.158', 443)]:
        try:
            connection = socket.create_connection((host, port), 1)
            connection.close()
            network_reachable = True
        except OSError:
            pass
    return dict(platform=sys.platform, uid=uid, user=pwd.getpwuid(uid).pw_name,
        groups=[grp.getgrgid(g).gr_name for g in os.getgroups()],
        dockerHost=os.environ.get('DOCKER_HOST', ''), dockerSecurity=info.get('SecurityOptions', []),
        cgroupVersion=info.get('CgroupVersion'), cgroupDriver=info.get('CgroupDriver'),
        memoryMax=int(memory) if memory.isdigit() else None,
        cpuCores=int(quota)/int(period) if quota.isdigit() else 0,
        productionNetworkReachable=network_reachable,
        productionReadable=any(os.access(p, os.R_OK) for p in ['/var/run/docker.sock', '/data/coolify', '/var/lib/docker', '/root']),
        freeBytes=stat.f_bavail*stat.f_frsize,
        repository=os.environ.get('GITHUB_REPOSITORY', ''), event=os.environ.get('GITHUB_EVENT_NAME', ''),
        fork=bool(head and head != REPOSITORY),
        deploymentSecretsPresent=any(os.environ.get(k) for k in ['COOLIFY_TOKEN','RESEND_API_KEY','TURNSTILE_SECRET_KEY']))

def main():
    try:
        errors = problems(collect())
    except Exception:
        errors = ['runner_guard_inspection_failed']
    print(json.dumps(dict(schemaVersion=1, passed=not errors, reasonCodes=errors)))
    return bool(errors)

if __name__ == '__main__':
    sys.exit(main())
