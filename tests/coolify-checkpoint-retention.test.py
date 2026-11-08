"""Prune only controller-owned expired ciphertexts in disposable directories."""
import importlib.util
import os
from pathlib import Path
import tempfile
import time
import unittest

class CheckpointRetention(unittest.TestCase):
    def test_private_expired_regular_checkpoint_only(self):
        path=Path(__file__).resolve().parents[1]/'deploy/coolify/prune-checkpoints.py'
        self.assertTrue(path.exists(),'Checkpoint retention is implemented')
        spec=importlib.util.spec_from_file_location('pruner',path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as temp:
            base=Path(temp)/'staging';base.mkdir(mode=0o700);now=time.time()
            for name,age in [('a'*64+'.dump.gpg',29*86400+1),('b'*64+'.dump.gpg',28*86400),('foreign.dump.gpg',99*86400)]:
                p=base/name;p.write_bytes(b'fixture');p.chmod(0o600);os.utime(p,(now-age,now-age))
            outside=Path(temp)/'outside';outside.write_text('preserve');(base/('c'*64+'.dump.gpg')).symlink_to(outside)
            nested=base/('d'*64+'.dump.gpg');nested.mkdir();(nested/'keep').write_text('preserve')
            self.assertEqual(module.prune(base,now=now,owner_uid=os.getuid()),1)
            self.assertFalse((base/('a'*64+'.dump.gpg')).exists());self.assertTrue((base/('b'*64+'.dump.gpg')).exists());self.assertTrue((base/'foreign.dump.gpg').exists());self.assertEqual(outside.read_text(),'preserve');self.assertTrue((nested/'keep').exists())
            base.chmod(0o755)
            with self.assertRaises(ValueError):module.prune(base,now=now,owner_uid=os.getuid())

if __name__=='__main__':unittest.main()
