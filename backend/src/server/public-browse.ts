import {tagKey} from './taxonomy-tags';
import {and,eq} from "drizzle-orm";
import type {PublicBrowseFeed,PublicBrowseItem} from "@psf/contracts";
import {db,schema} from "@/db/client";
import {allArticles,toSummary} from "@/lib/content";
import {browseQuery} from "./public-browse-query";
import {researchPublicSql} from "./public-visibility";
import {ensureLive} from "@/lib/live";
import {intParam} from "@/lib/http";
import {newsroomPublic,newsroomVisible} from "./newsroom";
export const plainSummary=(html:string)=>html.replace(/<[^>]*>/g," ").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(match,key:string)=>{const named:Record<string,string>={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};if(!key.startsWith('#'))return named[key.toLowerCase()]??match;const code=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));return code>0&&code<=0x10ffff?String.fromCodePoint(code):match;}).replace(/\s+/g," ").trim();
type Entry={item:PublicBrowseItem;slug:string;time:number;topic:string;subtopic:string;type:string;search:string;countries:{code:string;name:string}[];institutions:string[];authors:string[];tags:string[]};
export async function publicBrowse(p:URLSearchParams,options:{includeNewsroom?:boolean}={}):Promise<PublicBrowseFeed>{
 const {now,q,kind,type,institution,country,tags,rawTag,tag,author,from,to,taxonomy,topic,subtopic,target,category}=await browseQuery(p);
 await ensureLive();
 const [posts,locations,newsRows]=await Promise.all([
  db.select({slug:schema.posts.slug,status:schema.posts.status,retraction:schema.posts.retraction,publishedAt:schema.posts.publishedAt,researchPublic:researchPublicSql()}).from(schema.posts),
  db.select({link:schema.contentLocations,code:schema.locations.countryCode,name:schema.locations.countryName}).from(schema.contentLocations).innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId)).where(and(eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true))),
  options.includeNewsroom!==false&&(!kind||kind==="newsroom")?db.select().from(schema.newsroomPosts).where(newsroomVisible(now)):Promise.resolve([]),
 ]);
 const bySlug=new Map(posts.map(row=>[row.slug,row])),located=new Map<string,{code:string;name:string}[]>();
 for(const row of locations){if(!row.code||!row.name)continue;const key=row.link.contentKind+":"+row.link.contentSlug,list=located.get(key)||[];if(!list.some(c=>c.code===row.code))list.push({code:row.code,name:row.name});located.set(key,list);}
 const entries:Entry[]=[];
 for(const a of allArticles()){
  const row=bySlug.get(a.slug),family=a.publicationKind||(a.format==="Report"?"report":"article"),published=Date.parse(a.publishedAt);
  if(!row&&a.provenance.source!=="pakstrategic-archive"||row&&(row.researchPublic===false||row.status!=="published"||row.publishedAt&&row.publishedAt>now)||published>now.getTime()||kind&&family!==kind||topic&&a.topic.slug!==topic||subtopic&&a.topic.subtopic?.slug!==subtopic)continue;
  const c=a.publication?.category?taxonomy.canonical(a.publication.category.id):null;
  if(target&&c?.id!==target.id&&c?.parentId!==target.id)continue;
  const summary={...toSummary(a),retraction:row?.retraction||undefined},publication=a.publication,publicationType=publication?.type||a.format;
  const item:PublicBrowseItem={kind:family,article:summary,...family==="research"?{research:{...summary,researchType:publicationType,abstract:publication?.abstract||a.summary,receivedAt:publication?.receivedAt||null,acceptedAt:publication?.acceptedAt||null,reviewerCount:publication?.reviewerCount||0}}:{}};
  const authors=publication?.authors.length?publication.authors.map(person=>person.name):[a.author.name];
 
  entries.push({authors,tags:tags.project(a.tags).map(tagKey),item,slug:a.slug,time:published,topic:a.topic.slug,subtopic:a.topic.subtopic?.slug||"",type:publicationType,search:[a.title,a.summary,publication?.abstract||"",...a.tags,a.author.name,...publication?.authors.map(author=>author.name)||[]].join(" ").toLowerCase(),countries:located.get(family+":"+a.slug)||[],institutions:[...new Set(publication?.authors.flatMap(author=>author.institution?[author.institution]:[])||[])]});
 }
 for(const n of await newsroomPublic(newsRows,now)){
  if(subtopic||category||topic&&n.topic?.slug!==topic)continue;
  const summaryText=plainSummary(n.summary);
  entries.push({authors:["PSF Newsroom"],tags:[],item:{kind:"newsroom",newsroom:n,summaryText},slug:n.slug,time:Date.parse(n.publishedAt),topic:n.topic?.slug||"",subtopic:"",type:"News update",search:(n.headline+" "+summaryText).toLowerCase(),countries:n.locationDetails?.countryCode?[{code:n.locationDetails.countryCode,name:n.locationDetails.countryName}]:[],institutions:[]});
 }
  const PKT=5*3600000;
 const types=[...new Set(entries.map(e=>e.type))].sort(),years=[...new Set(entries.map(e=>new Date(e.time+PKT).getUTCFullYear()))].sort((a,b)=>b-a),countries=[...new Map(entries.flatMap(e=>e.countries).map(c=>[c.code,c])).values()].sort((a,b)=>a.name.localeCompare(b.name)),institutions=[...new Set(entries.flatMap(e=>e.institutions))].sort((a,b)=>a.localeCompare(b));
 const result=entries.filter(e=>(!rawTag||!!tag&&e.tags.includes(tag.key))&&(!q||e.search.includes(q))&&(!author||e.authors.some(name=>name.toLowerCase()===author.toLowerCase()))&&(!type||e.type===type)&&(!institution||e.institutions.some(value=>value.toLowerCase()===institution.toLowerCase()))&&(!country||e.countries.some(c=>c.code===country))&&(from===null||e.time>=from)&&(to===null||e.time<to)).sort((a,b)=>b.time-a.time||a.slug.localeCompare(b.slug)||a.item.kind.localeCompare(b.item.kind));
 const size=intParam(p.get("pageSize"),12,1,50),pageCount=Math.max(1,Math.ceil(result.length/size)),page=Math.min(pageCount,intParam(p.get("page"),1,1,10000));
 return {items:result.slice((page-1)*size,page*size).map(e=>e.item),total:result.length,page,pageCount,pageSize:size,facets:{types,years,countries,institutions}};
}
