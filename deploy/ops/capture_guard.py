#!/usr/bin/env python3
"""Own one exact container pause; recover on capture death or deadline.

The controller holds the only write end of stdin. A detached session survives
terminal/process-group termination. This is not protection from host/Docker
failure or an operator killing the guard itself.
"""
import json
import re
import select
import signal
import subprocess
import sys
import time


def docker(*args):
    result = subprocess.run(['docker', *args], stdin=subprocess.DEVNULL,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)
    if result.returncode:
        raise RuntimeError('Container command failed')
    return result.stdout


def state(container):
    return json.loads(docker('inspect', '--format', '{{json .State}}', container))


def supervise(container, seconds):
    if not re.fullmatch('[a-f0-9]{64}', container) or not 1 <= seconds <= 600:
        raise ValueError('Use an exact container ID and bounded deadline')
    initial = state(container)
    if not initial['Running'] or initial.get('Paused'):
        raise ValueError('Container must be running and unpaused')
    owns_pause = False
    released = False

    def interrupted(_number, _frame):
        raise InterruptedError('Guard interrupted')

    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, interrupted)
    try:
        # Claim recovery responsibility before issuing pause: a timed-out Docker
        # client may still have completed its server-side command.
        owns_pause = True
        docker('pause', container)
        if not state(container).get('Paused'):
            raise RuntimeError('Pause was not confirmed')
        sys.stdout.buffer.write(b'P\n')
        sys.stdout.buffer.flush()
        deadline = time.monotonic() + seconds
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            if select.select([sys.stdin.buffer], [], [], remaining)[0]:
                # EOF means the capture died. Only explicit release is success.
                released = sys.stdin.buffer.read(1) == b'R'
                break
    finally:
        if owns_pause:
            resumed = False
            for _ in range(3):
                try:
                    current = state(container)
                    if current.get('Paused'):
                        docker('unpause', container)
                    current = state(container)
                    if current['Running'] and not current.get('Paused'):
                        resumed = True
                        break
                except Exception:
                    continue
            if not resumed:
                print('URGENT: inspect and recover the exact PSF API container ' + container,
                      file=sys.stderr, flush=True)
                raise RuntimeError('Container recovery could not be confirmed')
    return 0 if released else 2


if __name__ == '__main__':
    try:
        sys.exit(supervise(sys.argv[1], float(sys.argv[2])))
    except Exception:
        print('PSF capture guard failed; snapshot is invalid.', file=sys.stderr)
        sys.exit(1)
