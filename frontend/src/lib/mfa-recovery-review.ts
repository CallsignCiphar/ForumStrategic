import {AccountError} from './auth-client';
export type RecoveryReview={token:string;enabled:boolean;resetRequired:boolean;canReset:boolean;sessions:number;mailConfigured:boolean};
/** A malformed private review cannot become an enabled credential-reset form. */
export function recoveryReview(value:unknown):RecoveryReview{
 const v=value as Partial<RecoveryReview>|null;
 if(!v||typeof v.token!=='string'||!/^[a-f0-9]{64}$/.test(v.token)||typeof v.enabled!=='boolean'||typeof v.resetRequired!=='boolean'||typeof v.canReset!=='boolean'||typeof v.mailConfigured!=='boolean'||typeof v.sessions!=='number'||!Number.isSafeInteger(v.sessions)||v.sessions<0)throw new AccountError('request_failed','The security review could not be verified. Reload it before continuing.');
 return{token:v.token,enabled:v.enabled,resetRequired:v.resetRequired,canReset:v.canReset,sessions:v.sessions,mailConfigured:v.mailConfigured};
}
/** A successful reset must be confirmed by the server before showing completion. */
export function recoveryOutcome(value:unknown):void{
 const v=value as {ok?:unknown;resetRequired?:unknown;noticeQueued?:unknown}|null;
 if(!v||v.ok!==true||v.resetRequired!==true||v.noticeQueued!==true)throw new AccountError('unconfirmed','The reset response could not be verified. Reload the security review to check the current account state.');
}
