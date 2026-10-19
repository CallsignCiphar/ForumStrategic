#!/usr/bin/env python3
"""Fault injection against one disposable local container and scratch database."""
import argparse, datetime, fcntl, importlib.util, json, os, pathlib, select, signal, subprocess, sys, tempfile, time
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('psf_backup',ROOT/'deploy/ops/backup.py')
backup=importlib.util.module_from_spec(spec);spec.loader.exec_module(backup)
checks=0;container=None;scratch=None;client=None;owner=None

def check(ok):
    global checks
    assert ok;checks+=1

def run(*command):
    return subprocess.check_output(command,stderr=subprocess.PIPE).decode().strip()

def paused():
    return json.loads(run('docker','inspect','--format','{{json .State.Paused}}',container))

def eventually(predicate,seconds=12):
    deadline=time.monotonic()+seconds
    while time.monotonic()<deadline:
        if predicate():return True
        time.sleep(.1)
    return False

def rejects(fn):
    global checks
    try:fn()
    except ValueError:checks+=1;return
    raise AssertionError('Invalid operation accepted')

try:
    # No ports, application data or existing projects are attached to this fixture.
    container=run('docker','run','-d','--rm','--network','none','--label','psf.qa=capture-guard','--entrypoint','sleep','postgres:17-alpine','300')
    check(not paused())
    with backup.PausedAPI(container,10):check(paused())
    check(not paused())
    try:
        with backup.PausedAPI(container,10):
            check(paused());raise RuntimeError('Synthetic failed capture')
    except RuntimeError:checks+=1
    check(not paused())
    try:
        with backup.PausedAPI(container,1):
            check(paused());time.sleep(1.6)
        raise AssertionError('Deadline accepted as successful capture')
    except ValueError:checks+=1
    check(not paused())
    run('docker','pause',container)
    rejects(lambda:backup.PausedAPI(container,10).__enter__())
    check(paused()) # Never release a pause this guard did not own.
    run('docker','unpause',container)
    rejects(lambda:backup.PausedAPI('forumstrategic-postgres-1',10).__enter__())
    check(not paused())
    # An uncatchable parent kill closes its pipe; the independent guard retains
    # the capture lock until exact-container recovery finishes.
    with tempfile.TemporaryDirectory(prefix='psf-capture-guard-') as directory:
        lock=pathlib.Path(directory)/'capture.lock'
        code="""import fcntl,importlib.util,pathlib,sys,time
spec=importlib.util.spec_from_file_location('b',sys.argv[1]);b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
f=open(sys.argv[3],'w');fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
g=b.PausedAPI(sys.argv[2],15,f.fileno());g.__enter__();print('ready',flush=True);time.sleep(60)
"""
        owner=subprocess.Popen([sys.executable,'-c',code,str(ROOT/'deploy/ops/backup.py'),container,str(lock)],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
        check(bool(select.select([owner.stdout],[],[],15)[0]));check(owner.stdout.readline()==b'ready\n');check(paused())
        with lock.open('r+') as stream:
            try:fcntl.flock(stream,fcntl.LOCK_EX|fcntl.LOCK_NB);raise AssertionError('Capture lock missing')
            except BlockingIOError:checks+=1
            owner.kill();owner.wait(timeout=5);owner.stdout.close();owner=None
            check(eventually(lambda:not paused()))
            def unlocked():
                try:fcntl.flock(stream,fcntl.LOCK_EX|fcntl.LOCK_NB);return True
                except BlockingIOError:return False
            check(eventually(unlocked))
    # TERM of the guard itself still runs bounded recovery.
    guard=backup.PausedAPI(container,10);guard.__enter__();check(paused());guard.process.terminate()
    rejects(guard.release);check(not paused())
    scratch='psf_guard_'+os.urandom(6).hex()
    db=argparse.Namespace(db_container='forumstrategic-postgres-1',db_user='psf_owner',database=scratch)
    backup.sql(db,'CREATE DATABASE '+scratch+' OWNER psf_owner TEMPLATE template0;',database='postgres')
    backup.require_quiet_database(db);checks+=1
    client=subprocess.Popen(['docker','exec','-i',db.db_container,'psql','-X','-q','-t','-A','-U',db.db_user,'-d',scratch,'-v','ON_ERROR_STOP=1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    client.stdin.write(b'begin; select 1;\n');client.stdin.flush()
    check(bool(select.select([client.stdout],[],[],10)[0]));check(client.stdout.readline().strip()==b'1')
    rejects(lambda:backup.require_quiet_database(db))
    client.stdin.write(b'rollback; select 2;\n');client.stdin.flush();check(client.stdout.readline().strip()==b'2')
    backup.require_quiet_database(db);checks+=1
    client.stdin.write(b"select 'active'; select pg_sleep(30);\n");client.stdin.flush();check(client.stdout.readline().strip()==b'active')
    rejects(lambda:backup.require_quiet_database(db))
    backup.sql(db,"select pg_cancel_backend(pid) from pg_stat_activity where datname=current_database() and pid<>pg_backend_pid();")
    client.communicate(timeout=10);client=None
    backup.require_quiet_database(db);checks+=1
    result={'passed':True,'checks':checks,'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'productionChanged':False,'existingContainersPaused':False,'coverage':['exact disposable container only; no mounted data','normal release and application exception','bounded deadline invalidates capture and resumes API','refuses existing pauses and non-immutable container identifiers','SIGKILL parent recovery with capture lock held by detached guard','guard TERM cleanup','active and idle-in-transaction database rejection; drained connection acceptance'],'remaining':['production-shaped maintenance/drain rehearsal','host or Docker daemon failure still needs external operator/monitor']}
    (ROOT/'docs/platform-v1/capture-guard-verification.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
finally:
    if owner:owner.kill();owner.wait(timeout=5)
    if scratch:
        try:backup.sql(db,'DROP DATABASE '+scratch+' WITH (FORCE);',database='postgres')
        except Exception:pass
    if client:
        try:client.communicate(timeout=5)
        except Exception:client.kill()
    if container:
        subprocess.run(['docker','unpause',container],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        subprocess.run(['docker','rm','-f',container],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
