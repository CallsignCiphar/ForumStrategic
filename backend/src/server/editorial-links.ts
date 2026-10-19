import {BlockList,isIP} from 'node:net';
import {lookup} from 'node:dns/promises';
import {request as httpRequest} from 'node:http';
import {request as httpsRequest} from 'node:https';
const blocked=new BlockList();
for(const [address,prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]] as const)blocked.addSubnet(address,prefix,'ipv4');
for(const [address,prefix] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]] as const)blocked.addSubnet(address,prefix,'ipv6');
const global6=new BlockList();global6.addSubnet('2000::',3,'ipv6');
export function publicLinkAddress(address:string){const family=isIP(address);return family===4?!blocked.check(address,'ipv4'):family===6&&global6.check(address,'ipv6')&&!blocked.check(address,'ipv6');}
export function reviewLinkURL(value:string){try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||u.href.length>2000)return null;u.hash='';return u;}catch{return null;}}
export type LinkResult={url:string;state:'reachable'|'broken'|'restricted'|'unverified'|'blocked';status?:number;checkedAt:string};
/** Resolve every redirect and pin the request to the checked public address. No cookies, credentials, body downloads or arbitrary ports. */
export async function checkEditorialLink(value:string):Promise<LinkResult>{
 const checkedAt=new Date().toISOString(),result=(state:LinkResult['state'],status?:number):LinkResult=>({url:value,state,...status?{status}:{},checkedAt});
 const deadline=Date.now()+6000;
 try{
  let url=reviewLinkURL(value);if(!url)return result('blocked');
  for(let redirects=0;redirects<=3;redirects++){
   const hostname=url.hostname.replace(/^\[|\]$/g,''),remaining=deadline-Date.now();if(remaining<=0)return result('unverified');
   let timer:ReturnType<typeof setTimeout>|undefined;
   const addresses=await Promise.race([isIP(hostname)?Promise.resolve([{address:hostname,family:isIP(hostname)}]):lookup(hostname,{all:true,verbatim:true}),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),remaining);})]).finally(()=>clearTimeout(timer));
   if(!addresses.length||addresses.some(a=>!publicLinkAddress(a.address)))return result('blocked');
   const pinned=addresses[0],response=await new Promise<{status:number;location?:string}>((resolve,reject)=>{
    const req=(url!.protocol==='https:'?httpsRequest:httpRequest)(url!,{method:'HEAD',agent:false,headers:{'User-Agent':'PSF-Editorial-LinkCheck/1.0','Accept':'*/*'},lookup:(_host,options,callback)=>{if(options.all)callback(null,[pinned]);else callback(null,pinned.address,pinned.family);},signal:AbortSignal.timeout(Math.max(1,deadline-Date.now()))},res=>{const status=res.statusCode||0,location=res.headers.location;res.destroy();resolve({status,location});});req.on('error',reject);req.end();
   });
   if([301,302,303,307,308].includes(response.status)&&response.location){url=reviewLinkURL(new URL(response.location,url).href);if(!url)return result('blocked');continue;}
   if(response.status>=200&&response.status<300)return result('reachable',response.status);
   if([404,410].includes(response.status))return result('broken',response.status);
   if([401,403,429].includes(response.status))return result('restricted',response.status);
   return result('unverified',response.status);
  }
 }catch{/* DNS, TLS, timeout and anti-bot failures are inconclusive, never evidence that a source is broken. */}
 return result('unverified');
}
