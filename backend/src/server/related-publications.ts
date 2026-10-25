import {and,eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {toSummary} from '@/lib/content';
import {currentPublicArticles} from './public-visibility';
import {notFound} from './http';
/** Prefer the same subtopic, then topic, then confirmed country; never recommend removed work. */
export async function relatedPublications(slug:string){
 const articles=await currentPublicArticles(),source=articles.find(a=>a.slug===slug);if(!source)throw notFound('Publication not found.');
 const links=await db.select({slug:schema.contentLocations.contentSlug,kind:schema.contentLocations.contentKind,country:schema.locations.countryCode}).from(schema.contentLocations).innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId)).where(and(eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true)));
 const family=(a:typeof source)=>a.publicationKind||(a.format==='Report'?'report':'article');
 const places=new Map<string,Set<string>>();for(const link of links){if(!link.country)continue;const key=link.kind+':'+link.slug,set=places.get(key)||new Set<string>();set.add(link.country);places.set(key,set);}
 const countries=places.get(family(source)+':'+source.slug)||new Set<string>();
 const score=(a:typeof source)=>a.topic.slug===source.topic.slug?(source.topic.subtopic?.slug&&a.topic.subtopic?.slug===source.topic.subtopic.slug?3:2):[...places.get(family(a)+':'+a.slug)||[]].some(code=>countries.has(code))?1:0;
 return {items:articles.filter(a=>a.slug!==slug&&!a.retraction&&score(a)>0).sort((a,b)=>score(b)-score(a)||Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.slug.localeCompare(b.slug)).slice(0,3).map(toSummary)};
}
