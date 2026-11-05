/** Fixed legacy bookmarks. These paths never depend on editable redirect records. */
export const LEGACY_PATHS:Record<string,string>={
 '/write':'/write-for-psf','/publish-with-us':'/write-for-psf','/where-we-are':'/contact','/advertising':'/advertise',
 '/policies/privacy':'/privacy','/policies/terms':'/terms','/policies/cookies':'/cookies','/policies/disclaimer':'/disclaimer','/policies/copyright':'/copyright','/policies/editorial':'/editorial-policy','/policies/editorial-policy':'/editorial-policy','/policies/contributor-agreement':'/contributor-agreement','/policies/peer-review':'/research/peer-review','/policies/corrections':'/corrections-policy',
 '/research/saved':'/research/papers','/research/library':'/research/papers','/research/calls':'/research/submit','/research/guidelines':'/research/submit','/research/scholars':'/research','/atlas':'/global-watch',
};
export function canonicalPublicHref(href:string){const match=/^([^?#]*)(.*)$/.exec(href);return match?(LEGACY_PATHS[match[1]]||match[1])+match[2]:href;}
export function currentNavigationLink(link:{label:string;href:string}){return {...link,href:canonicalPublicHref(link.href),label:link.href==='/where-we-are'||/^where we are$/i.test(link.label)?'Contact':link.href==='/publish-with-us'||/^publish with us$/i.test(link.label)?'Contributor guide':link.label};}
