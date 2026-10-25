import { featuredContent } from "@/server/featured";
import { taxonomySnapshot } from "@/server/taxonomy";
import { featuredSlots } from "@/server/featured-slots";
import { json,preflight } from "@/lib/http";
import { bad,errorResponse } from "@/server/http";
export const dynamic="force-dynamic";
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){try{const taxonomy=await taxonomySnapshot();const keys=new URL(req.url).searchParams.get("slots")?.split(",").filter(Boolean);if(keys&&(keys.length>50||keys.some(k=>!featuredSlots(taxonomy.topics(),taxonomy.publicData().reportCategories).some(s=>s.key===k))))throw bad("Choose valid featured slots.");return json(req,await featuredContent(keys),{maxAge:0});}catch(e){return errorResponse(e);}}
