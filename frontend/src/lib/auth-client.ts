export class AccountError extends Error { constructor(public code:string,message:string,public field?:string){super(message);} }
export async function accountApi<T>(path:string,method="GET",data?:unknown,signal?:AbortSignal,extraHeaders?:Record<string,string>):Promise<T>{
  let res:Response;
  try{res=await fetch("/api/v1"+path,{method,credentials:"same-origin",cache:"no-store",headers:{...(data?{"Content-Type":"application/json"}:{}),...extraHeaders},body:data?JSON.stringify(data):undefined,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});}catch(e){if(signal?.aborted)throw e;throw new AccountError("network","We couldn’t reach PSF. Check your connection and try again.");}
  const result=await res.json().catch(()=>null);
  if(!res.ok&&result?.error?.field==="legalVersions"&&typeof window!=="undefined")window.dispatchEvent(new Event("psf-legal-changed"));
  if(!res.ok)throw new AccountError(result?.error?.code||"request_failed",result?.error?.message||"This request couldn’t be completed. Please try again.",result?.error?.field);
  return result as T;
}
export type AccountUser={id:string;name:string;email:string;permissions:string[];roles:string[];mfaEnabled:boolean;mfaResetRequired?:boolean;mfaRecoveryPending?:boolean;mfaRequired:boolean;emailVerified:boolean;emailDeliveryIssue?:string|null;platformRoles:{id:string;key:string;name:string;rank:number;color?:string}[];mfaPending?:boolean;passwordChangedAt?:string|null;recoveryCodesRemaining?:number};
export type AccountApplication={id:string;track:"article"|"research"|"photographer";status:string};
/** Accept internal paths and explicitly configured PSF origins, never arbitrary redirect targets. */
export function safeAccountDestination(value:string|null,fallback="/portal"){
  if(!value||/[\\\r\n]/.test(value))return fallback;
  try{const origin=window.location.origin;const u=new URL(value,origin);const allowed=[origin,process.env.NEXT_PUBLIC_PORTAL_URL,process.env.NEXT_PUBLIC_CMS_URL].filter(Boolean).map(v=>new URL(v!).origin);if(!allowed.includes(u.origin)||u.username||u.password)return fallback;if(u.origin===origin&&["/sign-in","/join"].some(p=>u.pathname===p))return fallback;return u.origin===origin?u.pathname+u.search+u.hash:u.href;}catch{return fallback;}
}
