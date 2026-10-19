import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,conflict,ok} from '@/server/http';
import {lockAccount} from '@/server/account-security';
import {sha256,safeEqual} from '@/server/crypto';
import {audit} from '@/server/audit';
export const POST=api(async req=>{
 const actor=await requireUser(req),d=await body(req,z.object({receipt:z.string().min(40).max(100),saved:z.literal(true)}).strict());
 await db.transaction(async tx=>{const user=await lockAccount(tx,actor);if(!user.mfaEnabled)throw conflict('Set up two-factor authentication first.');if(!user.mfaRecoveryReceiptHash)return;if(!safeEqual(user.mfaRecoveryReceiptHash,sha256(d.receipt)))throw conflict('Confirm the latest set of recovery codes. If you no longer have them, generate a new set.');await tx.update(schema.users).set({mfaRecoveryReceiptHash:null}).where(eq(schema.users.id,actor.id));await audit(req,actor,'auth.recovery_codes_confirmed',{type:'user',id:actor.id},null,null,tx);});return ok({ok:true});
});
