#!/usr/bin/env python3
"""PSF consistent capture, encrypted upload and verified restore to NEW directories.
Never restores over a database or activates a recovered service.
"""
import argparse, contextlib, datetime, fcntl, hashlib, json, os, pathlib, re, select, shutil, signal, subprocess, sys
TAG='psf-platform-v1'
def require(value,message):
    if not value: raise ValueError(message)
def run(args,output=None,cwd=None,timeout=180,input_data=None):
    result=subprocess.run(args,input=input_data,stdout=output or subprocess.PIPE,stderr=subprocess.PIPE,cwd=cwd,timeout=timeout)
    if result.returncode: raise RuntimeError('External command failed; inspect privately')
    return result.stdout if output is None else b''
def name(value):
    require(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,150}',value),'Invalid resource name');return value
def inspect(container):
    item=json.loads(run(['docker','inspect','--format','{{json .}}',name(container)]))
    require(item['State']['Running'],'Selected container is not running');return item
def sql(args,query,database=None):
    return run(['docker','exec','-i',args.db_container,'psql','-X','-q','-t','-A','-U',args.db_user,'-d',database or args.database,'-v','ON_ERROR_STOP=1'],input_data=query.encode()).decode().strip()
def database_manifest(args,database=None):
    return json.loads(sql(args,"""set timezone='UTC';
select json_build_object(
'archiveCount',(select count(*) from posts where source='archive'),
'archiveDigest',(select md5(string_agg(row_to_json(p)::text,'' order by id)) from posts p where source='archive'),
'users',(select count(*) from users),'audit',(select count(*) from audit_log),
'submissions',(select count(*) from submissions),'privateFiles',(select count(*) from private_files),
'migrations',(select count(*) from drizzle.__drizzle_migrations),
'migrationDigest',(select md5(string_agg(hash,',' order by id)) from drizzle.__drizzle_migrations));""",database))
def hash_file(path):
    digest=hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda:stream.read(1048576),b''):digest.update(chunk)
    return digest.hexdigest()
def inventory(directory):
    files={}
    for path in sorted(directory.rglob('*')):
        require(not path.is_symlink(),'Backup payload must not contain symbolic links')
        if path.is_dir():continue
        require(path.is_file(),'Unsupported backup payload entry')
        if path.name=='manifest.json' and path.parent==directory:continue
        files[str(path.relative_to(directory))]={'bytes':path.stat().st_size,'sha256':hash_file(path)}
    return files
def verify(directory):
    require(directory.is_dir() and not directory.is_symlink(),'Backup directory unavailable')
    manifest=json.loads((directory/'manifest.json').read_text())
    require(manifest.get('format')==1 and manifest.get('platform')==TAG,'Not a PSF snapshot')
    require(inventory(directory)==manifest['files'],'Snapshot contents differ from the manifest')
    require((directory/'database.dump').is_file() and (directory/'articles').is_dir() and (directory/'media').is_dir(),'Snapshot is incomplete')
    return manifest
def new_directory(value):
    path=pathlib.Path(value).absolute();require(not path.exists() and not path.is_symlink(),'Destination must be a NEW directory')
    require(path.parent.is_dir(),'Destination parent must exist');path.mkdir(mode=0o700);return path
def require_quiet_database(args):
    # Hidden activity is NULL and deliberately fails closed. Production should
    # use an operator role allowed to see pg_stat_activity, never psf_app.
    active=sql(args,"""select count(*) from pg_stat_activity
where datname=current_database() and pid<>pg_backend_pid()
and backend_type='client backend'
and (state is distinct from 'idle' or xact_start is not null);""")
    require(active=='0','Database has active, open or unobservable transactions; drain writers before capture')

class PausedAPI:
    def __init__(self,container,seconds,lock_fd=None):
        self.container=container;self.seconds=seconds;self.lock_fd=lock_fd;self.process=None
    def __enter__(self):
        command=[sys.executable,str(pathlib.Path(__file__).with_name('capture_guard.py')),self.container,str(self.seconds)]
        self.process=subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
            start_new_session=True,close_fds=True,pass_fds=(() if self.lock_fd is None else (self.lock_fd,)))
        try:
            require(bool(select.select([self.process.stdout],[],[],35)[0]),'Capture guard startup timed out')
            require(self.process.stdout.readline()==b'P\n','Capture guard did not confirm the pause')
        except BaseException:
            self.release();raise
        return self
    def release(self):
        if not self.process:return
        try:
            self.process.stdin.write(b'R');self.process.stdin.flush()
        except (BrokenPipeError,OSError):pass
        finally:
            try:self.process.stdin.close()
            except (BrokenPipeError,OSError):pass
        code=self.process.wait(timeout=70)
        self.process.stdout.close();self.process=None
        require(code==0,'Capture guard interrupted or timed out; do not upload this incomplete capture')
    def __exit__(self,*_):self.release()

def capture(args):
    for value in [args.db_container,args.db_user,args.database]:name(value)
    require(args.database in ('psf','psf_staging','psf_platform_v1'),'Unexpected source database')
    info=inspect(args.db_container);require('postgres' in info['Config']['Image'],'Database container must be PostgreSQL')
    api=None
    if args.local_test:
        require(args.database=='psf_platform_v1' and args.db_container=='forumstrategic-postgres-1','Local capture must use the isolated QA database')
        require(args.archive and args.media,'Local capture requires exact archive/media paths')
        import socket
        with socket.socket() as sock:require(sock.connect_ex(('127.0.0.1',4000))!=0,'Stop the local API before capture')
    else:
        require(args.api_container,'Capture needs the exact PSF API container');api=inspect(args.api_container)
        require(not api['State'].get('Paused'),'API was already paused; inspect before capture')
        mounts={m['Destination']:m.get('Name') for m in api['Mounts'] if m['Type']=='volume'}
        require(mounts.get('/app/articles')==args.articles_volume and mounts.get('/app/media')==args.media_volume,'API does not have the expected PSF volumes')
    require(30<=args.max_pause_seconds<=600,'Pause deadline must be30–600 seconds')
    destination=new_directory(args.destination)
    def interrupted(_s,_f):raise InterruptedError('Capture interrupted')
    previous={s:signal.signal(s,interrupted) for s in (signal.SIGTERM,signal.SIGINT)}
    try:
        with PausedAPI(api['Id'],args.max_pause_seconds,getattr(args,'_lock_fd',None)) if api else contextlib.nullcontext():
            require_quiet_database(args)
            before=database_manifest(args)
            with (destination/'database.dump').open('xb') as stream:
                run(['docker','exec',args.db_container,'pg_dump','-U',args.db_user,'-d',args.database,'--format=custom','--no-owner','--no-acl'],output=stream)
            if api:
                for folder in ('articles','media'):run(['docker','cp',api['Id']+':/app/'+folder,str(destination/folder)])
            else:
                for folder,source in [('articles',args.archive),('media',args.media)]:
                    source=pathlib.Path(source).resolve();require(source.is_dir(),'Source volume not found')
                    require(source!=destination and source not in destination.parents and destination not in source.parents,'Source/destination overlap')
                    shutil.copytree(source,destination/folder,symlinks=True)
            require(database_manifest(args)==before,'Source changed during capture; snapshot incomplete')
    finally:
        for s,handler in previous.items():signal.signal(s,handler)
    manifest={'format':1,'platform':TAG,'capturedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'database':before,'apiImage':api['Config']['Image'] if api else 'local-production-build','localTest':args.local_test,'files':inventory(destination)}
    (destination/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');verify(destination)
    print(json.dumps({'captured':True,'files':len(manifest['files']),'archiveRows':before['archiveCount'],'localTest':args.local_test}))
def restic_args(local_test):
    repository=os.environ.get('RESTIC_REPOSITORY','');require(repository,'Set RESTIC_REPOSITORY privately')
    password=os.environ.get('RESTIC_PASSWORD_FILE','');require(password,'Set RESTIC_PASSWORD_FILE privately')
    path=pathlib.Path(password);require(path.is_file() and not path.is_symlink() and path.stat().st_mode&0o077==0,'Repository password file must be private (0600)')
    if local_test:require(repository.startswith(('/tmp/psf-','/private/tmp/psf-')),'Local test repository must be inside /tmp/psf-*')
    else:require(repository.startswith(('s3:https://','sftp:','rest:https://')),'Production snapshots need a separately hosted encrypted repository')
    return [os.environ.get('PSF_RESTIC_BIN','restic')]
def upload(args):
    directory=pathlib.Path(args.source).resolve();manifest=verify(directory)
    require(args.local_test or not manifest.get('localTest'),'Do not upload QA data to production storage')
    command=restic_args(args.local_test);run(command+['snapshots','--json'],timeout=90)
    lines=run(command+['backup','--json','--tag',TAG,'--host','psf-platform','--group-by','host,tags','.'],cwd=directory,timeout=3600).decode().splitlines()
    rows=[json.loads(line) for line in lines if line.strip()];snapshot=next((r.get('snapshot_id') for r in rows if r.get('message_type')=='summary'),None)
    require(snapshot and re.fullmatch('[a-f0-9]{64}',snapshot),'Backup did not return a snapshot ID');run(command+['check'],timeout=3600)
    receipt={'uploadedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'snapshot':snapshot,'verifiedStructure':True,'archiveRows':manifest['database']['archiveCount'],'localRepository':args.local_test}
    (directory.parent/(directory.name+'.receipt.json')).write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps(receipt))
def restore_files(args):
    require(re.fullmatch('[a-f0-9]{64}',args.snapshot),'Use an exact full snapshot ID')
    command=restic_args(args.local_test);snapshot=json.loads(run(command+['snapshots','--json',args.snapshot]))
    require(len(snapshot)==1 and TAG in snapshot[0].get('tags',[]),'Snapshot does not belong to PSF')
    destination=new_directory(args.destination);run(command+['restore',args.snapshot,'--target',str(destination),'--verify'],timeout=3600)
    manifest=verify(destination);print(json.dumps({'restoredFiles':True,'archiveRows':manifest['database']['archiveCount'],'files':len(manifest['files']),'databaseRestoreStillRequired':True}))
def main():
    os.umask(0o077);parser=argparse.ArgumentParser(description=__doc__);commands=parser.add_subparsers(dest='command',required=True)
    p=commands.add_parser('capture');p.add_argument('--destination',required=True);p.add_argument('--db-container',required=True);p.add_argument('--db-user',default='postgres');p.add_argument('--database',default='psf');p.add_argument('--api-container');p.add_argument('--articles-volume',default='psf-articles');p.add_argument('--media-volume',default='psf-media');p.add_argument('--local-test',action='store_true');p.add_argument('--archive');p.add_argument('--media');p.add_argument('--max-pause-seconds',type=int,default=300)
    p=commands.add_parser('upload');p.add_argument('--source',required=True);p.add_argument('--local-test',action='store_true')
    p=commands.add_parser('restore-files');p.add_argument('--snapshot',required=True);p.add_argument('--destination',required=True);p.add_argument('--local-test',action='store_true')
    p=commands.add_parser('verify');p.add_argument('--source',required=True)
    args=parser.parse_args()
    if args.command=='verify':manifest=verify(pathlib.Path(args.source).resolve());print(json.dumps({'verified':True,'files':len(manifest['files'])}));return
    fd=os.open(os.environ.get('PSF_BACKUP_LOCK','/tmp/psf-platform-backup.lock'),os.O_CREAT|os.O_RDWR|getattr(os,'O_NOFOLLOW',0),0o600)
    with os.fdopen(fd,'w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        args._lock_fd=lock.fileno()
        {'capture':capture,'upload':upload,'restore-files':restore_files}[args.command](args)
if __name__=='__main__':
    try:main()
    except Exception as exc:
        print('PSF backup operation failed: '+str(exc) if isinstance(exc,ValueError) else 'PSF backup operation failed; inspect the private environment and restore runbook.',file=sys.stderr);sys.exit(1)
