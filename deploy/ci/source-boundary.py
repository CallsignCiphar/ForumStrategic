#!/usr/bin/env python3
"""Reject secret-bearing files and high-confidence credential formats in source."""
import pathlib,re,subprocess,sys
root=pathlib.Path(__file__).resolve().parents[2]
files=subprocess.check_output(['git','ls-files','-z','--cached','--others','--exclude-standard'],cwd=root).decode().split('\0')
violations=[]
patterns=[re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),re.compile(rb'(?<![A-Za-z0-9])gh[pousr]_[A-Za-z0-9]{30,}'),re.compile(rb'(?<![A-Za-z0-9])github_pat_[A-Za-z0-9_]{40,}'),re.compile(rb'(?<![A-Za-z0-9])AKIA[0-9A-Z]{16}(?![A-Za-z0-9])')]
for name in set(files):
 if not name:continue
 p=root/name
 if not p.is_file() or p.is_symlink():continue
 if p.name=='.env' or p.name.endswith('.local.md') or (p.name.startswith('.env') and p.name!='.env.example') or name.startswith(('media/','dist/','articles/scraped_articles/')):
  violations.append((name,'private/generated artifact'));continue
 if p.stat().st_size>2_000_000:continue
 data=p.read_bytes()
 if b'\0' in data:continue
 if any(pattern.search(data) for pattern in patterns):violations.append((name,'credential-shaped value'))
for name,reason in sorted(violations):print(name+': '+reason)
if violations:sys.exit(1)
print('Source credential/artifact boundary passed. This complements provider secret scanning, not a proof that all secrets are absent.')
