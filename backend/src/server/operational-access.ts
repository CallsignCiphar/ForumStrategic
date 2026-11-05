import {researchOperationalGate} from './research-module';
import {prelaunchApiBlocked} from '../../../shared/launch';
import {securityPolicy,readConfig,inRanges} from './platform-config';
import {clientIp,forbidden,HttpError} from './http';
/** Operational gates supplement each endpoint's own authorization; they never grant access. */
export async function assertOperationalAccess(req:Request){
 const path=new URL(req.url).pathname;
 // Signed provider feedback must remain available while the public site is in maintenance.
 if(path==='/v1/health'||path==='/v1/health/jobs'||path==='/v1/webhooks/resend')return;
 const policy=await securityPolicy(),ip=clientIp(req);
 if(inRanges(ip,policy.blockedIpRanges))throw forbidden('Requests from this network are currently restricted.');
 if(/^\/v1\/(admin|cms)(\/|$)/.test(path)&&policy.adminIpRanges.length&&!inRanges(ip,policy.adminIpRanges))throw forbidden('This network is not allowed to access administration.');
 if(prelaunchApiBlocked(path)&&(await readConfig('launch')).value.mode==='coming_soon')throw new HttpError(503,'prelaunch','The public website is preparing to launch. Please check back soon.');
 await researchOperationalGate(req);
 if(/^\/v1\/pages\/(?:maintenance|not-found|gone|server-error|verification|branding)$/.test(path))return;
 if(/^\/v1\/(?:platform|auth|admin|cms|portal|me|submissions|reviews|files|staff)(?:\/|$)/.test(path))return;
 const maintenance=(await readConfig('maintenance')).value;if(maintenance.enabled)throw new HttpError(503,'maintenance','PSF is temporarily unavailable for maintenance. Please try again shortly.',undefined,maintenance.retryAfterMinutes*60);
}
