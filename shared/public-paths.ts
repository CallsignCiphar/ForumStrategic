import {PAGE_TEMPLATES} from '../packages/site-content/src';
/** Public document routes only; never private previews, account/token paths or assets. */
export const PUBLIC_PAGE_PATHS=[...new Set(['/','/latest','/topics','/reports','/research','/research/papers','/newsroom','/global-watch','/videos','/write-for-psf','/corrections-policy',...PAGE_TEMPLATES.map(t=>t.path).filter(p=>p&&p!=='/verify'&&!/^\/(?:verify|admin|portal|sign-in|join|forgot-password|reset-password|set-password|maintenance|cms-state|content-unavailable)(?:\/|$)/.test(p))])];
export const PRIVATE_ROUTE=/^\/(?:admin|portal|cms|api|v1|_next|media|assets|images|brand|share|verify|verify-email|publication-preview|preview|cms-state|content-unavailable|maintenance|sign-in|login|join|signup|sign-up|two-factor|forgot-password|reset-password|set-password|account|account-export|application-status|logout|newsletter)(?:\/|$)/i;
export {LEGACY_PATHS} from './public-route-aliases';
export function redirectPath(value:string):string|null{
 if(value==='/')return '/';
 if(!value||value.length>512||!/^\/[A-Za-z0-9_./-]+$/.test(value)||value.includes('//')||value.split('/').some(p=>p==='.'||p==='..'))return null;
 const path=value.replace(/\/+$/,'');
 if(PRIVATE_ROUTE.test(path)||/\.(?!html?$)[^/]+$/.test(path)||/\/(?:robots\.txt|sitemap(?:\.xml)?|feed\.xml|rss(?:\.xml)?|llms(?:-full)?\.txt)(?:\/|$)/i.test(path)||path==='/search')return null;
 return path||null;
}
