#!/usr/bin/env python3
"""Host-independent rejection tests for the worker's production boundary."""
import importlib.util
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('runner_guard', root/'deploy/ci/runner-guard.py')
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)

def good():
    return dict(platform='linux', uid=1001, user='psf-ci', groups=['psf-ci'],
        dockerHost='unix:///run/user/1001/docker.sock', dockerSecurity=['name=seccomp','name=rootless'],
        cgroupVersion='2', cgroupDriver='systemd', memoryMax=4*1024**3, cpuCores=2,
        productionReadable=False, productionNetworkReachable=False, freeBytes=80*1024**3, repository=guard.REPOSITORY,
        event='pull_request', fork=False, deploymentSecretsPresent=False)

class RunnerBoundary(unittest.TestCase):
    def test_approved_limited_rootless_worker(self):
        self.assertEqual(guard.problems(good()), [])
    def test_root_and_other_accounts_are_rejected(self):
        for change in [dict(uid=0),dict(user='hmd5'),dict(platform='darwin')]:
            with self.subTest(change=change):
                state=good();state.update(change)
                self.assertIn('unapproved_runner_identity',guard.problems(state))
    def test_production_socket_and_rootful_daemon_are_rejected(self):
        for change,reason in [
            (dict(dockerHost='unix:///var/run/docker.sock'),'wrong_docker_socket'),
            (dict(dockerSecurity=['name=seccomp']),'docker_is_not_rootless'),
            (dict(productionReadable=True),'production_files_accessible')]:
            state=good();state.update(change);self.assertIn(reason,guard.problems(state))
    def test_privileged_groups_are_rejected(self):
        for group in ['root','sudo','docker','lxd','adm']:
            state=good();state['groups'].append(group)
            self.assertIn('privileged_group',guard.problems(state))
    def test_unlimited_or_excessive_resources_are_rejected(self):
        for change,reason in [
            (dict(memoryMax=None),'missing_memory_cap'),(dict(memoryMax=5*1024**3),'missing_memory_cap'),
            (dict(cpuCores=0),'missing_cpu_cap'),(dict(cpuCores=3),'missing_cpu_cap'),
            (dict(cgroupDriver='none'),'unbounded_docker_cgroups'),(dict(cgroupVersion='1'),'unbounded_docker_cgroups')]:
            state=good();state.update(change);self.assertIn(reason,guard.problems(state))
    def test_disk_pressure_stops_admission(self):
        state=good();state['freeBytes']=39*1024**3
        self.assertIn('insufficient_disk_headroom',guard.problems(state))
    def test_wrong_repo_fork_and_privileged_triggers_are_rejected(self):
        for change,reason in [
            (dict(repository='other/project'),'wrong_repository'),(dict(fork=True),'fork_source_forbidden'),
            (dict(event='pull_request_target'),'privileged_or_unknown_trigger'),
            (dict(event='workflow_run'),'privileged_or_unknown_trigger')]:
            state=good();state.update(change);self.assertIn(reason,guard.problems(state))
    def test_missing_network_boundary_is_rejected(self):
        state=good();state['productionNetworkReachable']=True
        self.assertIn('production_network_accessible',guard.problems(state))
    def test_deployment_credentials_are_rejected(self):
        state=good();state['deploymentSecretsPresent']=True
        self.assertIn('deployment_credentials_present',guard.problems(state))
    def test_host_preparation_is_not_run_by_a_ci_job(self):
        source=(root/'deploy/ci/provision-vps-runner.py').read_text()
        self.assertIn('already_registered_use_scoped_maintenance',source)
        self.assertIn('any(parent.is_symlink()',source)
        self.assertIn('Requires=psf-ci-network.service',source)
        self.assertIn('MemorySwapMax=0',source)
        self.assertIn('ProtectHome=tmpfs',source)
        self.assertIn('BindPaths=/run/user/{uid}',source)
        self.assertNotIn('systemctl restart docker',source)
        self.assertNotIn('usermod',source)

if __name__ == '__main__':
    unittest.main()
