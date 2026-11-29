import type {ArticleSummary,Topic} from '@psf/contracts';
import {homeStoryKey} from '../../../shared/home-story';
/** Section-local de-duplication preserves chronology and does not starve smaller topic desks. */
export function homeComposition(items:ArticleSummary[],topics:Topic[],slots:Record<string,ArticleSummary[]>){
 const all=[...items].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.slug.localeCompare(b.slug));
 const unique=(rows:ArticleSummary[])=>{const seen=new Set<string>();return rows.filter(item=>{const key=homeStoryKey(item);if(seen.has(key))return false;seen.add(key);return true;});};
 const topicCounts=Object.fromEntries(topics.map(topic=>[topic.slug,all.filter(a=>a.topic.slug===topic.slug).length]));
 const desks=topics.filter(t=>t.showHomeDesk!==false&&topicCounts[t.slug]>=3).map(topic=>{const own=all.filter(a=>a.topic.slug===topic.slug),featured=slots['topic_home_featured:'+topic.slug]||[];return{topic,total:own.length,stories:unique([...featured.filter(f=>own.some(a=>a.slug===f.slug)),...own]).slice(0,8)};});
 const reports=all.filter(a=>a.publicationKind==='report'||!a.publicationKind&&a.format==='Report');
 const featured=new Set([...(slots.home_hero_lead||[]),...(slots.home_top_stories||[]),...(slots.home_latest_featured||[])].map(homeStoryKey));
 return{topics,topicCounts,justPublished:unique(all.filter(item=>!featured.has(homeStoryKey(item)))).slice(0,8),desks,reports:unique([...(slots.home_reports_featured||[]).filter(f=>reports.some(a=>a.slug===f.slug)),...reports]).slice(0,3)};
}
