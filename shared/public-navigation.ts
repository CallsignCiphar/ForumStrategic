import type {ArticleSummary,PublicNavigationSummary} from '../backend/contracts/src/index';

/** Count current publications once, returning only the single menu feature for each topic. */
export function navigationSummary(articles:ArticleSummary[],featured:Record<string,ArticleSummary[]>={},includeRecent=false):PublicNavigationSummary{
 const groups=new Map<string,ArticleSummary[]>();
 for(const article of articles){const group=groups.get(article.topic.slug)||[];group.push(article);groups.set(article.topic.slug,group);}
 return {total:articles.length,topics:Object.fromEntries([...groups].map(([slug,items])=>{
  const subtopics=new Map<string,number>();
  for(const item of items)if(item.topic.subtopic){const key=item.topic.subtopic.slug;subtopics.set(key,(subtopics.get(key)||0)+1);}
  const newest=[...items].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.slug.localeCompare(b.slug));
  return [slug,{count:items.length,subtopics:Object.fromEntries(subtopics),featured:featured['topic_featured:'+slug]?.[0]||newest[0]||null,...(includeRecent?{recent:newest.slice(0,3)}:{})}];
 }))};
}
