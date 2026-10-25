import {isIP} from 'node:net';
import {clientIp} from './http';
import {geographyForIp} from './geoip';
export type SecurityContext={capturedAt:string;ip:string|null;country:string|null;region:string|null;city:string|null;userAgent:string|null;browser:string;os:string;device:string};
export function describeClient(raw:string|null){
 const ua=(raw||'').slice(0,300);
 const browser=/Edg(?:e|A|iOS)?\//i.test(ua)?'Edge':/OPR\//i.test(ua)?'Opera':/(Firefox|FxiOS)\//i.test(ua)?'Firefox':/(Chrome|CriOS)\//i.test(ua)?'Chrome':/Version\/.*Safari\//i.test(ua)?'Safari':'Unknown';
 const os=/iPhone|iPad|iPod/i.test(ua)?'iOS':/Android/i.test(ua)?'Android':/Windows/i.test(ua)?'Windows':/Macintosh|Mac OS X/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'Unknown';
 const device=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)?'tablet':/Mobile|iPhone|iPod/i.test(ua)?'mobile':ua?'desktop':'Unknown';
 return {browser,os,device};
}
/** Security context uses a local database, never a third-party lookup or analytics cookie. */
export async function securityContext(req:Request):Promise<SecurityContext>{
 const value=clientIp(req).replace(/^::ffff:/i,''),ip=isIP(value)?value:null,userAgent=req.headers.get('user-agent')?.slice(0,300)||null;
 const geography=ip?await geographyForIp(ip):{country:null,region:null,city:null};
 return {capturedAt:new Date().toISOString(),ip,...geography,userAgent,...describeClient(userAgent)};
}
