import {researchEnabled} from "./research-module";
import {createHash} from "node:crypto";
import {and,eq,isNull,lte,or,sql} from "drizzle-orm";
import type {CoverageData,CoverageFilters,CoverageHeadline,CoverageItem,CoverageKind,CoverageLocation,CoveragePoint,Paginated} from "@psf/contracts";
import {db,schema} from "@/db/client";
import {allArticles,toSummary} from "@/lib/content";
import {ensureLive} from "@/lib/live";
import {taxonomySnapshot} from "./taxonomy";
import {bad} from "./http";
import {globeSettings,publicGlobeConfig} from "./globe-management";
import {newsroomPublic} from "./newsroom";

export const COVERAGE_KINDS:CoverageKind[]=["article","report","research","newsroom"];
export const COVERAGE_REGIONS=["south-asia","middle-east","central-asia","east-asia","southeast-asia","europe","africa","north-america","latin-america","oceania"];
const day=86400000;
function date(value:string,field:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw bad("Choose a valid date.",field);
 return new Date(value+"T00:00:00+05:00");
}
export async function coverageFilters(p:URLSearchParams,now=new Date()){
 const range=p.get("range")||(p.has("from")||p.has("to")?"custom":"90");
 if(!["7","30","90","365","all","custom"].includes(range))throw bad("Choose a valid publication period.","range");
 const researchOn=await researchEnabled();
 let types=[...new Set(p.has("types")?(p.get("types")||"").split(",").filter(Boolean).map(t=>t==="news"?"newsroom":t):COVERAGE_KINDS)] as CoverageKind[];
 if(types.some(t=>!COVERAGE_KINDS.includes(t)))throw bad("Choose valid content types.","types");
 if(!researchOn)types=types.filter(type=>type!=="research");
 const taxonomy=await taxonomySnapshot(),rawTopic=p.get("topic")||"",rawSub=p.get("subtopic")||"",region=p.get("region")||"",country=(p.get("country")||"").toUpperCase();
 const parent=taxonomy.resolve("/topics/"+rawTopic),child=rawSub?taxonomy.resolve("/topics/"+rawTopic+"/"+rawSub):null;
 if(rawTopic&&!parent)throw bad("Choose a valid topic.","topic");
 if(rawSub&&(!child||child.kind!=="subtopic"))throw bad("Choose a subtopic within the selected topic.","subtopic");
 const resolved=taxonomy.classification(rawTopic,rawSub),topic=rawTopic?resolved.slug:"",subtopic=rawSub?resolved.subtopic?.slug||"":"";
 if(region&&!COVERAGE_REGIONS.includes(region))throw bad("Choose a valid region.","region");
 if(country&&!/^[A-Z]{2}$/.test(country))throw bad("Choose a valid country.","country");
 const from=range==="custom"?date(p.get("from")||"","from"):range==="all"?null:new Date(now.getTime()-Number(range)*day);
 const to=range==="custom"?new Date(date(p.get("to")||"","to").getTime()+day):null;
 if(from&&to&&from>=to)throw bad("The end date must be on or after the start date.","to");
 const filters:CoverageFilters={range,types,topic,subtopic,region,country,from:range==="custom"?p.get("from")!:"",to:range==="custom"?p.get("to")!:""};
 return {filters,from,to};
}
const locationView=(l:typeof schema.locations.$inferSelect):CoverageLocation=>({id:l.id,name:l.name,countryCode:l.countryCode||"",countryName:l.countryName||l.name,region:l.region,lon:l.lon,lat:l.lat});
const counts=():Record<CoverageKind,number>=>({article:0,report:0,research:0,newsroom:0});
const headline=({locations,summary,...item}:CoverageItem):CoverageHeadline=>item;

/** Fresh publication-state checks supplement the cached article projection; private work cannot fall through. */
async function collect(p:URLSearchParams){
 const settings=await globeSettings();const query=new URLSearchParams(p);if(!query.has("range")&&!query.has("from")&&!query.has("to"))query.set("range",settings.defaultRange);
 const now=new Date(),parsed=await coverageFilters(query,now),{filters,from,to}=parsed;
 await ensureLive();
 const [linked,research,newsRows]=await Promise.all([
  db.select({link:schema.contentLocations,location:schema.locations,postId:schema.posts.id,slug:schema.posts.slug}).from(schema.contentLocations)
   .innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId))
   .innerJoin(schema.posts,eq(schema.posts.slug,schema.contentLocations.contentSlug))
   .where(and(eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true),eq(schema.posts.status,"published"),eq(schema.posts.active,true),isNull(schema.posts.deletedAt),isNull(schema.posts.purgedAt),isNull(schema.posts.retraction),lte(schema.posts.publishedAt,now))),
  db.select({postId:schema.submissions.publishedPostId}).from(schema.submissions).where(eq(schema.submissions.status,"published")),
  filters.types.includes("newsroom")?db.select({post:schema.newsroomPosts,location:schema.locations}).from(schema.newsroomPosts)
   .innerJoin(schema.locations,eq(schema.locations.id,schema.newsroomPosts.locationId))
   .leftJoin(schema.users,eq(schema.users.id,schema.newsroomPosts.createdBy))
   .where(and(eq(schema.newsroomPosts.status,"published"),eq(schema.newsroomPosts.active,true),isNull(schema.newsroomPosts.purgedAt),isNull(schema.newsroomPosts.deletedAt),lte(schema.newsroomPosts.publishedAt,now),eq(schema.locations.active,true),or(isNull(schema.newsroomPosts.expiresAt),sql`${schema.newsroomPosts.expiresAt} > ${now}`),or(isNull(schema.newsroomPosts.createdBy),sql`${schema.users.status} <> 'banned'`))):Promise.resolve([]),
 ]);
 const papers=new Set(research.map(r=>r.postId)),bySlug=new Map(allArticles().map(a=>[a.slug,a])),articles=new Map<string,CoverageItem>();
 for(const {link,location,postId,slug} of linked){
  const article=bySlug.get(slug);if(!article)continue;
  const kind:CoverageKind=article.publicationKind||(article.format==="Report"?"report":"article");
  if(link.contentKind!==kind||kind==="research"&&!papers.has(postId))continue;
  const key=kind+":"+slug,existing=articles.get(key);
  if(existing){if(!existing.locations.some(l=>l.id===location.id))existing.locations.push(locationView(location));continue;}
  const a=toSummary(article);
  articles.set(key,{id:postId,slug,kind,title:a.title,href:`/${kind==="research"?"research":kind==="report"?"reports":"articles"}/${slug}`,publishedAt:a.publishedAt,byline:a.author.name,format:a.format,topic:{slug:a.topic.slug,name:a.topic.name},image:a.image,summary:a.summary,breaking:false,locations:[locationView(location)]});
 }
 const publicNews=await newsroomPublic(newsRows.map(r=>r.post),now);
 for(let i=0;i<publicNews.length;i++){
  const n=publicNews[i];articles.set("newsroom:"+n.slug,{id:n.id,slug:n.slug,kind:"newsroom",title:n.headline,href:"/newsroom/"+n.slug,publishedAt:n.publishedAt,byline:"PSF Newsroom",format:"News",topic:n.topic||{slug:"",name:"Newsroom"},image:n.image,summary:n.summary.replace(/<[^>]*>/g,""),breaking:n.breaking,locations:[locationView(newsRows[i].location)]});
 }
 const items=[...articles.values()].filter(item=>{
  const timestamp=Date.parse(item.publishedAt);
  return filters.types.includes(item.kind)&&timestamp<=now.getTime()&&(!from||timestamp>=from.getTime())&&(!to||timestamp<to.getTime())&&(!filters.topic||item.topic.slug===filters.topic)&&(!filters.subtopic||item.kind!=="newsroom"&&bySlug.get(item.slug)?.topic.subtopic?.slug===filters.subtopic)&&(!filters.region||item.locations.some(l=>l.region===filters.region))&&(!filters.country||item.locations.some(l=>l.countryCode===filters.country));
 }).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id));
 return {items,now,filters};
}
export async function coverageData(p:URLSearchParams):Promise<CoverageData>{
 const {items,now,filters}=await collect(p),groups=new Map<string,{location:CoverageLocation;items:CoverageItem[]}>(),countries=new Map<string,{location:CoverageLocation;keys:Set<string>}>();
 for(const item of items)for(const location of item.locations){
  if(filters.region&&location.region!==filters.region||filters.country&&location.countryCode!==filters.country)continue;
  const group=groups.get(location.id)||{location,items:[]};group.items.push(item);groups.set(location.id,group);
  const country=countries.get(location.countryCode)||{location,keys:new Set<string>()};country.keys.add(item.kind+":"+item.slug);countries.set(location.countryCode,country);
 }
 const points:CoveragePoint[]=[...groups.values()].map(({location,items}):CoveragePoint=>{
  const tally=counts();for(const item of items)tally[item.kind]++;
  const latest=items[0],age=now.getTime()-Date.parse(latest.publishedAt),breaking=items.some(i=>i.kind==="newsroom"&&i.breaking&&now.getTime()-Date.parse(i.publishedAt)<=2*day);
  return {...location,count:items.length,counts:tally,latest:headline(latest),recency:breaking?"breaking":age<=7*day?"week":age<=30*day?"month":"older"};
 }).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
 // Only eligible public card fields contribute; no private draft or account metadata is exposed.
 const revision=createHash("sha256").update(JSON.stringify(items.map(item=>({...item,locations:item.locations.toSorted((a,b)=>a.id.localeCompare(b.id))})))).digest("hex");
 return {revision,config:await publicGlobeConfig(),filters,points,totals:{items:items.length,locations:points.length,countries:countries.size,lastPublishedAt:items[0]?.publishedAt||null},countries:[...countries.entries()].map(([code,{location,keys}])=>({code,name:location.countryName,region:location.region,count:keys.size,lon:location.lon,lat:location.lat})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)),generatedAt:now.toISOString()};
}
export async function coverageItems(p:URLSearchParams):Promise<Paginated<CoverageItem>>{
 const location=p.get("loc");if(location&&!/^[a-z0-9-]{2,100}$/.test(location))throw bad("Choose a valid location.","loc");
 const {items}=await collect(p),filtered=items.filter(i=>!location||i.locations.some(l=>l.id===location));
 const pageSize=Math.min(12,Math.max(1,Number.parseInt(p.get("pageSize")||"12",10)||12)),pageCount=Math.max(1,Math.ceil(filtered.length/pageSize)),page=Math.min(pageCount,Math.max(1,Number.parseInt(p.get("page")||"1",10)||1));
 return {items:filtered.slice((page-1)*pageSize,page*pageSize),total:filtered.length,page,pageSize,pageCount};
}
