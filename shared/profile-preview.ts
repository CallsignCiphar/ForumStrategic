/** Explicit projection for the private live editor preview. Never spread profile/account records here. */
export type PublicProfileDraft={name:string;title:string;affiliation:string;department:string;bio:string;isPublic:boolean};
export function publicProfileDraft(fields:Record<string,unknown>,fallbackName=''):PublicProfileDraft{
 const text=(key:string)=>typeof fields[key]==='string'?(fields[key] as string).trim():'';
 const names=fallbackName.trim().split(/\s+/),first=fields.firstName==null?names[0]||'':text('firstName'),last=fields.lastName==null?names.slice(1).join(' '):text('lastName');
 return {name:text('displayName')||[first,last].filter(Boolean).join(' ')||'Your name',title:text('title'),affiliation:text('affiliation'),department:text('department'),bio:text('bio'),isPublic:fields.isPublic===true||fields.isPublic==='on'};
}
