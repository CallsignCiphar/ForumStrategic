import {api} from '@/server/route';
import {HttpError,notFound,clientIp} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {currentPublicArticles} from '@/server/public-visibility';
import {articlePdf} from '@/server/article-pdf';
import {toDetail} from '@/lib/content';
import {sanitizeBlocks} from '@/lib/sanitize';
import {db,schema} from '@/db/client';
import {eq} from 'drizzle-orm';
export const dynamic='force-dynamic';
const site=()=>(process.env.SITE_URL||'http://www.localhost:3001').replace(/\/+$/,'');
/** A branded PDF of a live article or report, for any reader. Research papers keep their own publisher PDF. */
export const GET=api<{slug:string}>(async(req,{params})=>{
 if(params.slug.length>250)throw notFound();
 await limit('article-pdf:'+clientIp(req),30,60);
 const current=(await currentPublicArticles()).find(a=>a.slug===params.slug);
 if(!current){const [p]=await db.select({publishedAt:schema.posts.publishedAt,status:schema.posts.status}).from(schema.posts).where(eq(schema.posts.slug,params.slug));if(p?.publishedAt&&p.publishedAt<=new Date()&&p.status!=='published')throw new HttpError(410,'gone','This publication is no longer available.');throw notFound();}
 const detail={...toDetail(current),retraction:current.retraction||undefined},kind=(detail.publicationKind||(detail.format==='Report'?'report':'article'));
 if(kind!=='article'&&kind!=='report')throw notFound();
 detail.blocks=sanitizeBlocks(detail.blocks);
 const bytes=await articlePdf({detail,kind,canonical:site()+'/'+(kind==='report'?'reports':'articles')+'/'+params.slug,revision:String(detail.modifiedAt||detail.publishedAt)});
 const name=('psf-'+params.slug.replace(/[^a-z0-9-]/gi,'-').slice(0,80)+'.pdf').toLowerCase();
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'Content-Disposition':`attachment; filename="${name}"`,'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
});
