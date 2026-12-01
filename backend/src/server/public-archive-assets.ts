import {inArray} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {allArticles,type Internal} from '@/lib/content';
import {ensureLive} from '@/lib/live';
import {stagingMediaPath} from '../../../shared/image-sources';
import {isCurrentPublicArticle,researchPublicSql} from './public-visibility';

const paths=new WeakMap<Internal,Set<string>>();
/** Only files actually referenced by a currently public publication may be served. */
export function archiveAssetPaths(article:Internal){
 const cached=paths.get(article);if(cached)return cached;
 const result=new Set<string>();
 const add=(url?:string)=>{
  if(!url)return;
  try{
   const target=new URL(url);
   const path=stagingMediaPath(target)??target.pathname;
   if(/^\/media\/(?:posts|catalog)\//.test(path))result.add(path);
  }catch{/* Invalid source references cannot grant public access. */}
 };
 add(article.image?.url);add(article.coverImage?.url);
 for(const block of article.blocks){if(block.type==='image')add(block.image.url);if(block.type==='gallery')for(const image of block.images)add(image.url);}
 paths.set(article,result);return result;
}
export async function archiveAssetIsPublic(path:string){
 await ensureLive();
 const owners=allArticles().filter(article=>archiveAssetPaths(article).has(path));
 if(!owners.length)return false;
 const rows=await db.select({slug:schema.posts.slug,status:schema.posts.status,active:schema.posts.active,publishedAt:schema.posts.publishedAt,researchPublic:researchPublicSql()}).from(schema.posts).where(inArray(schema.posts.slug,owners.map(article=>article.slug)));
 const bySlug=new Map(rows.map(row=>[row.slug,row]));
 return owners.some(article=>isCurrentPublicArticle(article,bySlug.get(article.slug)));
}
