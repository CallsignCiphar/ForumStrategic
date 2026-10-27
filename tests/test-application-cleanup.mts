import {cleanupTestMailpit,cleanupTestMailpitApplications} from './test-mailpit-cleanup.mts';
/** Staff copies must not outlive explicitly owned disposable application fixtures. */
export async function cleanupTestApplications(reader:{query:(sql:string,args?:unknown[])=>Promise<any>},userIds:string[],emails:string[]){
 const apps=(await reader.query('select id from contributor_applications where user_id=any($1::uuid[])',[userIds])).rows.map((row:any)=>row.id),notices=(await reader.query('select id from notifications where href=any($1::text[])',[apps.map((id:string)=>'/admin/applications/'+id)])).rows.map((row:any)=>row.id);
 if(notices.length){await reader.query('delete from email_outbox where notification_ids && $1::uuid[]',[notices]);await reader.query('delete from notifications where id=any($1::uuid[])',[notices]);}
 await cleanupTestMailpitApplications(apps);await cleanupTestMailpit(emails);
}
