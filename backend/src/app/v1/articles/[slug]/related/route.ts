import {json,preflight} from '@/lib/http';
import {errorResponse} from '@/server/http';
import {relatedPublications} from '@/server/related-publications';
export const dynamic='force-dynamic';
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request,ctx:{params:Promise<{slug:string}>}){try{return json(req,await relatedPublications((await ctx.params).slug),{maxAge:0});}catch(error){return errorResponse(error);}}
