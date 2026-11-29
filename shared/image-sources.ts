/** The canonical staging website proxies public assets from the staging API. */
export const publicMediaCollections = ['posts', 'catalog', 'uploads', 'publications', 'documents', 'pdf'] as const;
const publicMedia = new RegExp(`^/media/(?:${publicMediaCollections.join('|')})/`);

export function stagingMediaOrigin() {
 try {
  const site = new URL(process.env.SITE_URL || '');
  return site.origin === 'https://staging.forumstrategic.com' && !site.username && !site.password ? site.origin : null;
 } catch { return null; }
}

export function stagingMediaUrl(path: string) {
 const origin = stagingMediaOrigin();
 return origin && publicMedia.test(path) ? origin + '/api' + path : null;
}

export function stagingMediaPath(url: URL) {
 return url.origin === stagingMediaOrigin() && !url.username && !url.password && !url.hash &&
  url.pathname.startsWith('/api/') && publicMedia.test(url.pathname.slice(4)) ? url.pathname.slice(4) : null;
}

/** The optimizer may fetch only explicitly configured PSF API origins. */
export function imageApiOrigins(){
 const configured=[process.env.NEXT_PUBLIC_API_URL,process.env.API_PUBLIC_URL,process.env.API_URL].filter(Boolean) as string[];
 return [...new Set((configured.length?configured:['http://localhost:4000']).map(value=>{
  const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Invalid image API origin');return url.origin;
 }))];
}
export function publicImageSource(value:string):{path:string;version?:string}|null{
 let url:URL;try{url=new URL(value);}catch{return null;}
 if(url.username||url.password||url.hash)return null;
 const path=stagingMediaPath(url)??(imageApiOrigins().includes(url.origin)?url.pathname:null);
 if(!path)return null;
 if(/^\/media\/(?:posts\/[\w.-]+\/[\w.-]+|catalog\/[\w.-]+)$/.test(path))return url.search?null:{path};
 if(!/^\/media\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|svg)$/.test(path))return null;
 const keys=[...url.searchParams.keys()],version=url.searchParams.get('v');
 if(keys.some(key=>key!=='v')||keys.length>1||version!==null&&!/^[1-9][0-9]{0,8}$/.test(version))return null;
 return {path,...version?{version}:{}};
}
