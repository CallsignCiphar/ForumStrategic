#!/bin/bash
set -euo pipefail
timeout 40s python3 /usr/local/libexec/psf-ci/runner-guard.py
# Only unused anonymous scratch volumes in this private engine are disposable.
timeout 120s docker volume prune --force >/dev/null
