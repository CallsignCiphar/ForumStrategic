import {tagKey} from './taxonomy-tags';
import {and,eq,sql} from "drizzle-orm";
import type {PublicBrowseFeed,PublicBrowseItem} from "@psf/contracts";
import {db,schema} from "@/db/client";
import {allArticles,toSummary} from "@/lib/content";
import {browseQuery} from "./public-browse-query";
import {researchPublicSql} from "./public-visibility";
import {ensureLive} from "@/lib/live";
import {intParam} from "@/lib/http";
import {newsroomPublic,newsroomVisible} from "./newsroom";
import {plainSummary} from '../../../shared/publication-seo';
export {plainSummary};
type Entry={item:PublicBrowseItem;id?:string;slug:string;time:number;topic:string;subtopic:string;type:string;search:string;countries:{code:string;name:string}[];institutions:string[];authors:string[];tags:string[]};
/** Totals behind the "most read" and "most downloaded" orders; the other orders need no readership query. */
async function readership(sort:string,now:Date){
 if(!sort.startsWith("most-"))return new Map<string,number>();
 const since=new Date(now.getTime()+5*3600000-29*86400000).toISOString().slice(0,10);
 const result=await db.execute<{id:string;total:string}>(sort==="most-read"?sql`select item_id as id,sum(reads) as total from item_read_counts group by item_id`
  :sort==="most-read-30"?sql`select item_id as id,sum(reads) as total from daily_item_stats where day>=${since}::date group by item_id`
  :sql`select item_id as id,sum(downloads) as total from daily_item_stats group by item_id`);
 return new Map(result.rows.map(row=>[row.id,Number(row.total)]));
}
export async function publicBrowse(p:URLSearchParams,options:{includeNewsroom?:boolean}={}):Promise<PublicBrowseFeed>{
 const {now,q,kinds,types:wantedTypes,institutions:wantedInstitutions,countries:wantedCountries,years:wantedYears,tags,rawTag,tag,authors,sort,from,to,taxonomy,topics,subtopics,targets}=await browseQuery(p);
 await ensureLive();
 const [posts,locations,newsRows]=await Promise.all([
  db.select({id:schema.posts.id,slug:schema.posts.slug,status:schema.posts.status,retraction:schema.posts.retraction,publishedAt:schema.posts.publishedAt,researchPublic:researchPublicSql()}).from(schema.posts),
  db.select({link:schema.contentLocations,code:schema.locations.countryCode,name:schema.locations.countryName}).from(schema.contentLocations).innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId)).where(and(eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true))),
  options.includeNewsroom!==false&&(!kinds.length||kinds.includes("newsroom"))?db.select().from(schema.newsroomPosts).where(newsroomVisible(now)):Promise.resolve([]),
 ]);
 const bySlug=new Map(posts.map(row=>[row.slug,row])),located=new Map<string,{code:string;name:string}[]>();
 for(const row of locations){if(!row.code||!row.name)continue;const key=row.link.contentKind+":"+row.link.contentSlug,list=located.get(key)||[];if(!list.some(c=>c.code===row.code))list.push({code:row.code,name:row.name});located.set(key,list);}
 const entries:Entry[]=[];
 for(const a of allArticles()){
  const row=bySlug.get(a.slug),family=a.publicationKind||(a.format==="Report"?"report":"article"),published=Date.parse(a.publishedAt);
  if(!row&&a.provenance.source!=="pakstrategic-archive"||row&&(row.researchPublic===false||row.status!=="published"||row.publishedAt&&row.publishedAt>now)||published>now.getTime()||kinds.length&&!kinds.includes(family)||topics.length&&!topics.includes(a.topic.slug)||subtopics.length&&!subtopics.includes(a.topic.subtopic?.slug||""))continue;
  const c=a.publication?.category?taxonomy.canonical(a.publication.category.id):null;
  if(targets.length&&!targets.some(target=>c?.id===target.id||c?.parentId===target.id))continue;
  const summary={...toSummary(a),retraction:row?.retraction||undefined},publication=a.publication,publicationType=family==='article'?taxonomy.labelName(publication?.type||a.format):publication?.type||a.format;
  const item:PublicBrowseItem={kind:family,article:summary,...family==="research"?{research:{...summary,researchType:publicationType,abstract:publication?.abstract||a.summary,receivedAt:publication?.receivedAt||null,acceptedAt:publication?.acceptedAt||null,reviewerCount:publication?.reviewerCount||0}}:{}};
  const authors=publication?.authors.length?publication.authors.map(person=>person.name):[a.author.name];

  entries.push({id:row?.id,authors,tags:tags.project(a.tags).map(tagKey),item,slug:a.slug,time:published,topic:a.topic.slug,subtopic:a.topic.subtopic?.slug||"",type:publicationType,search:[a.title,a.summary,publication?.abstract||"",...a.tags,a.author.name,...publication?.authors.map(author=>author.name)||[]].join(" ").toLowerCase(),countries:located.get(family+":"+a.slug)||[],institutions:[...new Set(publication?.authors.flatMap(author=>author.institution?[author.institution]:[])||[])]});
 }
 for(const n of await newsroomPublic(newsRows,now)){
  if(subtopics.length||targets.length||topics.length&&!topics.includes(n.topic?.slug||""))continue;
  const summaryText=plainSummary(n.summary);
  entries.push({id:n.id,authors:["PSF Newsroom"],tags:[],item:{kind:"newsroom",newsroom:n,summaryText},slug:n.slug,time:Date.parse(n.publishedAt),topic:n.topic?.slug||"",subtopic:"",type:"News update",search:(n.headline+" "+summaryText).toLowerCase(),countries:n.locationDetails?.countryCode?[{code:n.locationDetails.countryCode,name:n.locationDetails.countryName}]:[],institutions:[]});
 }
  const PKT=5*3600000;
 const types=[...new Set(entries.map(e=>e.type))].sort(),years=[...new Set(entries.map(e=>new Date(e.time+PKT).getUTCFullYear()))].sort((a,b)=>b-a),countries=[...new Map(entries.flatMap(e=>e.countries).map(c=>[c.code,c])).values()].sort((a,b)=>a.name.localeCompare(b.name)),institutions=[...new Set(entries.flatMap(e=>e.institutions))].sort((a,b)=>a.localeCompare(b));
 const among=(wanted:string[],values:string[])=>!wanted.length||values.some(value=>wanted.some(item=>item.toLowerCase()===value.toLowerCase()));
 const popularity=await readership(sort,now);
 const result=entries.filter(e=>(!rawTag||!!tag&&e.tags.includes(tag.key))&&(!q||e.search.includes(q))&&among(authors,e.authors)&&(!wantedTypes.length||wantedTypes.includes(e.type))&&among(wantedInstitutions,e.institutions)&&among(wantedCountries,e.countries.map(c=>c.code))&&(!wantedYears.length||wantedYears.includes(new Date(e.time+PKT).getUTCFullYear()))&&(from===null||e.time>=from)&&(to===null||e.time<to)).sort((a,b)=>(popularity.get(b.id||"")||0)-(popularity.get(a.id||"")||0)||(sort==="oldest"?a.time-b.time:b.time-a.time)||a.slug.localeCompare(b.slug)||a.item.kind.localeCompare(b.item.kind));
 const size=intParam(p.get("pageSize"),12,1,50),pageCount=Math.max(1,Math.ceil(result.length/size)),page=Math.min(pageCount,intParam(p.get("page"),1,1,10000));
 return {items:result.slice((page-1)*size,page*size).map(e=>e.item),total:result.length,page,pageCount,pageSize:size,facets:{types,years,countries,institutions}};
}
