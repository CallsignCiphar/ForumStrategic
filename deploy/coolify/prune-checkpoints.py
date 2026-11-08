#!/usr/bin/env python3
"""Daily staging-only expiry of encrypted release checkpoints; no live data access."""
import os
from pathlib import Path
import re
import stat
import sys
import time

def prune(base,now=None,owner_uid=0):
    base=Path(base);now=time.time() if now is None else now
    info=base.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid!=owner_uid or info.st_mode&0o077:raise ValueError('checkpoint_directory_permissions')
    removed=0
    with os.scandir(base) as entries:
        for entry in entries:
            if not re.fullmatch('[a-f0-9]{64}\\.dump\\.gpg',entry.name):continue
            info=entry.stat(follow_symlinks=False)
            if stat.S_ISREG(info.st_mode) and info.st_uid==owner_uid and not info.st_mode&0o077 and now-info.st_mtime>=29*86400:
                os.unlink(entry.path);removed+=1
    return removed

if __name__=='__main__':
    if sys.argv[1:]!=['--staging'] or os.getuid()!=0:raise SystemExit('root_staging_prune_required')
    base=Path('/root/psf-release-checkpoints/staging')
    if base.exists():print('Expired staging release checkpoints removed:',prune(base))
