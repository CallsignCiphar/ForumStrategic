import {sitemapPart} from '@/lib/discovery';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{file:string}>}){return sitemapPart((await params).file);}
