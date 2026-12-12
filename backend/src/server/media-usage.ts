import {postFamily} from './publication-family';
import {and,eq,sql,type SQL} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import {contentFamily,canReadAll} from './submission-access';
import {isSuperAdmin} from './publication-authors';
import {pageTemplate} from '@psf/site-content';
type Reader=Pick<typeof db,'select'|'execute'>;
export type MediaUse={kind:string;id:string;title:string;state:string;href:string|null;retained:boolean;restricted:boolean};
/** All references, including JSON metadata outside the document body, block deletion. */
export function mediaUsed(id:SQL):SQL{return sql`(
 exists(select 1 from publication_share_images si where si.media_id=${id}) or
 exists(select 1 from site_page_media pm where pm.media_id=${id}) or
 exists(select 1 from taxonomy_categories tc where tc.hero_media_id=${id} or tc.icon_media_id=${id}) or
 exists(select 1 from submissions s where s.details::text like '%'||${id}::text||'%') or
 exists(select 1 from submission_versions sv where sv.doc::text like '%'||${id}::text||'%' or sv.metadata::text like '%'||${id}::text||'%') or
 exists(select 1 from posts p where p.featured_media_id=${id} or p.doc::text like '%'||${id}::text||'%' or p.live::text like '%'||${id}::text||'%' or p.publication::text like '%'||${id}::text||'%') or
 exists(select 1 from post_revisions pr where pr.full_snapshot::text like '%'||${id}::text||'%' or pr.doc::text like '%'||${id}::text||'%' or pr.publication::text like '%'||${id}::text||'%') or
 exists(select 1 from newsroom_posts np where np.image_id=${id} or np.body_doc::text like '%'||${id}::text||'%') or
 exists(select 1 from fact_checks fc where fc.myth_image_id=${id} or fc.truth_image_id=${id})
)`;}
export async function mediaUsage(id:string,actor:AuthUser,reader:Reader=db):Promise<MediaUse[]>{
 const result:MediaUse[]=[],like='%'+id+'%',add=(kind:string,id:string,title:string,state:string,href:string,allowed:boolean,retained=false)=>result.push({kind:allowed?kind:'restricted',id:allowed?id:'restricted-'+result.length,title:allowed?title:'Restricted editorial record',state:allowed?state:'In use',href:allowed?href:null,retained,restricted:!allowed});
 const pages=await reader.select({pageKey:schema.sitePageMedia.pageKey,stage:schema.sitePageMedia.stage,active:schema.sitePages.isActive,deletedAt:schema.sitePages.deletedAt,title:sql<string|null>`case when ${schema.sitePageMedia.stage} like 'revision:%' then ${schema.sitePageRevisions.content}->'fields'->>'title' when ${schema.sitePageMedia.stage}='draft' then ${schema.sitePages.draft}->'fields'->>'title' else ${schema.sitePages.published}->'fields'->>'title' end`}).from(schema.sitePageMedia).leftJoin(schema.sitePages,eq(schema.sitePages.key,schema.sitePageMedia.pageKey)).leftJoin(schema.sitePageRevisions,and(eq(schema.sitePageRevisions.pageKey,schema.sitePageMedia.pageKey),sql`${schema.sitePageMedia.stage}='revision:' || ${schema.sitePageRevisions.id}::text`)).where(eq(schema.sitePageMedia.mediaId,id));
 for(const p of pages){const template=pageTemplate(p.pageKey),retained=p.stage.startsWith('revision:'),state=retained?'Published revision':p.stage==='published'?'Published copy':p.stage==='draft'?'Draft':p.stage;add('page',p.pageKey,template?.custom&&p.title?p.title:template?.name||'Site page',state+(p.deletedAt?' · Deleted':p.active===false?' · Inactive':''),'/admin/cms/pages/'+p.pageKey,actor.permissions.has(['navigation','footer'].includes(p.pageKey)?'navigation.manage':'cms.edit'),retained);}
 const categories=await reader.select().from(schema.taxonomyCategories).where(sql`${schema.taxonomyCategories.heroMediaId}=${id} or ${schema.taxonomyCategories.iconMediaId}=${id}`);for(const c of categories)add('category',c.id,c.name,c.heroMediaId===id?'Hero':'Icon','/admin/taxonomy/'+(['topic','subtopic'].includes(c.kind)?'topics':c.kind==='report_category'?'report-categories':c.kind==='gallery_category'?'gallery-categories':'research-categories'),actor.permissions.has('taxonomy.manage'));
 const subs=await reader.select().from(schema.submissions).where(sql`${schema.submissions.details}::text like ${like}`);for(const s of subs)add('submission',s.id,s.title,s.status,'/admin/'+contentFamily(s.type)+'/'+s.id,canReadAll(actor,s.type)&&(s.status!=='removed_ban'||isSuperAdmin(actor)));
 const versions=await reader.select({v:schema.submissionVersions,s:schema.submissions}).from(schema.submissionVersions).innerJoin(schema.submissions,eq(schema.submissions.id,schema.submissionVersions.submissionId)).where(sql`${schema.submissionVersions.doc}::text like ${like} or ${schema.submissionVersions.metadata}::text like ${like}`);for(const {v,s} of versions)add('submission',s.id,s.title,'Version '+v.version,'/admin/'+contentFamily(s.type)+'/'+s.id,canReadAll(actor,s.type)&&(s.status!=='removed_ban'||isSuperAdmin(actor)),!!v.frozenAt||v.version!==s.currentVersion);
 const posts=await reader.select().from(schema.posts).where(sql`${schema.posts.featuredMediaId}=${id} or ${schema.posts.doc}::text like ${like} or ${schema.posts.live}::text like ${like} or ${schema.posts.publication}::text like ${like}`);for(const p of posts)add('publication',p.id,p.title,p.status,'/admin/'+postFamily(p)+'/published/'+p.id,!actor.permissions.has('research.review')&&actor.permissions.has((postFamily(p)+'.view_all') as never)&&(postFamily(p)!=='research'||actor.permissions.has('research.see_identities'))&&(p.status!=='removed_ban'||isSuperAdmin(actor)));
 const revisions=await reader.select({r:schema.postRevisions,p:schema.posts}).from(schema.postRevisions).innerJoin(schema.posts,eq(schema.posts.id,schema.postRevisions.postId)).where(sql`${schema.postRevisions.fullSnapshot}::text like ${like} or ${schema.postRevisions.doc}::text like ${like} or ${schema.postRevisions.publication}::text like ${like}`);for(const {r,p} of revisions)add('publication',p.id,p.title,'Saved revision '+r.version,'/admin/'+postFamily(p)+'/published/'+p.id,!actor.permissions.has('research.review')&&actor.permissions.has((postFamily(p)+'.view_all') as never)&&(postFamily(p)!=='research'||actor.permissions.has('research.see_identities'))&&(p.status!=='removed_ban'||isSuperAdmin(actor)),true);
 const news=await reader.select().from(schema.newsroomPosts).where(sql`${schema.newsroomPosts.imageId}=${id} or ${schema.newsroomPosts.bodyDoc}::text like ${like}`);for(const n of news)add('newsroom',n.id,n.headline,n.status,'/admin/newsroom/'+n.id,actor.permissions.has('newsroom.manage'));
 const facts=await reader.select().from(schema.factChecks).where(sql`${schema.factChecks.mythImageId}=${id} or ${schema.factChecks.truthImageId}=${id}`);for(const f of facts)add('fact-check',f.id,f.title,f.status,'/admin/fact-checks/'+f.id,actor.permissions.has('factchecks.manage'));
 const share=await reader.select().from(schema.publicationShareImages).where(eq(schema.publicationShareImages.mediaId,id));
 for(const s of share){
  if(s.postId){const [p]=await reader.select().from(schema.posts).where(eq(schema.posts.id,s.postId));if(p){const family=postFamily(p);add('share image',p.id,p.title,'Approved share image','/admin/'+family+'/published/'+p.id,!actor.permissions.has('research.review')&&actor.permissions.has((family+'.view_all') as never)&&(family!=='research'||actor.permissions.has('research.see_identities')));}}
  else if(s.newsroomId){const [n]=await reader.select().from(schema.newsroomPosts).where(eq(schema.newsroomPosts.id,s.newsroomId));if(n)add('share image',n.id,n.headline,'Approved share image','/admin/newsroom/'+n.id,actor.permissions.has('newsroom.manage'));}
 }
 return result;
}
