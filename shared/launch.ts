/** Public launch visibility never grants authorization or promotes a database. */
export type LaunchConfiguration = {mode:'open'|'coming_soon';title:string;message:string};
export const DEFAULT_LAUNCH:LaunchConfiguration = {
  mode:'open',
  title:'A New Era of Strategic Thinking in Pakistan.',
  message:'Pakistan Strategic Forum is evolving into a smarter, more connected platform for serious strategic work. Bringing insights, analysis, and collaboration together in one place.',
};
// One mapping keeps essential documents, their content and share images in sync.
const essentialDocuments=new Map<string,string>([
 ['/contact','contact'],['/privacy','privacy'],['/terms','terms'],['/cookies','cookies'],
 ['/disclaimer','disclaimer'],['/copyright','copyright'],['/contributor-agreement','contributor-agreement'],
 ['/editorial-policy','editorial-policy'],['/corrections','corrections'],['/research/peer-review','peer-review'],
]);
const essentialDocumentKeys=new Set(essentialDocuments.values());
const essentialPages=new Set(['/newsletter','/opengraph-image',...essentialDocuments.keys()]);
export function prelaunchPageAllowed(path:string){
 return path==='/verify-email'||essentialPages.has(path)||path.startsWith('/share/page/')&&essentialDocumentKeys.has(path.slice('/share/page/'.length))||path==='/robots.txt'||path==='/.well-known/security.txt'||/^\/(?:_next|api|brand|images|media|icon\.png|favicon\.ico|apple-icon|admin|portal|sign-in|set-password|reset-password|forgot-password|account-export|application-status|verify)(?:\/|$)/.test(path);
}
export function prelaunchFeed(path:string){return /^\/(?:rss\.xml|sitemap\.xml|research\/(?:robots\.txt|sitemap\.xml))$/.test(path);}
/** Only public publication reads and new public signup are closed. Protected workspace checks still run. */
export function prelaunchApiBlocked(path:string){
  if(path.startsWith('/v1/pages/')&&essentialDocumentKeys.has(path.slice('/v1/pages/'.length)))return false;
  if(path.startsWith('/v1/share/page/')&&essentialDocumentKeys.has(path.slice('/v1/share/page/'.length)))return false;
  if(/^\/v1\/pages\/(?:branding|navigation|footer|maintenance|not-found|gone|server-error|verification)$/.test(path))return false;
  return path==='/v1/newsletter'||/^\/v1\/(?:articles|reports|research|gallery|photographers|navigation|authors|search|newsroom|fact-checks|coverage|atlas|globe|videos|social|feeds|sitemap|pages|redirects|home|browse|discovery|featured|most-read|share)(?:\/|$)/.test(path)||/^\/v1\/auth\/signup(?:\/|$)/.test(path);
}
