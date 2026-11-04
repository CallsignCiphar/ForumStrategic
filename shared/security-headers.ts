/** Shared transport and document policy; never trust request-provided nonces or origins. */
export function configuredOrigins(values:(string|undefined)[]){
 const origins=new Set<string>();for(const value of values){if(!value)continue;try{const u=new URL(value);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)origins.add(u.origin);}catch{}}
 return [...origins];
}
export function secureTransport(){return process.env.NODE_ENV==='production'&&configuredOrigins([process.env.SITE_URL,process.env.NEXT_PUBLIC_SITE_URL,process.env.API_PUBLIC_URL,process.env.NEXT_PUBLIC_API_URL]).some(origin=>origin.startsWith('https://'));}
export const HSTS='max-age=63072000; includeSubDomains; preload';
export function publicMediaOrigins(){return configuredOrigins([process.env.NEXT_PUBLIC_API_URL,process.env.API_PUBLIC_URL,...secureTransport()?[]:['http://localhost:4000','http://127.0.0.1:4000']]);}
export function documentPolicy(nonce:string,{preview=false,development=process.env.NODE_ENV==='development',secure=secureTransport(),media=publicMediaOrigins()}:{preview?:boolean;development?:boolean;secure?:boolean;media?:string[]}={}){
 if(!/^[A-Za-z0-9+/_=-]{16,100}$/.test(nonce))throw Error('A fresh document nonce is required.');
 return [
  "default-src 'self'",
  `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com https://www.googletagmanager.com https://www.youtube.com https://platform.twitter.com https://www.instagram.com${development?" 'unsafe-eval'":''}`,
  "script-src-attr 'none'",
  // React geometry, Tiptap and opaque consented provider frames use generated inline styles.
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${media.join(' ')} https://*.twimg.com https://*.cdninstagram.com https://*.fbcdn.net https://www.instagram.com`,
  "font-src 'self' data:",
  `connect-src 'self' ${media.join(' ')} https://challenges.cloudflare.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://platform.twitter.com https://syndication.twitter.com https://www.instagram.com${development?' ws: wss:':''}`,
  `frame-src 'self' ${media.join(' ')} https://www.youtube-nocookie.com https://challenges.cloudflare.com https://platform.twitter.com https://syndication.twitter.com https://www.instagram.com`,
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "worker-src 'self' blob:",
  `frame-ancestors ${preview?"'self'":"'none'"}`,
  ...secure?['upgrade-insecure-requests']:[],
 ].map(s=>s.replace(/\s+/g,' ').trim()).join('; ');
}
/** API JSON/files never execute scripts; document viewing is restricted to configured PSF origins. */
/** Inert files keep their sandbox even when proxy/configured headers replace route headers. */
export function apiUsesSandbox(pathname:string){return pathname.startsWith('/media/uploads/')||pathname.startsWith('/media/documents/')||pathname.endsWith('/export')||/^\/v1\/files\/[^/]+\/(?:content|preview)$/.test(pathname);}
export function apiPolicy(sandbox=false){const frames=configuredOrigins((process.env.APP_ORIGINS||'').split(','));return `default-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'${frames.length?' '+frames.join(' '):''}${sandbox?'; sandbox':''}`;}

export function securityDisclosure(contact:string,canonical:string,now=Date.now()){
 const value=contact.trim();
 const valid=/^mailto:[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(value)||(()=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!/[\s\x00-\x1f]/.test(value);}catch{return false;}})();
 if(!valid)return null;
 return `Contact: ${value}\nExpires: ${new Date(now+180*86400000).toISOString()}\nPreferred-Languages: en\nCanonical: ${canonical}\n`;
}
