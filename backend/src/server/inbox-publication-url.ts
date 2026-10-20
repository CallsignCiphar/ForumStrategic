const publicationHosts=new Set(["forumstrategic.com","www.forumstrategic.com","research.forumstrategic.com"]);
const localHost=(host:string)=>host==="localhost"||host.endsWith(".localhost")||host==="127.0.0.1"||host==="[::1]";
function address(value:string){
 try{
  const clean=value.trim();if(/[\x00-\x20\x7f\\]/.test(clean))return null;
  const url=new URL(clean);if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return null;
  decodeURIComponent(url.pathname);return url;
 }catch{return null;}
}
/** Item addresses are stored for editorial review; the request never fetches their contents. */
export function isPsfPublicationAddress(value:string,{siteUrl,production,localOrigins=[]}:{siteUrl?:string;production:boolean;localOrigins?:string[]}){
 const url=address(value);if(!url)return false;
 if(publicationHosts.has(url.hostname)&&(!production||!url.port||url.port==="443"))return true;
 // An isolated staging site has its own origin. Trust only the exact server configuration,
 // including scheme and port; request headers and submitted lookalike domains cannot add hosts.
 const configured=siteUrl?address(siteUrl):null;
 if(configured&&(configured.protocol==="https:"||localHost(configured.hostname))&&url.origin===configured.origin)return true;
 if(!production)return localOrigins.some(value=>{const origin=address(value);return !!origin&&localHost(origin.hostname)&&url.hostname===origin.hostname;});
 return false;
}
