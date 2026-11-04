/** Strip incoming query/fragment data before adding non-identifying, fixed share-channel tags. */
export function canonicalShareUrl(raw:string){const url=new URL(raw);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('Use a public HTTP(S) publication URL.');url.search='';url.hash='';return url.href;}
export type ShareTarget='whatsapp'|'x'|'facebook'|'copy'|'native';
export function taggedShareUrl(raw:string,target:ShareTarget){if(!['whatsapp','x','facebook','copy','native'].includes(target))throw Error('Unsupported share destination.');const url=new URL(canonicalShareUrl(raw));url.searchParams.set('utm_source',target);url.searchParams.set('utm_medium','share');return url.href;}
export function shareDestinations(raw:string,title:string){const link=(target:ShareTarget)=>encodeURIComponent(taggedShareUrl(raw,target)),text=encodeURIComponent(title);return [
 ['WhatsApp','https://api.whatsapp.com/send?text='+encodeURIComponent(title+' '+taggedShareUrl(raw,'whatsapp'))],
 ['X','https://twitter.com/intent/tweet?url='+link('x')+'&text='+text],
 ['Facebook','https://www.facebook.com/sharer/sharer.php?u='+link('facebook')],
] as const;}
