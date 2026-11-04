/** One ordered list shared by the profile/application UIs and server validators. */
export const PROFILE_PLATFORMS={google_scholar:'Google Scholar',linkedin:'LinkedIn',x:'X',instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',other:'Other'} as const;
export const PROFILE_PLATFORM_KEYS=['google_scholar','linkedin','x','instagram','facebook','youtube','other'] as const;
export type ProfilePlatform=keyof typeof PROFILE_PLATFORMS;
export type ProfileLink={platform:ProfilePlatform;url:string};
const hosts:Partial<Record<ProfilePlatform,string[]>>={google_scholar:['scholar.google.com'],linkedin:['linkedin.com'],x:['x.com','twitter.com'],instagram:['instagram.com'],facebook:['facebook.com','fb.com'],youtube:['youtube.com','youtu.be']};
export function profileLinkProblem(link:ProfileLink):string|null{
 if(!Object.hasOwn(PROFILE_PLATFORMS,link.platform))return 'Choose a supported platform.';
 if(link.url.length>1000||/[\s\\\u0000-\u001f\u007f]/u.test(link.url))return 'Enter a complete HTTPS profile URL.';
 try{const u=new URL(link.url),hostname=u.hostname.replace(/^www\./,'');if(u.protocol!=='https:'||u.username||u.password||u.port||!hostname.includes('.')||hostname.endsWith('.')||/^[\d.]+$/.test(hostname)||hostname.startsWith('[')||/(^|\.)(localhost|local|internal|test|invalid)$/.test(hostname))return 'Enter a public HTTPS profile URL.';if(hosts[link.platform]&&!hosts[link.platform]!.includes(hostname))return 'Use the selected platform’s own profile address.';return null;}catch{return 'Enter a complete HTTPS profile URL.';}
}
