import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {MfaReplacementStart,MfaReplacementToken,startMfaReplacement,cancelMfaReplacement} from '@/server/mfa-replacement';
export const POST=api(async req=>{const actor=await requireUser(req,'account.self');await limit('mfa:replace-start:'+actor.id,5,3600);return ok(await startMfaReplacement(req,actor,await body(req,MfaReplacementStart)));});
export const DELETE=api(async req=>{const actor=await requireUser(req,'account.self');await limit('mfa:replace-cancel:'+actor.id,20,900);return ok(await cancelMfaReplacement(req,actor,await body(req,MfaReplacementToken)));});
