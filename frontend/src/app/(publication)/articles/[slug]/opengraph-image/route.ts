import {publicationShareResponse} from '@/lib/share-response';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}){return publicationShareResponse('article',(await params).slug);}
