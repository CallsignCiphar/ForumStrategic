import {sql} from 'drizzle-orm';
import type {AccountTransaction} from './account-security';
import {contentFamily} from './workflow';

export async function nextSubmissionReference(tx: AccountTransaction, type: string) {
  const {rows:[reference]} = await tx.execute<{number:string; year:string}>(sql`
    select nextval('submission_code_seq')::text as number,
      to_char(current_timestamp at time zone 'Asia/Karachi', 'YYYY') as year
  `);
  const prefix = {articles:'ART', reports:'REP', research:'RES'}[contentFamily(type)];
  return `${prefix}-${reference.year}-${reference.number.padStart(5,'0')}`;
}
