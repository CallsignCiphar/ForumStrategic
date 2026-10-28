#!/bin/bash
set -euo pipefail
# The same guard prevents cleanup from reaching Coolify's Docker engine.
timeout 40s python3 /usr/local/libexec/psf-ci/runner-guard.py
# Only unused objects in this new, dedicated rootless daemon are disposable.
timeout 120s docker container prune --force >/dev/null
timeout 120s docker image prune --force >/dev/null
timeout 120s docker volume prune --force >/dev/null
timeout 120s docker builder prune --force --keep-storage 12GB --filter until=24h >/dev/null
