import {and,sql} from "drizzle-orm";
import {db,schema} from "@/db/client";
import {classificationSql} from "@/server/taxonomy";
import {newsroomVisible} from "@/server/newsroom";
import {api} from "@/server/route";
import {ok,bad} from "@/server/http";
import {taxonomySnapshot} from "@/server/taxonomy";
import {ensureLive} from "@/lib/live";
import {allArticles} from "@/lib/content";
export const GET=api(async req=>{
 const path=new URL(req.url).searchParams.get("path")||"";
 if(!/^\/(?:topics|reports\/category|research\/category|gallery\/category)\/[a-z0-9-]{2,80}(?:\/[a-z0-9-]{2,80})?$/.test(path))throw bad("Choose a valid category path.");
 const t=await taxonomySnapshot();
 let id=t.byPath.get(path),row=t.resolve(path);
 // The four original gallery categories were created without a stored address.
 const seeded=!id&&path.startsWith("/gallery/category/")?t.rows.find(r=>r.kind==="gallery_category"&&"/gallery/category/"+r.slug===path):undefined;
 if(seeded){id=seeded.id;row=t.canonical(seeded.id);}
 if(!id)return ok({state:"unknown"});if(!row)return ok({state:"gone"});
 const category=t.present(row);
 if(category.path!==path)return ok({state:"redirect",path:category.path});
 await ensureLive();
 const articles=allArticles(),topic=row.kind==='subtopic'?t.canonical(row.parentId):row;
 let count=articles.filter(a=>row.kind==='topic'?a.topic.slug===row.slug:row.kind==='subtopic'?a.topic.slug===topic?.slug&&a.topic.subtopic?.slug===row.slug:a.publication?.category?.id===row.id||a.publication?.category&&t.canonical(a.publication.category.id)?.parentId===row.id).length;
 if(row.kind==='topic'){const projection=classificationSql(t,schema.newsroomPosts.topicSlug);const [news]=await db.select({n:sql<number>`count(*)::int`}).from(schema.newsroomPosts).where(and(newsroomVisible(new Date()),sql`${projection.topic}=${row.slug}`));count+=news.n;}
 if(!t.enabled(row)&&!count)return ok({state:"gone"});
 return ok({state:"available",path:category.path,category,publishedCount:count,...topic?.kind==='topic'?{topic:t.topicItem(topic,true)}:{}});
});
