import {researchEnabled} from './research-module';
import {and,eq,lte,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {slugify} from '@/lib/content';
import {currentPublicArticles} from './public-visibility';
import {newsroomPublic,newsroomVisible} from './newsroom';
import {plainSummary} from './public-browse';
import {taxonomySnapshot} from './taxonomy';
import {publicAuthor} from './public-profiles';
import {readConfig} from './platform-config';
import {HttpError} from './http';
import {PUBLIC_PAGE_PATHS} from '../../../shared/public-paths';
import {pageTemplate} from '@psf/site-content';
/** Fresh approved projections only. Private metadata and historical draft text never reach exports. */
export async function publicDiscovery(){
 const researchOn=await researchEnabled();
 const [articles,news,taxonomy,people,pages,general]=await Promise.all([currentPublicArticles(),db.select().from(schema.newsroomPosts).where(newsroomVisible(new Date())),taxonomySnapshot(),db.select({slug:schema.profiles.slug}).from(schema.profiles).innerJoin(schema.users,eq(schema.users.id,schema.profiles.userId)).where(and(eq(schema.users.status,'active'),eq(schema.profiles.isPublic,true),eq(schema.profiles.publicListingApproved,true))),db.select({key:schema.sitePages.key,publishedAt:schema.sitePages.publishedAt,published:schema.sitePages.published}).from(schema.sitePages).where(and(eq(schema.sitePages.isActive,true),sql`${schema.sitePages.deletedAt} is null and ${schema.sitePages.purgedAt} is null`)),readConfig('general')]);
 const items:import('@psf/contracts').DiscoveryItem[]=articles.filter(a=>a.status==='full').map(a=>({kind:a.publicationKind||'article',path:'/'+(a.publicationKind==='research'?'research':a.publicationKind==='report'?'reports':'articles')+'/'+a.slug,title:a.title,summary:a.summary,author:a.publication?.authors.length?a.publication.authors.map(p=>p.name).join(', '):a.author.name,topic:a.topic.slug,topicName:a.topic.name,publishedAt:a.publishedAt,modifiedAt:a.modifiedAt,image:a.image?.url||null,retracted:!!a.retraction}));
 for(const n of await newsroomPublic(news,new Date()))items.push({kind:'newsroom',path:'/newsroom/'+n.slug,title:n.headline,summary:plainSummary(n.summary),author:'PSF Newsroom',topic:n.topic?.slug||'',topicName:n.topic?.name||'',publishedAt:n.publishedAt,modifiedAt:n.publishedAt,image:n.image?.url||null,retracted:false});
 const slugs=new Set([...people.map(p=>p.slug),...articles.flatMap(a=>a.publication?.authors.length?a.publication.authors.map(p=>p.profileSlug||slugify(p.name)):[a.author.slug])]),authors=new Set<string>();
 for(const slug of slugs){try{const profile=await publicAuthor(slug,new URLSearchParams());authors.add('/authors/'+profile.slug);}catch(e){if(!(e instanceof HttpError&&[404,410].includes(e.status)))throw e;}}
 const topicPaths=new Set<string>();
 for(const t of taxonomy.publicData().topics){topicPaths.add('/topics/'+t.slug);for(const s of t.subtopics)topicPaths.add('/topics/'+t.slug+'/'+s.slug);}
 for(const c of [...taxonomy.publicData().reportCategories,...(researchOn?taxonomy.publicData().researchCategories:[])])topicPaths.add(c.path);
 // Retained inactive collections remain discoverable when they still have published work.
 for(const a of articles){const paths=['/topics/'+a.topic.slug,...a.topic.subtopic?['/topics/'+a.topic.slug+'/'+a.topic.subtopic.slug]:[]];for(const path of paths){const t=taxonomy.resolve(path);if(t)topicPaths.add(taxonomy.present(t).path);}if(a.publication?.category){const c=taxonomy.canonical(a.publication.category.id);if(c)topicPaths.add(taxonomy.present(c).path);}}
 const modified=new Map(pages.map(p=>[pageTemplate(p.key)?.path,p.publishedAt?.toISOString()||null]));
 // Published fact checks are public documents of their own; drafts, scheduled and unpublished ones never leave the database.
 const factChecks=await db.select({slug:schema.factChecks.slug,updatedAt:schema.factChecks.updatedAt}).from(schema.factChecks).where(and(eq(schema.factChecks.status,'published'),lte(schema.factChecks.publishedAt,new Date()))).orderBy(schema.factChecks.slug);
 return {name:general.value.siteName,description:general.value.tagline,items:items.sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.path.localeCompare(b.path)),authors:[...authors].sort(),topics:[...topicPaths].sort(),pages:[...new Set([...PUBLIC_PAGE_PATHS,...pages.filter(page=>page.published&&pageTemplate(page.key)?.custom).map(page=>pageTemplate(page.key)!.path)])].filter(path=>researchOn||!/^\/research(?:\/|$)/.test(path)).map(path=>({path,modifiedAt:modified.get(path)||null})).concat(factChecks.map(f=>({path:'/fact-check/'+f.slug,modifiedAt:f.updatedAt.toISOString()}))),topicFeeds:taxonomy.topics().map(t=>({slug:t.slug,name:t.name,description:t.description}))};
}
