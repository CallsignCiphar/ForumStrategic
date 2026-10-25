import {z} from "zod";
import {and,desc,eq,isNull,lte,or,sql} from "drizzle-orm";
import {db,schema} from "@/db/client";
import {api} from "@/server/route";
import {researchPublicSql} from "@/server/public-visibility";
import {ok} from "@/server/http";
export const GET=api(async req=>{
 const requested=z.coerce.number().int().min(1).max(100000).parse(new URL(req.url).searchParams.get("page")||1),p=schema.posts;
 const visible=and(researchPublicSql(),eq(p.status,"published"),or(isNull(p.publishedAt),lte(p.publishedAt,new Date())),sql`(not exists(select 1 from post_authors a where a.post_id=${p.id}) or exists(select 1 from post_authors a where a.post_id=${p.id} and a.removed_at is null))`);
 const records=await db.select({source:p.source,slug:p.slug,title:p.title,format:p.format,live:p.live,publication:p.publication,corrections:p.corrections}).from(p).where(and(visible,sql`jsonb_array_length(${p.corrections}) > 0`)).orderBy(desc(p.updatedAt));
 const all=records.flatMap(r=>{const v=r.live||r;const family=v.publication?.kind==='research'?'research':v.publication?.kind==='report'||r.source!=='archive'&&v.format==='Report'?'reports':'articles';return r.corrections.filter(n=>Number.isFinite(Date.parse(n.at))&&Date.parse(n.at)<=Date.now()).map((n,i)=>({id:r.slug+':'+i,title:v.title,url:`/${family}/${r.slug}`,...n}));}).sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id));
 const pageCount=Math.max(1,Math.ceil(all.length/20)),page=Math.min(requested,pageCount);
 return ok({items:all.slice((page-1)*20,page*20),total:all.length,page,pageCount});
});
