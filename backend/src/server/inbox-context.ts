import {and,inArray,lt,or,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {retentionPolicy} from './platform-config';
import type {AuthUser} from './session';
type Reader=Pick<typeof db,'select'>;
type ContextRow=Pick<typeof schema.inboxThreads.$inferSelect,'createdAt'|'ip'|'country'|'region'|'city'>;
export async function inboxContextCutoff(reader:Reader=db){return new Date(Date.now()-(await retentionPolicy(reader)).rawIpDays*86400000);}
/** Read-time expiry is enforced even when the retention worker is delayed. */
export function inboxContextProjection(user:AuthUser,cutoff:Date){const t=schema.inboxThreads;return {country:t.country,region:sql<string|null>`case when ${t.createdAt}>=${cutoff} then ${t.region} else null end`,city:sql<string|null>`case when ${t.createdAt}>=${cutoff} then ${t.city} else null end`,ip:user.permissions.has('users.view_ip')?sql<string|null>`case when ${t.createdAt}>=${cutoff} then host(${t.ip}) else null end`:sql<null>`null`};}
export function presentInboxContext(user:AuthUser,row:ContextRow,cutoff:Date){const retained=row.createdAt>=cutoff;return{country:row.country,region:retained?row.region:null,city:retained?row.city:null,ip:retained&&user.permissions.has('users.view_ip')?row.ip:null};}
/** Bounded cleanup; unfinished work remains hidden and is reported for the next run. */
export async function purgeInboxContext(){const cutoff=await inboxContextCutoff(),t=schema.inboxThreads,expired=and(lt(t.createdAt,cutoff),or(sql`${t.ip} is not null`,sql`${t.region} is not null`,sql`${t.city} is not null`));let cleared=0;const deadline=Date.now()+15000;
 for(let batch=0;batch<10&&Date.now()<deadline;batch++){const count=await db.transaction(async tx=>{const rows=await tx.select({id:t.id}).from(t).where(expired).orderBy(t.createdAt,t.id).limit(2000).for('update',{skipLocked:true});if(rows.length)await tx.update(t).set({ip:null,region:null,city:null}).where(inArray(t.id,rows.map(r=>r.id)));return rows.length;});cleared+=count;if(count<2000)break;}
 const [remaining]=await db.select({count:sql<number>`count(*)::int`}).from(t).where(expired);return {cleared,pending:remaining.count};
}
