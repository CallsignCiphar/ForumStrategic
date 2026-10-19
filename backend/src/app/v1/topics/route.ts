import {json,preflight} from "@/lib/http";
import {activeTopics} from "@/server/taxonomy";
export const dynamic="force-dynamic";
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){return json(req,{items:await activeTopics()},{maxAge:0});}
