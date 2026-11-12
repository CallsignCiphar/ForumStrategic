/** Isolated staging bootstrap: a new disposable Docker cluster; never the local or VPS database. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const {Client}=createRequire(import.meta.url)('../backend/node_modules/pg');
const name='psf-staging-bootstrap-qa-'+randomBytes(6).toString('hex');
const password=randomBytes(32).toString('hex'),ownerPassword=randomBytes(32).toString('hex'),appPassword=randomBytes(32).toString('hex');
let started=false,app,owner,checks=0;
function docker(args,input){return spawnSync('docker',args,{cwd:root,input,encoding:'utf8',timeout:120000});}
function success(result,description){
 let detail=[result.error?.message,result.stderr,result.stdout].filter(Boolean).join('\n');
 for(const secret of [password,ownerPassword,appPassword])detail=detail.split(secret).join('[redacted]');
 detail=detail.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi,'postgres://[redacted]');
 assert.equal(result.status,0,description+(detail.trim()?'\n'+detail.trim().slice(-2000):''));checks++;return result.stdout.trim();
}
async function waitReady(host){
 for(let n=0;n<80;n++){
  if(docker(['exec',name,'pg_isready',...(host?['-h',host]:[]),'-U','postgres']).status===0)return true;
  await new Promise(r=>setTimeout(r,250));
 }
 return false;
}
try{
 // The official entrypoint first runs a temporary Unix-socket-only server.
 // Hold initialization until the test proves that socket readiness is insufficient.
 const gatedInit="set -e\nprintf '%s\\n' 'until [ -f /tmp/psf-readiness-release ]; do sleep 0.1; done' > /docker-entrypoint-initdb.d/99-psf-readiness.sh\nexec /usr/local/bin/docker-entrypoint.sh postgres";
 success(docker(['run','--rm','--detach','--name',name,'--publish','127.0.0.1::5432','--env','POSTGRES_PASSWORD='+password,'--tmpfs','/var/lib/postgresql/data:rw,size=512m','postgres:17-alpine','sh','-c',gatedInit]),'Start disposable cluster');started=true;
 assert(await waitReady(),'Temporary initialization socket did not become ready');checks++;
 assert.notEqual(docker(['exec',name,'pg_isready','-h','127.0.0.1','-U','postgres']).status,0,'Temporary socket readiness must not approve final TCP startup');checks++;
 success(docker(['exec',name,'touch','/tmp/psf-readiness-release']),'Release only the disposable initialization gate');
 assert(await waitReady('127.0.0.1'),'Final PostgreSQL TCP server did not become ready');checks++;
 const binding=success(docker(['port',name,'5432']),'Read loopback-only binding');assert.match(binding,/^127\.0\.0\.1:\d+$/);checks++;
 const sql=readFileSync(resolve(root,'deploy/postgres-staging-roles.sql'),'utf8');
 const bootstrap=['exec','-i',name,'psql','-X','-U','postgres','-d','postgres','--set=owner_pw=\''+ownerPassword+'\'','--set=app_pw=\''+appPassword+'\''];
 success(docker(bootstrap,sql),'Apply real staging bootstrap');
 const ownerUrl='postgres://psf_owner:'+ownerPassword+'@'+binding+'/psf_staging';
 const appUrl='postgres://psf_app:'+appPassword+'@'+binding+'/psf_staging';
 const env={...process.env,DATABASE_OWNER_URL:ownerUrl,DATABASE_URL:appUrl};
 const migrate=(migrationEnv=env)=>success(spawnSync(process.execPath,['--import','./backend/node_modules/tsx/dist/loader.mjs','backend/src/db/migrate.ts'],{cwd:root,env:migrationEnv,encoding:'utf8',timeout:120000}),'Apply migrations to new staging cluster');
 migrate();owner=new Client({connectionString:ownerUrl});await owner.connect();app=new Client({connectionString:appUrl});await app.connect();
 const journal=JSON.parse(readFileSync(resolve(root,'backend/src/db/migrations/meta/_journal.json'),'utf8'));
 const query="select count(*)::int n, md5(string_agg(hash,',' order by id)) digest from drizzle.__drizzle_migrations";
 const first=(await owner.query(query)).rows[0];assert.equal(first.n,journal.entries.length);checks++;
 migrate();assert.deepEqual((await owner.query(query)).rows[0],first);checks++;
 for(const table of ['users','posts','submissions']){assert.equal((await app.query('select count(*)::int n from '+table)).rows[0].n,0);checks++;}
 const grants=(await app.query("select has_schema_privilege(current_user,'public','CREATE') ddl,has_table_privilege(current_user,'audit_log','INSERT') audit_insert,has_table_privilege(current_user,'audit_log','UPDATE') audit_update,has_table_privilege(current_user,'audit_log','DELETE') audit_delete,has_table_privilege(current_user,'audit_log','TRUNCATE') audit_truncate,has_table_privilege(current_user,'site_page_revisions','UPDATE') page_history_update,has_table_privilege(current_user,'media_versions','DELETE') media_history_delete")).rows[0];
 assert.deepEqual(grants,{ddl:false,audit_insert:true,audit_update:false,audit_delete:false,audit_truncate:false,page_history_update:false,media_history_delete:false});checks++;
 await app.query("insert into users(email,password_hash,name) values('bootstrap-qa@example.invalid','!','Disposable QA')");checks++;
 assert.notEqual(docker(bootstrap,sql).status,0,'Bootstrap must refuse existing roles');checks++;
 assert.equal((await app.query('select count(*)::int n from users')).rows[0].n,1);checks++;
 assert.deepEqual((await owner.query(query)).rows[0],first);checks++;
 // Reproduce Coolify's lost ACLs instead of reusing migration-installed grants.
 success(docker(['exec',name,'pg_dump','-U','postgres','-d','psf_staging','--format=custom','--no-owner','--no-acl','--file=/tmp/psf-no-acl.dump']),'Create real no-owner/no-ACL recovery dump');
 success(docker(['exec',name,'psql','-X','-U','postgres','-d','postgres','--set=ON_ERROR_STOP=1','-c','CREATE DATABASE psf_restore_verify OWNER psf_owner TEMPLATE template0']),'Create separate restored database');
 success(docker(['exec',name,'pg_restore','-U','postgres','--role=psf_owner','--no-owner','--no-acl','--exit-on-error','--single-transaction','-d','psf_restore_verify','/tmp/psf-no-acl.dump']),'Restore without inherited table, column or function ACLs');
 await app.end();await owner.end();
 const restoreEnv={...env,DATABASE_OWNER_URL:ownerUrl.replace(/psf_staging$/,'psf_restore_verify'),DATABASE_URL:appUrl.replace(/psf_staging$/,'psf_restore_verify')};
 app=new Client({connectionString:restoreEnv.DATABASE_URL});owner=new Client({connectionString:restoreEnv.DATABASE_OWNER_URL});await app.connect();await owner.connect();
 // Simulate drift after a role-correct restore, then repair migration ownership.
 success(docker(['exec',name,'psql','-X','-U','postgres','-d','postgres','--set=ON_ERROR_STOP=1','-c','ALTER DATABASE psf_restore_verify OWNER TO postgres']),'Simulate a bootstrap-owned restored database');
 const restoreSql=readFileSync(resolve(root,'deploy/postgres-restore-grants.sql'),'utf8');
 success(docker(['exec','-i',name,'psql','-X','-U','postgres','-d','psf_restore_verify','--set=ON_ERROR_STOP=1'],restoreSql),'Apply real restore permissions');
 assert.equal((await app.query("select pg_get_userbyid(datdba) owner from pg_database where datname=current_database()")).rows[0].owner,'psf_owner','Restored database must belong to the migration owner');checks++;
 const restoredGrants=(await app.query("select has_schema_privilege(current_user,'public','CREATE') ddl,has_table_privilege(current_user,'audit_log','INSERT') audit_insert,has_table_privilege(current_user,'audit_log','UPDATE') audit_update,has_table_privilege(current_user,'audit_log','DELETE') audit_delete,has_table_privilege(current_user,'audit_log','TRUNCATE') audit_truncate,has_table_privilege(current_user,'site_page_revisions','UPDATE') page_history_update,has_table_privilege(current_user,'media_versions','DELETE') media_history_delete")).rows[0];
 assert.deepEqual(restoredGrants,grants,'Restoring must retain append-only history restrictions');checks++;
 for(const [table,denied] of [['application_info_requests',['DELETE','TRUNCATE']],['inbox_threads',['DELETE']],['inbox_entries',['UPDATE','DELETE']],['site_page_revisions',['UPDATE','DELETE']],['media_versions',['INSERT','UPDATE','DELETE','TRUNCATE']]]){
  for(const permission of denied){assert.equal((await app.query('select has_table_privilege(current_user,$1,$2) allowed',[table,permission])).rows[0].allowed,false,table+' '+permission+' remains denied after restore');checks++;}
 }
 assert.equal((await app.query("select has_column_privilege(current_user,'inbox_entries','delivery_state','UPDATE') allowed")).rows[0].allowed,true,'Delivery feedback retains its sole column update grant');checks++;
 await app.query("update inbox_entries set delivery_state='sent' where false");checks++;
 await assert.rejects(app.query("update inbox_entries set body='forbidden' where false"),error=>error.code==='42501');checks++;
 for(const [signature,allowed] of [['psf_ensure_analytics_partitions()',true],['psf_media_version_before()',false],['psf_media_version_after()',false],['psf_purge_custom_page(text,integer)',true]]){
  assert.equal((await app.query("select has_function_privilege(current_user,$1,'EXECUTE') allowed",['public.'+signature])).rows[0].allowed,allowed,signature+' app execute matches the applied migration');checks++;
  assert.equal((await owner.query("select exists(select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid=$1::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') allowed",['public.'+signature])).rows[0].allowed,false,signature+' cannot be executed by PUBLIC');checks++;
 }
 assert.equal((await app.query('select count(*)::int n from users')).rows[0].n,1);checks++;
 migrate(restoreEnv);assert.deepEqual((await owner.query(query)).rows[0],first);checks++;
 const result={checkedAt:new Date().toISOString(),passed:true,checks,migrations:first.n,isolatedDockerCluster:true,loopbackOnly:true,socketOnlyInitializationRejected:true,tcpReadinessRequired:true,secondMigrationUnchanged:true,existingRoleRefused:true,restoredMigrationOwnership:true,restoredHistoryPermissions:true,noAclDumpActuallyRestored:true,deliveryColumnWritePreserved:true,restrictedFunctionPermissionsPreserved:true,productionChanged:false};
 if(!process.env.GITHUB_ACTIONS)writeFileSync(resolve(root,'docs/platform-v1/staging-bootstrap-verification.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
}finally{
 await app?.end();await owner?.end();
 if(started)success(docker(['rm','--force',name]),'Remove only the disposable staging test cluster');
}
