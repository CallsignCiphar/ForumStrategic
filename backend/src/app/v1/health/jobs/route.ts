import {createHash,timingSafeEqual} from 'node:crypto';
import {operationsStatus} from '@/server/background-jobs';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const secret=process.env.OPS_HEALTH_TOKEN,provided=req.headers.get('authorization')||'';
 const hash=(s:string)=>createHash('sha256').update(s).digest();
 const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
 if(!secret||secret.length<32||!timingSafeEqual(hash(provided),hash('Bearer '+secret)))return new Response(null,{status:404,headers});
 try{const status=await operationsStatus();return Response.json(status,{status:status.ok?200:503,headers});}
 catch{return Response.json({ok:false,error:'Operational status unavailable.'},{status:503,headers});}
}
