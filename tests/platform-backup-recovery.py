#!/usr/bin/env python3
"""Disposable local encrypted backup + PostgreSQL66-migration restore rehearsal."""
import argparse, datetime, importlib.util, json, os, pathlib, secrets, shutil, subprocess, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('psf_backup',ROOT/'deploy/ops/backup.py');backup=importlib.util.module_from_spec(spec);spec.loader.exec_module(backup)
args=argparse.Namespace(db_container='forumstrategic-postgres-1',db_user='psf_owner',database='psf_platform_v1')
root=pathlib.Path(tempfile.mkdtemp(prefix='psf-recovery-',dir='/tmp'));root.chmod(0o700)
source=root/'snapshot';restored=root/'restored';repo=root/'repository';password=root/'password';password.write_text(secrets.token_urlsafe(48));password.chmod(0o600)
env={**os.environ,'PSF_RESTIC_BIN':'/tmp/psf-restic','RESTIC_REPOSITORY':str(repo),'RESTIC_PASSWORD_FILE':str(password),'RESTIC_CACHE_DIR':str(root/'cache')}
checks=0;created=False;scratch='psf_restore_'+secrets.token_hex(8)
def check(value):
    global checks
    assert value;checks+=1
def run(cmd,expected=0,stdin=None):
    r=subprocess.run(cmd,stdin=stdin,cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if r.returncode!=expected:
        (root/'failure.private.log').write_bytes(r.stdout+b'\n'+r.stderr);raise RuntimeError('Rehearsal step failed; private diagnostics retained in '+str(root))
    return r.stdout.decode()
try:
    before=backup.database_manifest(args)
    run(['python3','deploy/ops/backup.py','capture','--local-test','--database','psf_platform_v1','--db-container',args.db_container,'--db-user',args.db_user,'--archive',str(ROOT/'dist/platform-v1-archive'),'--media',str(ROOT/'media'),'--destination',str(source)])
    manifest=backup.verify(source);check(manifest['database']==before);check(before['archiveCount']==421);check(before['migrations']>=66)
    run(['/tmp/psf-restic','init']);run(['python3','deploy/ops/backup.py','upload','--source',str(source),'--local-test'])
    receipt=json.loads((root/'snapshot.receipt.json').read_text());check(receipt['localRepository']);snapshot=receipt['snapshot']
    run(['python3','deploy/ops/backup.py','restore-files','--snapshot',snapshot,'--destination',str(restored),'--local-test'])
    recovered=backup.verify(restored);check(recovered==manifest)
    # Both cryptographic checks and exact file-set checks must reject changed payloads.
    probe=restored/'media'/'unexpected-test-file';probe.write_text('unexpected');
    try:backup.verify(restored);raise AssertionError('Extra file accepted')
    except ValueError:checks+=1
    probe.unlink();target=restored/'database.dump';with_bytes=target.read_bytes();target.write_bytes(with_bytes+b'changed')
    try:backup.verify(restored);raise AssertionError('Corruption accepted')
    except ValueError:checks+=1
    target.write_bytes(with_bytes);check(backup.verify(restored)==manifest)
    # Never restore into an existing destination or accept a floating snapshot name.
    run(['python3','deploy/ops/backup.py','restore-files','--snapshot',snapshot,'--destination',str(restored),'--local-test'],expected=1);checks+=1
    run(['python3','deploy/ops/backup.py','restore-files','--snapshot','latest','--destination',str(root/'invalid'),'--local-test'],expected=1);checks+=1
    # Exact new scratch name; never reuse or overwrite a pre-existing database.
    backup.sql(args,'CREATE DATABASE '+scratch+' OWNER psf_owner TEMPLATE template0;',database='postgres');created=True
    with target.open('rb') as stream:
        run(['docker','exec','-i',args.db_container,'pg_restore','-U',args.db_user,'--role=psf_owner','--no-owner','--no-acl','--single-transaction','--exit-on-error','-d',scratch],stdin=stream)
    check(backup.database_manifest(args,scratch)==before)
    grants=backup.sql(args,(ROOT/'deploy/postgres-restore-grants.sql').read_text(),database=scratch)
    check(grants.splitlines()[-1]=='t|f|f|f|f')
    check(backup.sql(args,"select count(*) from pg_tables where schemaname='public' and tableowner<>'psf_owner';",database=scratch)=='0')
    check(backup.sql(args,"select has_table_privilege('psf_app','background_jobs','UPDATE'), has_table_privilege('psf_app','email_log','INSERT'), has_table_privilege('psf_app','users','SELECT');",database=scratch)=='t|t|t')
    check(backup.database_manifest(args)==before)
    # Start an isolated copy on4100; sources and SMTP remain local, so production is never contacted.
    env['PSF_RESTORE_DATABASE']=scratch;env['PSF_RESTORE_DIRECTORY']=str(restored)
    smoke=json.loads(run(['node','--env-file=backend/.env.local','--import','./backend/node_modules/tsx/dist/loader.mjs','tests/platform-restored-smoke.mts']).strip().splitlines()[-1]);check(smoke['passed'])
    result={'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'passed':True,'checks':checks,'productionChanged':False,'encryptedLocalRepository':True,'offsiteVerified':False,'pitrVerified':False,'archiveRowsUnchanged':421,'restoredMigrations':before['migrations'],'verifiedFiles':len(manifest['files']),'sourceArchiveDigestUnchanged':True,'applicationSmoke':smoke,'coverage':['consistent stopped-API capture of database and both data directories','Restic encryption, repository check, exact snapshot restore and byte hashes','extra/corrupt file rejection and existing-directory refusal','new scratch database schema/data restoration with audit append-only grants','restored API health, publication and anonymous access boundaries'],'remaining':['separate offsite provider, credentials and deletion/retention test','seven-day continuous WAL/PITR and quarterly production-shaped restore','production capture/drain duration and host-failure supervision (local watchdog separately accepted)']}
    (ROOT/'docs/platform-v1/backup-restore-verification.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
finally:
    if created:backup.sql(args,'DROP DATABASE '+scratch+' WITH (FORCE);',database='postgres')
    # Private snapshots/keys are disposable QA data, never retained in the repository.
    if not (root/'failure.private.log').exists():shutil.rmtree(root)
