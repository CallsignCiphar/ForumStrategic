import {json,preflight} from "@/lib/http";
import {errorResponse} from "@/server/http";
import {coverageItems} from "@/server/coverage";
export const dynamic="force-dynamic";
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){try{return json(req,await coverageItems(new URL(req.url).searchParams),{maxAge:0});}catch(error){return errorResponse(error);}}
