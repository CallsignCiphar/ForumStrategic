import {isIP,BlockList} from 'node:net';
import {readFile,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {clientIp} from './http';
import {safeEqual,signValue} from './crypto';
import {consentVersion,type ConfigReader} from './platform-config';

export const analyticsDay=(at=new Date())=>new Date(at.getTime()+5*3600000).toISOString().slice(0,10);
export async function analyticsChoice(req:Request,reader?:ConfigReader){
 const version=await consentVersion(reader);
 const values=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('psf_consent='));
 if(values.length!==1||values[0].length>1050)return null;
 try{
  const v=JSON.parse(decodeURIComponent(values[0].slice(12))),now=Date.now();
  return v&&Object.keys(v).sort().join(',')==='analytics,chosenAt,expiresAt,social,version,video'&&v.version===version&&v.analytics===true&&typeof v.social==='boolean'&&typeof v.video==='boolean'&&Number.isSafeInteger(v.chosenAt)&&v.chosenAt>0&&v.chosenAt<=now+300000&&Number.isSafeInteger(v.expiresAt)&&v.expiresAt>now&&v.expiresAt>v.chosenAt&&v.expiresAt-v.chosenAt<=366*86400000?v as {expiresAt:number}:null;
 }catch{return null;}
}
export const analyticsConsented=async(req:Request,reader?:ConfigReader)=>!!await analyticsChoice(req,reader);
export function analyticsIp(req:Request){const ip=clientIp(req).replace(/^::ffff:/i,'');return isIP(ip)&&!ip.includes('%')?ip:null;}
export const analyticsBinding=(req:Request)=>signValue('analytics-browser',(analyticsIp(req)||'unknown')+'\n'+(req.headers.get('user-agent')||'').slice(0,500));
export function dailyVisitor(req:Request,at=new Date()){return signValue('analytics-daily:'+analyticsDay(at),(analyticsIp(req)||'unknown')+'\n'+(req.headers.get('user-agent')||'').slice(0,500));}

let crawlerCache:{path:string;stamp:number;block:BlockList}|null=null,lastCheck=0;
/** Optional operator-maintained verified crawler ranges, not client-supplied forwarding claims. */
async function crawlerRanges(){
 const file=process.env.ANALYTICS_CRAWLER_CIDRS_FILE?.trim();if(!file)return null;
 if(crawlerCache?.path===file&&Date.now()<lastCheck+30000)return crawlerCache.block;
 try{const info=await stat(file);if(!info.isFile()||info.size>2_000_000)return null;
  if(crawlerCache?.path!==file||crawlerCache.stamp!==info.mtimeMs){const ranges:unknown=JSON.parse(await readFile(file,'utf8'));if(!Array.isArray(ranges)||ranges.length>20000)return null;const block=new BlockList();for(const cidr of ranges){if(typeof cidr!=='string')continue;const [ip,bits,...extra]=cidr.split('/'),family=isIP(ip),prefix=Number(bits);if(extra.length||!family||!/^\d+$/.test(bits)||prefix<0||prefix>(family===4?32:128))continue;block.addSubnet(ip,prefix,family===4?'ipv4':'ipv6');}crawlerCache={path:file,stamp:info.mtimeMs,block};}lastCheck=Date.now();return crawlerCache.block;
 }catch{return null;}
}
export async function measurementExcluded(req:Request){
 if(req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1')return true;
 const ua=req.headers.get('user-agent')||'';
 if(!ua||/bot|crawl|spider|headless|lighthouse|slurp|preview|facebookexternalhit|curl|wget/i.test(ua)||/prefetch|prerender/i.test((req.headers.get('purpose')||'')+' '+(req.headers.get('sec-purpose')||'')))return true;
 const ip=analyticsIp(req);if(!ip)return true;const ranges=await crawlerRanges();return !!ranges?.check(ip,isIP(ip)===4?'ipv4':'ipv6');
}
export function browserDimensions(req:Request){
 const ua=(req.headers.get('user-agent')||'').slice(0,500);
 const device=/ipad|tablet|android(?!.*mobile)/i.test(ua)?'tablet':/mobile|iphone|ipod|android/i.test(ua)?'mobile':'desktop';
 const browser=/Edg\//i.test(ua)?'Edge':/OPR\//i.test(ua)?'Opera':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':'Other';
 const os=/android/i.test(ua)?'Android':/iphone|ipad|ipod/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/Macintosh|Mac OS/i.test(ua)?'macOS':/Linux|X11/i.test(ua)?'Linux':'Other';
 return {device,browser,os};
}
export function attribution(referrer:string,source='',medium='',campaign=''){
 let host='';try{const url=new URL(referrer);if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)host=url.hostname.toLowerCase().replace(/^www\./,'').slice(0,253);}catch{}
 const own=new Set([process.env.SITE_URL,process.env.API_PUBLIC_URL].flatMap(v=>{try{return v?[new URL(v).hostname.replace(/^www\./,'')]:[];}catch{return [];}}));
 if(own.has(host)||isIP(host)||host==='localhost'||host.endsWith('.localhost'))host='';
 const safe=(v:string)=>/^[A-Za-z0-9_.-]{1,100}$/.test(v)?v:'';
 source=safe(source);medium=safe(medium);campaign=safe(campaign);
 const acquisition=medium==='email'?'Email':medium==='social'?'Social':/^(?:google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|search\.brave\.com)$/.test(host)?'Search':/(^|\.)(facebook|instagram|linkedin|youtube|tiktok|reddit|twitter)\.com$|^(?:x\.com|t\.co|wa\.me|t\.me)$/.test(host)?'Social':host?'Referral':'Direct';
 return {referrer:host||null,acquisition,utmSource:source||null,utmMedium:medium||null,utmCampaign:campaign||null};
}
export async function visitorCookie(req:Request){
 const now=Date.now(),choice=await analyticsChoice(req);if(!choice)return {issued:now,returning:false,cookie:clearVisitorCookie()};
 const values=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('psf_vid='));let issued=now,expires=Math.min(now+365*86400000,choice.expiresAt),valid=false;let id:string=randomUUID();
 if(values.length===1&&values[0].length<250){const parts=values[0].slice(8).split('.');if(parts.length===4&&/^[0-9a-f-]{36}$/.test(parts[0])&&safeEqual(parts[3],signValue('analytics-visitor',parts.slice(0,3).join('.')))){const start=Number(parts[1]),end=Number(parts[2]);if(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>0&&start<=now&&end>now&&end-start<=366*86400000){id=parts[0];issued=start;expires=Math.min(end,choice.expiresAt);valid=end===expires;}}}
 const payload=[id,issued,expires].join('.');return {issued,returning:issued<now-30*60000,cookie:valid?null:`psf_vid=${payload}.${signValue('analytics-visitor',payload)}; Path=/; Max-Age=${Math.floor((expires-now)/1000)}; SameSite=Lax${process.env.NODE_ENV==='production'?'; Secure':''}`};
}
export const clearVisitorCookie=()=>`psf_vid=; Path=/; Max-Age=0; SameSite=Lax${process.env.NODE_ENV==='production'?'; Secure':''}`;
export function safeSearchTerm(raw:string){const text=raw.trim().replace(/\s+/g,' ');return text.length<=120&&!/[<>\x00-\x1f\x7f@]|https?:\/\/|\d[\d\s()+-]{8,}\d/i.test(text)?text:null;}
