import {mostRead} from '@/server/readership';import {json,preflight} from '@/lib/http';
export const dynamic='force-dynamic';export const GET=async(req:Request)=>json(req,{items:await mostRead()},{maxAge:0});export function OPTIONS(req:Request){return preflight(req);}
