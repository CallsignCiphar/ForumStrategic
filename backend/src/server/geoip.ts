import {isIP} from "node:net";
import {stat,readFile} from "node:fs/promises";
import {Reader,type CountryResponse} from "maxmind";

let cached:{path:string;stamp:number;reader:Reader<CountryResponse>}|null=null;
let checkedPath="",nextCheck=0,available=false,pending:Promise<Reader<CountryResponse>|null>|null=null;
/** Local country-only lookup. Never transmit visitor IPs to an external service. */
async function countryDatabase(){
 const path=process.env.GEOIP_COUNTRY_DB?.trim();
 if(!path){available=false;cached=null;return null;}
 if(Date.now()<nextCheck&&checkedPath===path)return available?cached?.reader||null:null;
 if(pending)return pending;
 pending=(async()=>{
  try{
   const file=await stat(path);
   if(!file.isFile()||file.size>128*1024*1024)throw new Error("Invalid country database");
   if(!cached||cached.path!==path||cached.stamp!==file.mtimeMs)cached={path,stamp:file.mtimeMs,reader:new Reader<CountryResponse>(await readFile(path))};
   available=true;return cached.reader;
  }catch{available=false;return null;}finally{checkedPath=path;nextCheck=Date.now()+30000;pending=null;}
 })();return pending;
}
export async function geoIpStatus(){await countryDatabase();return {configured:!!process.env.GEOIP_COUNTRY_DB?.trim(),available};}
export async function countryForIp(value:string){
 const ip=value.replace(/^::ffff:/i,"");if(!isIP(ip))return null;
 const reader=await countryDatabase();if(!reader)return null;
 try{const code=reader.get(ip)?.country?.iso_code;return code&&/^[A-Z]{2}$/.test(code)?code:null;}catch{return null;}
}

let cityCache:{path:string;stamp:number;reader:Reader<import('maxmind').CityResponse>}|null=null;
let cityCheckedPath='',cityNextCheck=0,cityAvailable=false,cityPending:Promise<Reader<import('maxmind').CityResponse>|null>|null=null;
async function cityDatabase(){
 const file=process.env.GEOIP_CITY_DB?.trim();if(!file){cityCache=null;cityAvailable=false;return null;}
 if(cityCheckedPath===file&&Date.now()<cityNextCheck)return cityAvailable?cityCache?.reader||null:null;
 if(cityPending)return cityPending;
 cityPending=(async()=>{try{
  const info=await stat(file);if(!info.isFile()||info.size>256*1024*1024)throw Error('Invalid city database');
  if(cityCache?.path!==file||cityCache.stamp!==info.mtimeMs)cityCache={path:file,stamp:info.mtimeMs,reader:new Reader<import('maxmind').CityResponse>(await readFile(file))};
  cityAvailable=true;return cityCache.reader;
 }catch{cityAvailable=false;return null;}finally{cityCheckedPath=file;cityNextCheck=Date.now()+30000;cityPending=null;}})();return cityPending;
}
/** Approximate city/region only. Coordinates and postal codes are never retained. */
export async function geographyForIp(value:string){
 const ip=value.replace(/^::ffff:/i,'');if(!isIP(ip)||ip.includes('%'))return {country:null,region:null,city:null};
 const reader=await cityDatabase();if(reader)try{const record=reader.get(ip),code=record?.country?.iso_code;
  return {country:code&&/^[A-Z]{2}$/.test(code)?code:await countryForIp(ip),region:record?.subdivisions?.[0]?.names?.en?.slice(0,150)||null,city:record?.city?.names?.en?.slice(0,150)||null};
 }catch{/* A missing lookup has the same explicit unknown state as an unavailable local database. */}
 return {country:await countryForIp(ip),region:null,city:null};
}
