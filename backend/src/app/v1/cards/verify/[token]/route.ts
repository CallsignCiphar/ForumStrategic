import {HttpError,errorResponse,ok,clientIp} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {signValue} from "@/server/crypto";
import {countryForIp} from "@/server/geoip";
import {verifyCard} from "@/server/id-cards";
const headers={"Cache-Control":"no-store, private, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer"};
async function handle(req:Request,ctx:{params:Promise<{token:string}>}){
 let response:Response;
 try{
  const ip=clientIp(req);await limit("cards:verify:"+signValue("card-rate",ip),30,60);
  const {token}=await ctx.params,result=await verifyCard(token,req.method==="HEAD"?null:await countryForIp(ip),req.method!=="HEAD");
  response=ok(result,{status:result.state==="unknown"?404:200});
 }catch(error){response=error instanceof HttpError?errorResponse(error):ok({error:{code:"unavailable",message:"Verification is temporarily unavailable."}},{status:503});if(response.status===429)response.headers.set("Retry-After","60");}
 for(const [key,value] of Object.entries(headers))response.headers.set(key,value);
 return req.method==="HEAD"?new Response(null,{status:response.status,headers:response.headers}):response;
}
export const GET=handle;
export const HEAD=handle;
