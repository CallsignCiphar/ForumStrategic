import {labelKey} from '../../../shared/editorial-labels';
import { asc, inArray, sql, type SQLWrapper } from "drizzle-orm";
import type { TaxonomyCategory, TaxonomyKind, TaxonomyPublic, Topic, TopicRef } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { toImage } from "./media";
import { galleryControlProjection, joinGalleryControls } from './gallery-category-controls';

type Row = typeof schema.taxonomyCategories.$inferSelect;
export type TaxonomyReader = Pick<typeof db, "select">;
export const categoryPath = (row: Pick<Row,"kind"|"slug"|"parentId">, rows: Row[]): string => {
  const parent = row.parentId ? rows.find(r => r.id === row.parentId) : undefined;
  if (row.kind === "content_label") return "/content-labels/" + row.slug;
  if (row.kind === "gallery_category") return "/gallery/category/" + row.slug;
  if (row.kind === "topic") return "/topics/" + row.slug;
  if (row.kind === "subtopic") return "/topics/" + (parent?.slug || "") + "/" + row.slug;
  return (row.kind === "report_category" ? "/reports/category/" : "/research/category/") + (parent ? parent.slug + "/" : "") + row.slug;
};

/** Identity/aliases are independent of frozen manuscripts and archive files. */
export async function taxonomySnapshot(executor: TaxonomyReader = db) {
  const [categoryRows, aliases] = await Promise.all([
    executor.select({ category: schema.taxonomyCategories, ...galleryControlProjection }).from(schema.taxonomyCategories)
      .leftJoin(schema.platformSettings, joinGalleryControls).orderBy(asc(schema.taxonomyCategories.sortOrder), asc(schema.taxonomyCategories.name)),
    executor.select().from(schema.taxonomyAliases),
  ]);
  const rows = categoryRows.map(row => row.category);
  const galleryControls = new Map(categoryRows.filter(row => row.category.kind === 'gallery_category')
    .map(({ category, ...controls }) => [category.id, controls]));
  const mediaIds=[...new Set(rows.flatMap(r=>[r.heroMediaId,r.iconMediaId].filter((id):id is string=>!!id)))];
  const media=mediaIds.length?await executor.select().from(schema.media).where(inArray(schema.media.id,mediaIds)):[];
  const byId = new Map(rows.map(r => [r.id, r]));
  const byPath = new Map(aliases.map(a => [a.path, a.categoryId]));
  const images = new Map(media.filter(m => m.isPublic).map(m => [m.id, toImage(m)]));
  function canonical(id: string | null | undefined): Row | undefined {
    const visited = new Set<string>();
    while (id && !visited.has(id)) {
      visited.add(id); const row = byId.get(id);
      if (!row || row.deletedAt) return undefined;
      if (!row.mergedIntoId) return row;
      id = row.mergedIntoId;
    }
    return undefined;
  }
  const resolve = (path: string) => canonical(byPath.get(path));
  const enabled = (r: Row) => !!r.active && !r.deletedAt && !r.mergedIntoId && (!r.parentId || !!canonical(r.parentId)?.active);
  const present = (r: Row): TaxonomyCategory => ({
    id:r.id,kind:r.kind as TaxonomyKind,parentId:r.parentId,name:r.name,slug:r.slug,path:categoryPath(r,rows),description:r.description,
    heroMediaId:r.heroMediaId,iconMediaId:r.iconMediaId,hero:r.heroMediaId?images.get(r.heroMediaId)||null:null,icon:r.iconMediaId?images.get(r.iconMediaId)||null:null,
    seoTitle:r.seoTitle,seoDescription:r.seoDescription,active:enabled(r),showInNav:r.showInNav,showQuickAccess:r.showQuickAccess,showHomeDesk:r.showHomeDesk,
    sortOrder:r.sortOrder,version:r.version,legacy:r.legacy,mergedIntoId:r.mergedIntoId,deletedAt:r.deletedAt?.toISOString()||null,
    ...galleryControls.get(r.id),
  });
  function topicItem(r: Row, includeInactive=false): Topic {
    return {...present(r),subtopics:rows.filter(s=>s.kind==="subtopic"&&s.parentId===r.id&&!s.deletedAt&&!s.mergedIntoId&&(includeInactive||enabled(s))).map(s=>present(s))};
  }
  const topics = (includeInactive=false) => rows.filter(r=>r.kind==="topic"&&!r.deletedAt&&!r.mergedIntoId&&(includeInactive||enabled(r))).map(r=>topicItem(r,includeInactive));
  function classification(topic: string, sub?: string | null): TopicRef {
    const child=sub?resolve("/topics/"+topic+"/"+sub):undefined;
    const parent=child?.kind==="subtopic"?canonical(child.parentId):resolve("/topics/"+topic);
    return {slug:parent?.slug||topic,name:parent?.name||topic,...(child?.kind==="subtopic"?{subtopic:{slug:child.slug,name:child.name}}:{})};
  }
  function section(kind: "report"|"research", value?: string | null) {
    return value ? resolve("/"+(kind==="report"?"reports":"research")+"/category/"+value) : undefined;
  }
  const label=(value:string)=>{const row=resolve("/content-labels/"+labelKey(value));return row?.kind==="content_label"?row:undefined;};
  const labelName=(value:string)=>label(value)?.name||value;
  const publicData = (): TaxonomyPublic => ({contentLabels:rows.filter(r=>r.kind==="content_label"&&enabled(r)).map(present),topics:topics(),reportCategories:rows.filter(r=>r.kind==="report_category"&&enabled(r)).map(present),researchCategories:rows.filter(r=>r.kind==="research_category"&&enabled(r)).map(present),galleryCategories:rows.filter(r=>r.kind==="gallery_category"&&enabled(r)&&galleryControls.get(r.id)?.showGalleryFilter).map(present)});
  return {rows,aliases,byId,byPath,canonical,resolve,enabled,present,topicItem,topics,classification,section,label,labelName,publicData};
}
export type TaxonomySnapshot = Awaited<ReturnType<typeof taxonomySnapshot>>;
export const activeTopics = async (executor:TaxonomyReader=db) => (await taxonomySnapshot(executor)).topics();

/** Counts include private references without returning their titles or authors. */
export async function taxonomyUsage(t:TaxonomySnapshot, executor:TaxonomyReader=db) {
  const [posts,subs,versions,news,revisions,photos] = await Promise.all([
    executor.select({id:schema.posts.id,status:schema.posts.status,active:schema.posts.active,publishedAt:schema.posts.publishedAt,deletedAt:schema.posts.deletedAt,purgedAt:schema.posts.purgedAt,topic:schema.posts.topic,subtopic:schema.posts.subtopic,format:schema.posts.format,publication:schema.posts.publication,live:schema.posts.live}).from(schema.posts),
    executor.select({id:schema.submissions.id,postId:schema.submissions.publishedPostId,topic:schema.submissions.areaTopic,subtopic:schema.submissions.areaSub,type:schema.submissions.type,details:schema.submissions.details}).from(schema.submissions),
    executor.select({id:schema.submissionVersions.submissionId,metadata:schema.submissionVersions.metadata}).from(schema.submissionVersions),
    executor.select({id:schema.newsroomPosts.id,status:schema.newsroomPosts.status,active:schema.newsroomPosts.active,purgedAt:schema.newsroomPosts.purgedAt,deletedAt:schema.newsroomPosts.deletedAt,publishedAt:schema.newsroomPosts.publishedAt,topic:schema.newsroomPosts.topicSlug,authorAvailable:sql<boolean>`not exists (select 1 from ${schema.users} where ${schema.users.id}=${schema.newsroomPosts.createdBy} and ${schema.users.status}='banned')`}).from(schema.newsroomPosts),
    executor.select({id:schema.postRevisions.postId,snapshot:schema.postRevisions.fullSnapshot,publication:schema.postRevisions.publication}).from(schema.postRevisions),
    executor.select({id:schema.galleryPhotos.id,categoryId:schema.galleryPhotos.categoryId,published:sql<boolean>`${schema.galleryPhotos.status}='published' and ${schema.galleryPhotos.active} and ${schema.galleryPhotos.deletedAt} is null and ${schema.galleryPhotos.publishedAt}<=now()`}).from(schema.galleryPhotos),
  ]);
  const refs=new Map<string,Set<string>>(),pub=new Map<string,Set<string>>();
  function add(id:string|undefined,key:string,published=false) {
    if(!id)return; const set=refs.get(id)||new Set();set.add(key);refs.set(id,set);
    if(published){const live=pub.get(id)||new Set();live.add(key);pub.set(id,live);}
  }
  function record(key:string,topic:unknown,sub:unknown,section:unknown,published=false) {
    if(typeof topic==='string'){
      const c=typeof sub==='string'?t.resolve('/topics/'+topic+'/'+sub):undefined;
      const parent=c?.kind==='subtopic'?t.canonical(c.parentId):t.resolve('/topics/'+topic);
      add(parent?.id,key,published);add(c?.id,key,published);
    }
    if(section&&typeof section==='object') {
      const s=section as {kind?:string;slug?:string;id?:string};
      const r=s.id?t.canonical(s.id):s.kind==='report'||s.kind==='research'?t.section(s.kind,s.slug):undefined;
      add(r?.id,key,published);if(r?.parentId)add(t.canonical(r.parentId)?.id,key,published);
    }
  }
  for(const p of posts){const live=p.live||p;record('post:'+p.id,live.topic,live.subtopic,live.publication?.category,p.status==='published'&&p.active&&!p.deletedAt&&!p.purgedAt&&!!p.publishedAt&&p.publishedAt<=new Date());record('post:'+p.id,p.topic,p.subtopic,p.publication?.category);add(t.label(live.format)?.id,'post:'+p.id,p.status==='published'&&p.active&&!p.deletedAt&&!p.purgedAt&&!!p.publishedAt&&p.publishedAt<=new Date());add(t.label(p.format)?.id,'post:'+p.id);}
  for(const r of revisions){record('post:'+r.id,r.snapshot?.topic,r.snapshot?.subtopic,r.snapshot?.publication?.category||r.publication?.category);const label=r.snapshot?.format||r.publication?.type;if(label)add(t.label(label)?.id,'post:'+r.id);}
  const subKeys=new Map(subs.map(s=>[s.id,s.postId?'post:'+s.postId:'submission:'+s.id]));
  for(const s of subs){add(t.label(s.type)?.id,subKeys.get(s.id)!);record(subKeys.get(s.id)!,s.topic,s.subtopic,null);for(const kind of ['report','research'] as const){const slug=s.details[kind+'Category'];if(typeof slug==='string')record(subKeys.get(s.id)!,null,null,{kind,slug});}}
  for(const v of versions){const m=v.metadata;if(!m)continue;if(typeof m.type==='string')add(t.label(m.type)?.id,subKeys.get(v.id)||'submission:'+v.id);record(subKeys.get(v.id)||'submission:'+v.id,m.areaTopic,m.areaSub,null);const d=m.details as Record<string,unknown>|undefined;for(const kind of ['report','research'] as const){const slug=d?.[kind+'Category'];if(typeof slug==='string')record(subKeys.get(v.id)||'submission:'+v.id,null,null,{kind,slug});}}
  for(const n of news)record('newsroom:'+n.id,n.topic,null,null,n.status==='published'&&n.active&&!n.purgedAt&&n.authorAvailable&&!n.deletedAt&&!!n.publishedAt&&n.publishedAt<=new Date());
  for(const photo of photos)add(photo.categoryId,'gallery:'+photo.id,photo.published);
  return new Map(t.rows.map(r=>[r.id,{contentCount:refs.get(r.id)?.size||0,publishedCount:pub.get(r.id)?.size||0}]));
}

/** Read-time projection keeps historical rows intact while database filters follow renames/merges. */
export function classificationSql(t:TaxonomySnapshot,topic:SQLWrapper,subtopic?:SQLWrapper) {
 const parents=t.aliases.flatMap(a=>{const row=t.canonical(a.categoryId);return /^\/topics\/[^/]+$/.test(a.path)&&row?.kind==='topic'?[{path:a.path,slug:row.slug}]:[];});
 const children=t.aliases.flatMap(a=>{const row=t.canonical(a.categoryId),parent=row?.parentId?t.canonical(row.parentId):undefined;return /^\/topics\/[^/]+\/[^/]+$/.test(a.path)&&row?.kind==='subtopic'&&parent?[{path:a.path,slug:row.slug,parent:parent.slug}]:[];});
 const parent=parents.length?sql`case concat('/topics/',${topic}) ${sql.join(parents.map(p=>sql`when ${p.path} then ${p.slug}`),sql` `)} end`:sql`null`;
 const childTopic=subtopic&&children.length?sql`case concat('/topics/',${topic},'/',${subtopic}) ${sql.join(children.map(c=>sql`when ${c.path} then ${c.parent}`),sql` `)} end`:sql`null`;
 const child=subtopic&&children.length?sql`case concat('/topics/',${topic},'/',${subtopic}) ${sql.join(children.map(c=>sql`when ${c.path} then ${c.slug}`),sql` `)} end`:sql`null`;
 return {topic:sql`coalesce(${childTopic},${parent},${topic})`,subtopic:child};
}

/** Label aliases project names without changing retained editions or permission families. */
export function contentLabelSql(t:TaxonomySnapshot,value:SQLWrapper){
 const aliases=t.aliases.flatMap(a=>{const row=t.canonical(a.categoryId);return a.path.startsWith('/content-labels/')&&row?.kind==='content_label'?[{key:a.path.slice('/content-labels/'.length),name:row.name}]:[];});
 if(!aliases.length)return sql`${value}`;
 const normalized=sql`lower(trim(both '-' from regexp_replace(regexp_replace(normalize(${value},NFKD),'[̀-ͯ]','','g'),'[^a-zA-Z0-9]+','-','g')))`;
 return sql`case ${normalized} ${sql.join(aliases.map(a=>sql`when ${a.key} then ${a.name}`),sql` `)} else ${value} end`;
}
