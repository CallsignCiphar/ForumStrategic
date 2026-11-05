import {createHash} from "node:crypto";
import {and,desc,eq,gte,inArray,isNull,lte,or,sql} from "drizzle-orm";
import {z} from "zod";
import type {CoverageHealthData,CoverageHealthDetail,CoverageHealthItem,CoverageKind,CoverageLocation} from "@psf/contracts";
import {db,schema} from "@/db/client";
import {allArticles,findArticle,toSummary} from "@/lib/content";
import {ensureLive,bustLive} from "@/lib/live";
import {researchPublicSql} from "./public-visibility";
import {withPublicationLocations} from "./publication-locations";
import {addRevision,snapshotOf} from "./publication-snapshots";
import {stripTags} from "@/lib/sanitize";
import {newsroomPublic,newsroomVisible} from "./newsroom";
import {lockRoleManagement} from "./role-management";
import {audit} from "./audit";
import {bad,conflict,notFound} from "./http";
import {revalidateSite} from "./revalidate";
import type {AuthUser} from "./session";

const kinds=["article","report","research","newsroom"] as const;
const family=z.enum(kinds);
const locationView=(l:typeof schema.locations.$inferSelect):CoverageLocation=>({id:l.id,name:l.name,region:l.region,countryCode:l.countryCode||"",countryName:l.countryName||l.name,lon:l.lon,lat:l.lat});
const postKind=(p:typeof schema.posts.$inferSelect):CoverageKind=>p.live?.publication?.kind||p.publication?.kind||(p.source!=="archive"&&p.format==="Report"?"report":"article");
export const CoverageLocationInput=z.object({revision:z.string().regex(/^[a-f0-9]{64}$/),locationIds:z.array(z.string().regex(/^[a-z0-9-]{2,100}$/)).max(5).refine(ids=>new Set(ids).size===ids.length,"Choose each location only once."),confirmed:z.literal(true)});

export async function publicCoveragePublication(executor:Pick<typeof db,"select">,kind:CoverageKind,id:string,lock=false){
 z.uuid().parse(id);const now=new Date();
 if(kind==="newsroom"){
  const query=executor.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.id,id),newsroomVisible(now)));
  const [row]=await (lock?query.for("update"):query);
  if(!row)throw notFound();return {kind,row};
 }
 const query=executor.select().from(schema.posts).where(and(eq(schema.posts.id,id),eq(schema.posts.status,"published"),researchPublicSql(),isNull(schema.posts.retraction),lte(schema.posts.publishedAt,now)));
 const [row]=await (lock?query.for("update"):query);
 if(!row||postKind(row)!==kind)throw notFound();
 if(kind==="research"){
  const [published]=await executor.select({id:schema.submissions.id}).from(schema.submissions).where(and(eq(schema.submissions.publishedPostId,id),eq(schema.submissions.status,"published")));
  if(!published)throw notFound();
 }
 return {kind,row};
}
async function current(executor:Pick<typeof db,"select">,kind:CoverageKind,id:string,lock=false){
 const record=await publicCoveragePublication(executor,kind,id,lock),isNews=record.kind==="newsroom";
 const links=isNews?[]:await executor.select().from(schema.contentLocations).where(and(eq(schema.contentLocations.contentKind,kind),eq(schema.contentLocations.contentSlug,record.row.slug))).orderBy(desc(schema.contentLocations.primary),schema.contentLocations.locationId);
 const ids=isNews?("locationId" in record.row&&record.row.locationId?[record.row.locationId]:[]):links.map(l=>l.locationId);
 const locations=ids.length?await executor.select().from(schema.locations).where(inArray(schema.locations.id,ids)):[];
 const byId=new Map(locations.map(l=>[l.id,l]));
 const revision=createHash("sha256").update(JSON.stringify({kind,id,updatedAt:record.row.updatedAt,links:isNews?ids:links})).digest("hex");
 return {record,revision,locations:ids.flatMap(id=>{const l=byId.get(id);return l?[{...locationView(l),active:l.active,primary:isNews||!!links.find(r=>r.locationId===id)?.primary,confirmed:isNews||!!links.find(r=>r.locationId===id)?.confirmed}]:[]})};
}

export async function coverageHealth(p:URLSearchParams):Promise<CoverageHealthData>{
 const kind=p.get("kind")||"",source=p.get("source")||"",state=p.get("state")||"missing",q=(p.get("q")||"").trim().slice(0,120);
 if(kind&&!kinds.includes(kind as CoverageKind))throw bad("Choose a valid content type.");
 if(source&&!["archive","studio","newsroom"].includes(source))throw bad("Choose a valid source.");
 if(!["missing","mapped","all"].includes(state))throw bad("Choose a valid location state.");
 await ensureLive();const now=new Date();
 const [posts,links,papers,news]=await Promise.all([
  db.select({id:schema.posts.id,slug:schema.posts.slug,source:schema.posts.source}).from(schema.posts).where(and(eq(schema.posts.status,"published"),researchPublicSql(),isNull(schema.posts.retraction),lte(schema.posts.publishedAt,now))),
  db.select({kind:schema.contentLocations.contentKind,slug:schema.contentLocations.contentSlug,location:schema.locations}).from(schema.contentLocations).innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId)).where(and(eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true))),
  db.select({id:schema.submissions.publishedPostId}).from(schema.submissions).where(eq(schema.submissions.status,"published")),
  db.select().from(schema.newsroomPosts).where(newsroomVisible(now)),
 ]);
 const bySlug=new Map(allArticles().map(a=>[a.slug,a])),research=new Set(papers.map(p=>p.id)),byKey=new Map<string,CoverageLocation[]>();
 for(const link of links){const key=link.kind+":"+link.slug;byKey.set(key,[...(byKey.get(key)||[]),locationView(link.location)]);}
 const rows:CoverageHealthItem[]=[];
 for(const post of posts){const a=bySlug.get(post.slug);if(!a)continue;const kind=a.publicationKind||(a.format==="Report"?"report":"article");if(kind==="research"&&!research.has(post.id))continue;const summary=toSummary(a);rows.push({id:post.id,slug:post.slug,kind,title:a.title,summary:a.summary,image:summary.image,publishedAt:a.publishedAt,source:post.source==="archive"?"archive":"studio",href:`/${kind==="research"?"research":kind==="report"?"reports":"articles"}/${a.slug}`,locations:byKey.get(kind+":"+a.slug)||[]});}
 const publicNews=await newsroomPublic(news,now),newsLocationIds=news.flatMap(n=>n.locationId?[n.locationId]:[]),newsLocations=newsLocationIds.length?await db.select().from(schema.locations).where(and(inArray(schema.locations.id,newsLocationIds),eq(schema.locations.active,true))):[];
 const locationById=new Map(newsLocations.map(l=>[l.id,l]));
 for(let i=0;i<news.length;i++){const item=publicNews[i],location=locationById.get(news[i].locationId||"");rows.push({id:item.id,slug:item.slug,kind:"newsroom",title:item.headline,summary:stripTags(item.summary),image:item.image,publishedAt:item.publishedAt,source:"newsroom",href:"/newsroom/"+item.slug,locations:location?[locationView(location)]:[]});}
 rows.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id));
 const counts={total:rows.length,missing:rows.filter(r=>!r.locations.length).length,mapped:rows.filter(r=>r.locations.length).length,archiveMissing:rows.filter(r=>r.source==="archive"&&!r.locations.length).length};
 const ranked=new Map<string,CoverageLocation&{count:number}>();
 for(const row of rows)for(const location of row.locations){const existing=ranked.get(location.id);if(existing)existing.count++;else ranked.set(location.id,{...location,count:1});}
 const topLocations=[...ranked.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)).slice(0,10);
 let search=q;
 if(/^(https?:\/\/|\/)/.test(q)){try{search=decodeURIComponent(new URL(q,"https://www.forumstrategic.com").pathname.split("/").filter(Boolean).at(-1)||q);}catch{search=q;}}
 const filtered=rows.filter(r=>(!kind||kind===r.kind)&&(!source||source===r.source)&&(state==="all"||state==="missing"&&!r.locations.length||state==="mapped"&&!!r.locations.length)&&(!q||(r.title+" "+r.slug).toLowerCase().includes(search.toLowerCase())));
 const pageSize=25,pageCount=Math.max(1,Math.ceil(filtered.length/pageSize)),page=Math.min(pageCount,Math.max(1,Number.parseInt(p.get("page")||"1",10)||1));
 return {items:filtered.slice((page-1)*pageSize,page*pageSize),total:filtered.length,page,pageCount,pageSize,counts,topLocations,filters:{kind,source,state,q}};
}

async function suggestions(title:string,text:string,selected:string[]){
 // Conservative name matching is a review aid, not automatic geotagging. Ambiguous common words
 // and small settlements remain available through manual search; no suggestion writes a tag.
 const common=new Set(["most","more","many","some","first","final","major","while","there","these","will","also","part","system","navy","army","force","muhammad","mohammad","khan"]);
 const words=(title+" "+text).slice(0,12000).match(/[\p{L}]+(?:['’-][\p{L}]+)*/gu)||[],terms=new Set<string>();
 for(let i=0;i<words.length;i++)for(let n=1;n<=4&&i+n<=words.length;n++){const phrase=words.slice(i,i+n);if(!/^[\p{Lu}]/u.test(phrase[0]))continue;const term=phrase.join(" ").toLowerCase();if(term.length>=4&&!common.has(term))terms.add(term);}
 if(!terms.size)return [];
 const matches=await db.select().from(schema.locations).where(and(eq(schema.locations.active,true),inArray(sql`lower(${schema.locations.name})`,[...terms]),or(sql`${schema.locations.id} like 'country-%'`,gte(schema.locations.population,10000)))).orderBy(desc(sql`case when ${schema.locations.id} like 'country-%' then 1 else 0 end`),desc(schema.locations.population)).limit(30);
 return matches.filter(l=>!selected.includes(l.id)).sort((a,b)=>Number(title.toLowerCase().includes(b.name.toLowerCase()))-Number(title.toLowerCase().includes(a.name.toLowerCase()))||Number(b.id.startsWith("country-"))-Number(a.id.startsWith("country-"))||b.population-a.population).slice(0,10).map(l=>({...locationView(l),administrativeArea:l.administrativeArea,district:l.district,reason:"Place name appears in the publication. Check the context before choosing it."}));
}
export async function coverageHealthDetail(kindValue:string,id:string):Promise<CoverageHealthDetail>{
 const kind=family.parse(kindValue),data=await current(db,kind,id);
 await ensureLive();const article=kind!=="newsroom"?findArticle(data.record.row.slug):undefined;
 const news=kind==="newsroom"?(await newsroomPublic([data.record.row as typeof schema.newsroomPosts.$inferSelect],new Date()))[0]:null;
 if(!article&&!news)throw notFound();
 const title=article?.title||news!.headline,summary=article?.summary||stripTags(news!.summary),text=article?.bodyText||summary;
 const item:CoverageHealthItem={id,kind,slug:data.record.row.slug,title,summary,image:article?toSummary(article).image:news!.image,publishedAt:article?.publishedAt||news!.publishedAt,source:kind==="newsroom"?"newsroom":"source" in data.record.row&&data.record.row.source==="archive"?"archive":"studio",href:`/${kind==="article"?"articles":kind==="report"?"reports":kind==="research"?"research":"newsroom"}/${data.record.row.slug}`,locations:data.locations};
 return {item,revision:data.revision,locations:data.locations,excerpt:text.slice(0,3000),suggestions:await suggestions(title,summary+" "+text,data.locations.map(l=>l.id))};
}
export async function saveCoverageLocations(req:Request,user:AuthUser,kindValue:string,id:string,input:z.infer<typeof CoverageLocationInput>){
 const kind=family.parse(kindValue);
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,"globe.manage"),before=await current(tx,kind,id,true);
  if(before.revision!==input.revision)throw conflict("This publication or its locations changed. Reload it before confirming locations.");
  if(kind==="newsroom"&&input.locationIds.length!==1)throw bad("Choose one primary location for a newsroom update.","locationIds");
  const places=input.locationIds.length?await tx.select({id:schema.locations.id}).from(schema.locations).where(and(inArray(schema.locations.id,input.locationIds),eq(schema.locations.active,true))).for("share"):[];
  if(places.length!==input.locationIds.length)throw bad("Choose active locations from the standard dataset.","locationIds");
  const snapshotBefore=before.record.kind!=='newsroom'&&before.record.row.publication?await withPublicationLocations(tx,before.record.row):null;
  const now=new Date();
  if(kind==="newsroom")await tx.update(schema.newsroomPosts).set({locationId:input.locationIds[0],updatedAt:now,updatedBy:actor.id,version:sql`${schema.newsroomPosts.version}+1`}).where(eq(schema.newsroomPosts.id,id));
  else {
   await tx.delete(schema.contentLocations).where(and(eq(schema.contentLocations.contentKind,kind),eq(schema.contentLocations.contentSlug,before.record.row.slug)));
   if(input.locationIds.length)await tx.insert(schema.contentLocations).values(input.locationIds.map((locationId,i)=>({contentKind:kind,contentSlug:before.record.row.slug,locationId,primary:i===0,confirmed:true,confirmedBy:actor.id,confirmedAt:now})));
   if(before.record.kind!=='newsroom'&&before.record.row.publication){
    const p=snapshotBefore!,publication=p.publication!;
    await addRevision(p,'manual',actor.id,tx,'Before confirmed location correction.');
    const oldIds=before.locations.filter(l=>l.confirmed).map(l=>l.id),workingIds=before.record.row.publication?.locationIds;
    const pending=workingIds!==undefined&&JSON.stringify(workingIds)!==JSON.stringify(oldIds);
    const live=p.live||snapshotOf(p);
    const [after]=await tx.update(schema.posts).set({publication:{...publication,locationIds:pending?workingIds:input.locationIds},live:{...live,publication:live.publication?{...live.publication,locationIds:input.locationIds}:live.publication},version:p.version+1,updatedAt:now,publicUpdatedAt:now,updatedBy:actor.id}).where(eq(schema.posts.id,id)).returning();
    await addRevision(after,'manual',actor.id,tx,'Confirmed publication locations.');
   }

  }
  await audit(req,actor,"coverage.locations_confirmed",{type:kind==="newsroom"?"newsroom":"post",id},{locations:before.locations.map(l=>({id:l.id,primary:l.primary,confirmed:l.confirmed}))},{locations:input.locationIds,primary:input.locationIds[0]||null},tx);
 });
 bustLive();await revalidateSite(["articles","coverage","home",...(kind==="newsroom"?["newsroom"]:[])]);
 return coverageHealthDetail(kind,id);
}
