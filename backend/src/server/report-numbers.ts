import {eq,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {PublicationRecord} from '@psf/contracts';
import {bad,conflict} from './http';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const pattern=/^PSF-R-(\d{4})-(\d{3,8})$/;
/** Reserve an exact, canonical code before it enters a private or public snapshot. */
export async function reserveReportNumber(tx:Tx,postId:string,value:string){
 const match=pattern.exec(value),year=Number(match?.[1]),sequence=Number(match?.[2]);
 if(!match||year<1900||sequence<1||String(sequence).padStart(3,'0')!==match[2])throw bad('Use a report number such as PSF-R-2026-004.','details.reportNumber');
 // All number paths lock the year before reserving a code to avoid lock-order deadlocks.
 await tx.insert(schema.reportNumberCounters).values({year,sequence}).onConflictDoUpdate({target:schema.reportNumberCounters.year,set:{sequence:sql`greatest(${schema.reportNumberCounters.sequence},${sequence})`}});
 const [reserved]=await tx.insert(schema.reportNumbers).values({number:value,postId}).onConflictDoNothing().returning();
 if(!reserved){const [existing]=await tx.select().from(schema.reportNumbers).where(eq(schema.reportNumbers.number,value));if(existing?.postId!==postId)throw conflict('This report number is already reserved for another publication.','details.reportNumber');}
 return value;
}
/** Assign only on publication; scheduling never spends a number or selects the wrong year. */
export async function numberedReport(tx:Tx,postId:string,record:PublicationRecord|null|undefined,at:Date){
 if(!record||record.kind!=='report')return record;
 if(record.reportNumber){await reserveReportNumber(tx,postId,record.reportNumber);return record;}
 const year=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Karachi'}).format(at));
 const [counter]=await tx.insert(schema.reportNumberCounters).values({year,sequence:1}).onConflictDoUpdate({target:schema.reportNumberCounters.year,set:{sequence:sql`${schema.reportNumberCounters.sequence}+1`}}).returning();
 const number=`PSF-R-${year}-${String(counter.sequence).padStart(3,'0')}`;
 await tx.insert(schema.reportNumbers).values({number,postId});
 return {...record,reportNumber:number};
}
