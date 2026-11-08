"""Exercise real find deletion only in disposable fixtures, never a VPS backup directory."""
import os
import pathlib
import subprocess
import tempfile
import time
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class StagingBackupRetention(unittest.TestCase):
    def test_only_owned_expired_regular_archives_are_pruned(self):
        source = (ROOT / 'deploy/staging-backup-volumes.sh').read_text()
        with tempfile.TemporaryDirectory() as temporary:
            base = pathlib.Path(temporary) / 'backups'
            base.mkdir()
            files = {
                'psf-files-20261001T000000Z.tar.gpg': 38,
                'psf-files-20261010T000000Z.tar.gpg': 29,
                'psf-files-20261011T000000Z.tar.gpg': 28,
                'psf-files-20261108T000000Z.tar.gpg': 0,
                'foreign-old.tar.gpg': 90,
                'psf-files-malformed.tar.gpg': 90,
            }
            for name, days in files.items():
                target = base / name
                target.write_text('disposable fixture')
                timestamp = time.time() - days * 86400 - 5
                os.utime(target, (timestamp, timestamp))
            outside = pathlib.Path(temporary) / 'outside'
            outside.write_text('preserve')
            link = base / 'psf-files-20000101T000000Z.tar.gpg'
            link.symlink_to(outside)
            nested = base / 'nested'
            nested.mkdir()
            (nested / 'psf-files-20000101T000000Z.tar.gpg').write_text('preserve')
            # No runtime override exists in the installed root script. Rewrite only
            # the fixed path in a disposable copy, then invoke its actual prune mode.
            script = pathlib.Path(temporary) / 'backup.sh'
            script.write_text(source.replace('base=/root/backups/psf-staging-files', 'base=' + str(base)))
            subprocess.run(['bash', str(script), '--prune'], check=True)
            self.assertFalse((base / list(files)[0]).exists())
            self.assertFalse((base / list(files)[1]).exists())
            self.assertTrue(all((base / name).exists() for name in list(files)[2:]))
            self.assertTrue(link.is_symlink())
            self.assertEqual(outside.read_text(), 'preserve')
            self.assertTrue((nested / 'psf-files-20000101T000000Z.tar.gpg').exists())
            self.assertNotEqual(subprocess.run(['bash', str(script), '--prune', 'extra'], capture_output=True).returncode, 0)


if __name__ == '__main__':
    unittest.main()
