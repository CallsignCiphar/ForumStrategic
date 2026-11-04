import {Pool,type PoolClient} from 'pg';
import {pool} from '@/db/client';
import {RESOLVED_MAIL_PREDICATE} from './mail-failure-state';
import {JOB_SPECS,jobEnabled,type JobSpec} from './job-specs';

// Dedicated lock connections never consume the application pool while a task waits for it.
const locks=new Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,statement_timeout:10000,application_name:'psf-background-locks'});
locks.on('error',()=>console.warn('[background] lock connection unavailable'));
const inFlight=new Set<string>();
export async function runBackgroundJob(spec:JobSpec,work:()=>Promise<unknown>){
 if(!/^[a-z][a-z0-9_]{1,70}$/.test(spec.key)||spec.intervalMs<1000)throw Error('Invalid background job configuration.');
 if(inFlight.has(spec.key))return {state:'busy'};
 inFlight.add(spec.key);let client:PoolClient|undefined,held=false,heartbeat:ReturnType<typeof setInterval>|undefined,connectionFailed=false;
 try{
  client=await locks.connect();const current=client;
  const lock=(await client.query('select pg_try_advisory_lock(hashtext($1)) held',['psf-worker:'+spec.key])).rows[0];
  if(!lock.held)return {state:'busy'};held=true;
  client.on('error',onConnectionError);
  await client.query('insert into background_jobs(key) values($1) on conflict do nothing',[spec.key]);
  const prior=(await client.query('select started_at from background_jobs where key=$1',[spec.key])).rows[0];
  if(prior.started_at&&Date.now()-new Date(prior.started_at).getTime()<spec.intervalMs)return {state:'not_due'};
  const started=Date.now();await client.query("update background_jobs set started_at=now(),heartbeat_at=now(),running=true,finished_at=null,attempts=attempts+1 where key=$1",[spec.key]);
  // A hung task stays visible as stalled; never run a second copy while this connection holds its lock.
  heartbeat=setInterval(()=>{void current.query('update background_jobs set heartbeat_at=now() where key=$1 and running',[spec.key]).catch(onConnectionError);},15000);heartbeat.unref();
  try{
   await work();if(connectionFailed)throw Error('Worker lock was lost.');
   await client.query('update background_jobs set running=false,finished_at=now(),heartbeat_at=now(),succeeded_at=now(),duration_ms=$2,consecutive_failures=0,failure_code=null where key=$1',[spec.key,Math.min(Date.now()-started,2147483647)]);
   return {state:'succeeded'};
  }catch{
   await client.query("update background_jobs set running=false,finished_at=now(),heartbeat_at=now(),duration_ms=$2,consecutive_failures=consecutive_failures+1,failure_code='job_failed' where key=$1",[spec.key,Math.min(Date.now()-started,2147483647)]).catch(()=>{});
   console.warn('[background]',spec.key,'failed');return {state:'failed'};
  }
 }catch{console.warn('[background]',spec.key,'unavailable');return {state:'unavailable'};}
 finally{
  if(heartbeat)clearInterval(heartbeat);
  if(client){if(held)await client.query('select pg_advisory_unlock(hashtext($1))',['psf-worker:'+spec.key]).catch(onConnectionError);client.removeListener('error',onConnectionError);client.release(connectionFailed);}
  inFlight.delete(spec.key);
 }
 function onConnectionError(){connectionFailed=true;}
}
export async function closeJobConnections(){await locks.end();}
export function jobState(spec:JobSpec,row:any,now=Date.now()){
 if(!jobEnabled(spec))return 'not_configured';
 if(!row?.started_at)return 'pending';
 const started=new Date(row.started_at).getTime();
 if(row.running)return now-started>spec.maxRunMs||!row.heartbeat_at||now-new Date(row.heartbeat_at).getTime()>60000?'stalled':'running';
 if(row.consecutive_failures>0)return 'failed';
 if(now-started>spec.intervalMs+Math.max(120000,spec.intervalMs/4))return 'overdue';
 return 'healthy';
}
export async function operationsStatus(){
 const rows=(await pool.query('select * from background_jobs')).rows;
 const jobs=JOB_SPECS.map(spec=>{const row=rows.find(r=>r.key===spec.key);return {key:spec.key,label:spec.label,required:spec.required,state:jobState(spec,row),intervalSeconds:spec.intervalMs/1000,startedAt:row?.started_at??null,heartbeatAt:row?.heartbeat_at??null,succeededAt:row?.succeeded_at??null,consecutiveFailures:row?.consecutive_failures??0,durationMs:row?.duration_ms??null};});
 const countsWithHistory=(await pool.query(`select
 (select count(*)::int from email_outbox m where sent_at is null and attempts>=8 and not ${RESOLVED_MAIL_PREDICATE}) failed_mail,
 (select count(*)::int from email_outbox where sent_at is null and attempts<8 and created_at<now()-interval '15 minutes' and next_attempt_at<now()) delayed_mail,
 (select count(*)::int from private_files where status='processing' and deleted_at is null and created_at<now()-interval '10 minutes') delayed_scans,
 (select count(*)::int from email_outbox m where ${RESOLVED_MAIL_PREDICATE}) reviewed_expired_mail,
 (select count(*)::int from admin_export_jobs where state in ('queued','running') and created_at<now()-interval '10 minutes') delayed_admin_exports,
 (select count(*)::int from admin_export_jobs where state='failed' and updated_at>now()-interval '1 hour') failed_admin_exports,
 (select count(*)::int from gallery_photos where status='approved' and active and deleted_at is null and next_publish_at<now()-interval '10 minutes') delayed_gallery,
 (select count(*)::int from gallery_photos where status='pending_review' and last_error is not null and deleted_at is null) failed_gallery,
 (select count(*)::int from gallery_file_garbage where created_at<now()-interval '1 day') delayed_gallery_cleanup,
 (select count(*)::int from posts where status='scheduled' and scheduled_at<now()-interval '5 minutes') late_publications`).then(r=>r.rows[0]));
 const {reviewed_expired_mail:reviewedExpiredMail,...counts}=countsWithHistory;
 return {ok:jobs.every(j=>!j.required||['healthy','running'].includes(j.state))&&Object.values(counts).every(n=>n===0),checkedAt:new Date().toISOString(),jobs,queues:counts,history:{reviewedExpiredMail},monitorConfigured:!!process.env.OPS_HEALTH_TOKEN};
}
