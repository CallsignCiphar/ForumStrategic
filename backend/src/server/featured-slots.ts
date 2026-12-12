import type { Topic, TaxonomyCategory } from "@psf/contracts";
export type FeaturedSlot={key:string;name:string;page:string;positions:number;kinds:("article"|"report"|"research"|"gallery"|"fact_check")[];topic?:string;subtopic?:string;category?:string;fallback:string};
const allKinds:FeaturedSlot["kinds"]=["article","report","research"];
/** Top stories may also show a photograph or a fact check. */
const topStoryKinds:FeaturedSlot["kinds"]=[...allKinds,"gallery","fact_check"];
/** Derived from the current taxonomy so every topic and subtopic has a slot. */
export function featuredSlots(topics:Topic[],categories:TaxonomyCategory[]=[]):FeaturedSlot[]{return [
 {key:"home_hero_lead",name:"Hero lead",page:"Home",positions:1,kinds:allKinds,fallback:"Latest article"},
 {key:"home_top_stories",name:"Top stories",page:"Home",positions:4,kinds:topStoryKinds,fallback:"Latest articles until readership data is available"},
 {key:"home_latest_featured",name:"Latest coverage",page:"Home",positions:4,kinds:allKinds,fallback:"Latest published items"},
 ...topics.map(t=>({key:"topic_home_featured:"+t.slug,name:t.name+" desk",page:"Home",positions:1,kinds:allKinds,topic:t.slug,fallback:"Latest in "+t.name})),
 {key:"home_reports_featured",name:"Reports",page:"Home",positions:1,kinds:["report"],fallback:"Latest report"},
 {key:"home_research_featured",name:"Research",page:"Home",positions:3,kinds:["research"],fallback:"Latest research"},
 ...topics.map(t=>({key:"topic_featured:"+t.slug,name:t.name,page:"Topics and menu",positions:1,kinds:allKinds,topic:t.slug,fallback:"Latest in "+t.name})),
 ...topics.flatMap(t=>t.subtopics.map(sub=>({key:"subtopic_featured:"+t.slug+"/"+sub.slug,name:t.name+" / "+sub.name,page:"Subtopics",positions:1,kinds:allKinds,topic:t.slug,subtopic:sub.slug,fallback:"Latest in "+sub.name}))),
 {key:"reports_hub_featured",name:"Reports hub",page:"Reports",positions:1,kinds:["report"],fallback:"Latest report"},
 ...categories.map(c=>({key:"report_category_featured:"+c.path.split("/category/")[1],name:c.name,page:"Report categories",positions:1,kinds:["report"] as FeaturedSlot["kinds"],category:c.id,fallback:"Latest in "+c.name})),
 {key:"research_hub_featured",name:"Research hub",page:"Research",positions:1,kinds:["research"],fallback:"Latest research"},
];}
