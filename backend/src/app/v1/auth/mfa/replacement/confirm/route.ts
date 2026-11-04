import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {MfaReplacementConfirm,confirmMfaReplacement} from '@/server/mfa-replacement';
import {deliverQueuedEmail} from '@/server/mail';
import {clearTrustedDeviceCookie} from '@/server/trusted-devices';
export const POST=api(async req=>{const actor=await requireUser(req,'account.self');await limit('mfa:replace-confirm:'+actor.id,20,900);const result=await confirmMfaReplacement(req,actor,await body(req,MfaReplacementConfirm));await deliverQueuedEmail(result.mail);const response=ok({codes:result.codes,receipt:result.receipt});response.headers.append('Set-Cookie',clearTrustedDeviceCookie());return response;});
