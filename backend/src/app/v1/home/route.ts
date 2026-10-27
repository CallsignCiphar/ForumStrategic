import {homeComposition} from '@/server/home-composition';
import {publicResearchStats} from '@/server/public-research-stats';
import {mostRead} from "@/server/readership";
import { currentPublicArticles } from "@/server/public-visibility";
import type { HomeFeed,Subtopic } from "@psf/contracts";
import { toSummary } from "@/lib/content";
import { json,preflight } from "@/lib/http";
import { taxonomySnapshot } from "@/server/taxonomy";
import { featuredContent } from "@/server/featured";
export const dynamic="force-dynamic";
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){
 const taxonomy=await taxonomySnapshot(),TOPICS=taxonomy.topics();
 const getTopic=(slug:string)=>{const row=taxonomy.resolve("/topics/"+slug);return row?taxonomy.topicItem(row):undefined;};
 const [all,featured]=await Promise.all([currentPublicArticles().then(items=>items.filter(a=>!a.retraction)),featuredContent()]),slots=featured.slots,dates=all.map(a=>a.publishedAt).sort();
 const topicItems=(slug:string)=>all.filter(a=>a.topic.slug===slug).map(toSummary);
 const defence=getTopic("defence")!,geopolitics=topicItems("geopolitics");
 const composition=homeComposition(all.map(toSummary),TOPICS,slots);
 const feed:HomeFeed={
  ...composition,reportCategories:taxonomy.publicData().reportCategories,
  researchStats:await publicResearchStats(all.filter(a=>a.publicationKind==='research').length),
  mostRead:await mostRead(),
  generatedAt:featured.generatedAt,edition:{kind:"live",note:"Reporting and analysis from Pakistan Strategic Forum."},
  lead:slots.home_hero_lead[0]||null,secondary:slots.home_top_stories,latest:slots.home_latest_featured,featured:slots,
  defence:{topic:defence,domains:(defence?.subtopics||[]).map((sub:Subtopic)=>{const items=all.filter(a=>a.topic.slug==="defence"&&a.topic.subtopic?.slug===sub.slug);return {subtopic:sub,articleCount:items.length,start:items[0]?toSummary(items[0]):null,more:items.slice(1,3).map(toSummary)};})},
  geopolitics:{topic:getTopic("geopolitics")!,feature:slots["topic_home_featured:geopolitics"]?.[0]||null,stories:geopolitics.slice(1,4)},
  nationalAffairs:{topic:getTopic("national-affairs")!,stories:topicItems("national-affairs").slice(0,4)},
  inDepth:all.find(a=>a.format==="Report"||a.format==="Analysis")?toSummary(all.find(a=>a.format==="Report"||a.format==="Analysis")!):null,
  history:{topic:getTopic("history")!,stories:topicItems("history").slice(0,4)},
  stats:{articles:all.length,topics:TOPICS.length,earliest:dates[0]||"",latest:dates.at(-1)||""},
 };
 return json(req,feed,{maxAge:0});
}
