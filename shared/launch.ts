/** Public launch visibility never grants authorization or promotes a database. */
export type LaunchConfiguration = {mode:'open'|'coming_soon';title:string;message:string};
export const DEFAULT_LAUNCH:LaunchConfiguration = {
  mode:'open',
  title:'A new chapter in strategic thinking.',
  message:'We are preparing a new home for Pakistan Strategic Forum. Independent analysis, original research and informed perspectives on the issues shaping our world.',
};
const essentialPages=new Set(['/newsletter','/contact','/privacy','/terms','/cookies','/disclaimer','/copyright','/contributor-agreement','/editorial-policy','/corrections','/research/peer-review']);
export function prelaunchPageAllowed(path:string){
  return essentialPages.has(path)||path==='/robots.txt'||path==='/.well-known/security.txt'||/^\/(?:_next|api|brand|images|media|icon\.png|favicon\.ico|apple-icon|admin|portal|sign-in|set-password|reset-password|forgot-password|account-export|verify)(?:\/|$)/.test(path);
}
export function prelaunchFeed(path:string){return /^\/(?:rss\.xml|sitemap\.xml|research\/(?:robots\.txt|sitemap\.xml))$/.test(path);}
/** Only public publication reads and new public signup are closed. Protected workspace checks still run. */
export function prelaunchApiBlocked(path:string){
  if(/^\/v1\/pages\/(?:branding|navigation|footer|contact|privacy|terms|cookies|disclaimer|copyright|contributor-agreement|editorial-policy|corrections|peer-review|maintenance|not-found|gone|server-error|verification)$/.test(path))return false;
  return path==='/v1/newsletter'||/^\/v1\/(?:articles|reports|research|navigation|authors|search|newsroom|coverage|atlas|globe|videos|social|feeds|sitemap|pages|redirects|home|browse|discovery|featured|most-read|share)(?:\/|$)/.test(path)||/^\/v1\/auth\/signup(?:\/|$)/.test(path);
}
