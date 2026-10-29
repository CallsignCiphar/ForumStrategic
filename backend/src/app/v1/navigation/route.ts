import {bad,errorResponse} from '@/server/http';
import {json,preflight} from '@/lib/http';
import {publicNavigation} from '@/server/public-navigation';
export const dynamic='force-dynamic';
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){try{const previews=new URL(req.url).searchParams.getAll('previews');if(previews.length>1||previews.length===1&&previews[0]!=='3')throw bad('Choose three topic previews.','previews');return json(req,await publicNavigation(previews.length===1),{maxAge:0});}catch(e){return errorResponse(e);}}
