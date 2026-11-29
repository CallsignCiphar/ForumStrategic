import {and,eq,inArray,sql} from 'drizzle-orm';
import {archiveLookupSlugs} from '../../../shared/archive-permalinks';
import {db,schema} from '@/db/client';
import {currentPublicArticles} from './public-visibility';
import {newsroomVisible} from './newsroom';
import {taxonomySnapshot} from './taxonomy';
import type {AuthUser} from './session';

type ReaderDb=Pick<typeof db,'select'>;
export type AnalyticsContent={path:string;itemId:string|null;itemKind:string|null;topic:string|null;subtopic:string|null;contentLabel:string|null};
const staticPages=new Set(['/videos','/where-we-are','/', '/latest','/topics','/reports','/research','/research/papers','/research/submit','/research/peer-review','/newsroom','/global-watch','/search','/about','/contact','/corrections','/advertise','/copyright','/cookies','/privacy','/terms','/disclaimer','/editorial-policy','/contributor-agreement','/publish-with-us','/collaborations']);
/** The server resolves public identity and frozen classification; never trust client-supplied IDs. */
export async function analyticsContent(path:string,actor:AuthUser|null=null,tx:ReaderDb=db):Promise<AnalyticsContent|null>{
 if(!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(path)||path.length>300)return null;
 const base:AnalyticsContent={path,itemId:null,itemKind:null,topic:null,subtopic:null,contentLabel:null};
 if(staticPages.has(path))return base;
 const publication=path.match(/^\/(articles|reports|research|newsroom)\/([a-z0-9-]+)$/);
 if(publication){
  const family=publication[1],slug=publication[2];
  if(family==='newsroom'){
   const n=schema.newsroomPosts,[row]=await tx.select({id:n.id,topic:n.topicSlug,author:n.createdBy}).from(n).where(and(eq(n.slug,slug),newsroomVisible(new Date()))).limit(1);
   return row&&actor?.id!==row.author?{...base,itemId:row.id,itemKind:'newsroom',topic:row.topic,contentLabel:'News'}:null;
  }
  const p=schema.posts,keys=family==='articles'?archiveLookupSlugs(slug):[slug];
  const [post]=await tx.select().from(p).where(inArray(p.slug,keys)).orderBy(sql`case when ${p.slug}=${keys[0]} then 0 else 1 end`).limit(1);
  if(!post||post.status!=='published'||!post.active||post.deletedAt||post.purgedAt||!post.publishedAt||post.publishedAt>new Date())return null;
  const authors=await tx.select({userId:schema.postAuthors.userId,removed:schema.postAuthors.removedAt}).from(schema.postAuthors).where(eq(schema.postAuthors.postId,post.id));
  if(authors.length&&authors.every(a=>a.removed)||actor&&(post.authorId===actor.id||authors.some(a=>a.userId===actor.id)))return null;
  const view=post.live||post,kind=view.publication?.kind||(post.source!=='archive'&&view.format==='Report'?'report':'article');
  if(family!==(kind==='article'?'articles':kind==='report'?'reports':'research'))return null;
  return {...base,itemId:post.id,itemKind:kind,topic:view.topic,subtopic:view.subtopic,contentLabel:view.publication?.type||view.format};
 }
 if(/^\/(?:topics|reports\/category|research\/category)\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(path)){
  const taxonomy=await taxonomySnapshot(tx),row=taxonomy.resolve(path);if(!row||!taxonomy.enabled(row))return null;
  const segments=path.split('/');return {...base,topic:segments[1]==='topics'?segments[2]:null,subtopic:segments[1]==='topics'?segments[3]||null:null};
 }
 if(path.startsWith('/authors/')){const slug=path.slice(9),articles=await currentPublicArticles();if(articles.some(a=>a.author.slug===slug||a.publication?.authors.some(author=>author.profileSlug===slug)))return base;}
 return null;
}
