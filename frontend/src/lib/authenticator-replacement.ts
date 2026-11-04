export type ReplacementRecovery={codes:string[];receipt:string};
export type ReplacementSetup={token:string;secret:string;uri:string;createdAt:string;expiresAt:string;remainingMs:number};
const opaque=/^[A-Za-z0-9_-]{43}$/;
/** Reject malformed/unbounded setup responses before rendering a QR or formatting a date. */
export function replacementSetup(value:unknown,elapsedMs:number):ReplacementSetup{
 const v=value as Partial<ReplacementSetup>|null;
 if(!v||typeof v.token!=='string'||!opaque.test(v.token)||typeof v.secret!=='string'||!/^[A-Z2-7]{16,128}$/.test(v.secret)||typeof v.uri!=='string'||typeof v.createdAt!=='string'||typeof v.expiresAt!=='string')throw new Error('The setup response could not be verified. Your current authenticator still works. Try again with a fresh code.');
 let uri:URL;try{uri=new URL(v.uri);}catch{throw new Error('The setup response could not be verified.');}
 const ttl=Date.parse(v.expiresAt)-Date.parse(v.createdAt);
 if(uri.protocol!=='otpauth:'||uri.hostname!=='totp'||uri.username||uri.password||uri.port||uri.hash||uri.searchParams.getAll('secret').length!==1||uri.searchParams.get('secret')!==v.secret||!Number.isFinite(ttl)||ttl<=0||ttl>600000||!Number.isFinite(elapsedMs)||elapsedMs<0)throw new Error('The setup response could not be verified. Your current authenticator still works. Try again with a fresh code.');
 return{token:v.token,secret:v.secret,uri:v.uri,createdAt:v.createdAt,expiresAt:v.expiresAt,remainingMs:Math.max(0,ttl-elapsedMs)};
}
/** A lost/malformed confirmation must go through account recovery, never an empty success screen. */
export function replacementRecovery(value:unknown):ReplacementRecovery{
 const v=value as Partial<ReplacementRecovery>|null;
 if(!v||typeof v.receipt!=='string'||!opaque.test(v.receipt)||!Array.isArray(v.codes)||v.codes.length!==10||new Set(v.codes).size!==10||!v.codes.every(code=>typeof code==='string'&&/^[a-f0-9]{5}(?:-[a-f0-9]{5}){3}$/.test(code)))throw new Error('The confirmation response could not be verified. Reload your account to check its current security state.');
 return{codes:v.codes,receipt:v.receipt};
}
