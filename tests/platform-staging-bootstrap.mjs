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
function success(result,description){assert.equal(result.status,0,description);checks++;return result.stdout.trim();}
try{
 success(docker(['run','--rm','--detach','--name',name,'--publish','127.0.0.1::5432','--env','POSTGRES_PASSWORD='+password,'--tmpfs','/var/lib/postgresql/data:rw,size=512m','postgres:17-alpine']),'Start disposable cluster');started=true;
 let ready=false;
 for(let n=0;n<80;n++){if(docker(['exec',name,'pg_isready','-U','postgres']).status===0){ready=true;break;}await new Promise(r=>setTimeout(r,250));}
 assert(ready,'Disposable PostgreSQL did not become ready');checks++;
 const binding=success(docker(['port',name,'5432']),'Read loopback-only binding');assert.match(binding,/^127\.0\.0\.1:\d+$/);checks++;
 const sql=readFileSync(resolve(root,'deploy/postgres-staging-roles.sql'),'utf8');
 const bootstrap=['exec','-i',name,'psql','-X','-U','postgres','-d','postgres','--set=owner_pw=\''+ownerPassword+'\'','--set=app_pw=\''+appPassword+'\''];
 success(docker(bootstrap,sql),'Apply real staging bootstrap');
 const ownerUrl='postgres://psf_owner:'+ownerPassword+'@'+binding+'/psf_staging';
 const appUrl='postgres://psf_app:'+appPassword+'@'+binding+'/psf_staging';
 const env={...process.env,DATABASE_OWNER_URL:ownerUrl,DATABASE_URL:appUrl};
 const migrate=()=>success(spawnSync(process.execPath,['--import','./backend/node_modules/tsx/dist/loader.mjs','backend/src/db/migrate.ts'],{cwd:root,env,encoding:'utf8',timeout:120000}),'Apply migrations to new staging cluster');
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
 const result={checkedAt:new Date().toISOString(),passed:true,checks,migrations:first.n,isolatedDockerCluster:true,loopbackOnly:true,secondMigrationUnchanged:true,existingRoleRefused:true,productionChanged:false};
 if(!process.env.GITHUB_ACTIONS)writeFileSync(resolve(root,'docs/platform-v1/staging-bootstrap-verification.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
}finally{
 await app?.end();await owner?.end();
 if(started)success(docker(['rm','--force',name]),'Remove only the disposable staging test cluster');
}
