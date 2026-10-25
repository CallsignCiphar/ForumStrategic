import {siteUrl} from '@/lib/site';
import {securityDisclosure} from '../../../../../shared/security-headers';
/** Only publish a monitored disclosure contact explicitly configured by the owner. */
export function GET(){
 const text=securityDisclosure(process.env.SECURITY_CONTACT||'',siteUrl('/.well-known/security.txt'));
 const headers={'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
 return text?new Response(text,{headers}):new Response('Security disclosure contact is not configured.\n',{status:503,headers:{...headers,'Retry-After':'86400'}});
}
