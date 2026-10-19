import {and,asc,eq,ilike,ne,or,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {currentPublicArticles} from './public-visibility';
import {taxonomySnapshot} from './taxonomy';
import {newsroomVisible} from './newsroom';
import {publicAuthor} from './public-profiles';
import {requireSettingsUser,lockedSettingsUser} from './platform-settings';
import type {AuthUser} from './session';
import {audit} from './audit';
import {limit} from './rate-limit';
import {bad,conflict,HttpError} from './http';
import {PUBLIC_PAGE_PATHS,PRIVATE_ROUTE,LEGACY_PATHS,redirectPath} from '../../../shared/public-paths';
export {redirectPath};
export const RedirectChange=z.object({id:z.uuid(),version:z.number().int().nonnegative(),fromPath:z.string().max(512),toPath:z.string().max(512),enabled:z.boolean(),reason:z.string().trim().min(20).max(1000)}).strict();
type Reader=Pick<typeof db,'select'>;
export async function reservedSource(path:string,reader:Reader){
 if(PUBLIC_PAGE_PATHS.includes(path)||legacyTarget(path))return true;
 const article=path.match(/^\/(articles|reports|research)\/([a-z0-9-]+)$/);
 if(article&&(await reader.select({id:schema.posts.id}).from(schema.posts).where(eq(schema.posts.slug,article[2])).limit(1))[0])return true;
 const news=path.match(/^\/newsroom\/([a-z0-9-]+)$/);
 if(news&&(await reader.select({id:schema.newsroomPosts.id}).from(schema.newsroomPosts).where(eq(schema.newsroomPosts.slug,news[1])).limit(1))[0])return true;
 const author=path.match(/^\/authors\/([a-z0-9-]+)$/);
 if(author){if((await reader.select({id:schema.profiles.userId}).from(schema.profiles).where(eq(schema.profiles.slug,author[1])).limit(1))[0]||(await reader.select({id:schema.profileAliases.userId}).from(schema.profileAliases).where(eq(schema.profileAliases.slug,author[1])).limit(1))[0])return true;}
 if(/^\/(topics|reports\/category|research\/category)\//.test(path)&&(await taxonomySnapshot(reader)).byPath.has(path))return true;
 return currentPublicPath(path,reader);
}
export async function currentPublicPath(path:string,reader:Reader=db):Promise<boolean>{
 if(PUBLIC_PAGE_PATHS.includes(path))return true;
 if(PRIVATE_ROUTE.test(path))return false;
 const publication=path.match(/^\/(articles|reports|research)\/([a-z0-9-]+)$/);
 if(publication){const a=(await currentPublicArticles()).find(a=>a.slug===publication[2]&&a.status==='full');return !!a&&'/' +(a.publicationKind==='research'?'research':a.publicationKind==='report'?'reports':'articles')+'/'+a.slug===path;}
 const newsroom=path.match(/^\/newsroom\/([a-z0-9-]+)$/);
 if(newsroom)return !!(await reader.select({id:schema.newsroomPosts.id}).from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.slug,newsroom[1]),newsroomVisible(new Date()))).limit(1))[0];
 const author=path.match(/^\/authors\/([a-z0-9-]+)$/);
 if(author){try{const p=await publicAuthor(author[1],new URLSearchParams());return !p.redirect;}catch(e){if(e instanceof HttpError&&[404,410].includes(e.status))return false;throw e;}}
 if(/^\/(topics|reports\/category|research\/category)\//.test(path)){const t=await taxonomySnapshot(reader),c=t.resolve(path);return !!c&&t.present(c).path===path&&(t.enabled(c)||(await currentPublicArticles()).some(a=>c.kind==='topic'?a.topic.slug===c.slug:c.kind==='subtopic'?a.topic.subtopic?.slug===c.slug&&a.topic.slug===t.canonical(c.parentId)?.slug:a.publication?.category?.id===c.id));}
 return false;
}
function legacyTarget(path:string){return LEGACY_PATHS[path]||(/^\/research\/papers\/([a-z0-9-]+)$/.exec(path)?.[1]?path.replace('/research/papers/','/research/'):null)||(/^\/research\/scholars\/([a-z0-9-]+)$/.exec(path)?.[1]?path.replace('/research/scholars/','/authors/'):null);}
export async function redirectListing(req:Request){await requireSettingsUser(req);const q=new URL(req.url).searchParams,term=(q.get('q')||'').trim().slice(0,200),page=Math.max(1,Math.min(100000,Math.floor(Number(q.get('page')))||1)),r=schema.siteRedirects,where=term?or(ilike(r.fromPath,'%'+term.replace(/[%_\\]/g,'\\$&')+'%'),ilike(r.toPath,'%'+term.replace(/[%_\\]/g,'\\$&')+'%')):undefined;const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(r).where(where),pageCount=Math.max(1,Math.ceil(total/50)),actualPage=Math.min(page,pageCount),items=await db.select().from(r).where(where).orderBy(asc(r.fromPath)).limit(50).offset((actualPage-1)*50);await requireSettingsUser(req);return {items,page:actualPage,pageCount,total};}
function same(r:typeof schema.siteRedirects.$inferSelect,p:z.infer<typeof RedirectChange>){return r.fromPath===p.fromPath&&r.toPath===p.toPath&&r.enabled===p.enabled&&r.reason===p.reason;}
export async function saveRedirect(req:Request,user:AuthUser,input:z.infer<typeof RedirectChange>){
 const fromPath=redirectPath(input.fromPath),toPath=redirectPath(input.toPath);
 if(!fromPath)throw bad('Enter an old public path, without a domain, query, fragment or private route.','fromPath');
 if(!toPath)throw bad('Enter a current public destination path. Private routes and external destinations are not allowed.','toPath');
 if(fromPath===toPath)throw bad('The source and destination must be different.','toPath');
 await limit('redirect-save:'+user.id,60,60);
 const p={...input,fromPath,toPath};
 return db.transaction(async tx=>{
  const actor=await lockedSettingsUser(tx,user);await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-public-redirects'))`);
  const [before]=await tx.select().from(schema.siteRedirects).where(eq(schema.siteRedirects.id,p.id)).for('update');
  if(before&&before.version===p.version+1&&same(before,p))return before; // Safe retry after a lost success response.
  if((before?.version||0)!==p.version)throw conflict('This redirect changed. Reload its current version before saving.');
  const [other]=await tx.select({id:schema.siteRedirects.id}).from(schema.siteRedirects).where(and(eq(schema.siteRedirects.fromPath,p.fromPath),ne(schema.siteRedirects.id,p.id)));
  if(other)throw conflict('This source path already has a redirect. Edit that record instead.','fromPath');
  if(p.enabled){
   if(await reservedSource(p.fromPath,tx))throw bad('This path is already used by a public page or an existing redirect. Choose an old unused path.','fromPath');
   if(legacyTarget(p.toPath)||!await currentPublicPath(p.toPath,tx))throw bad('Choose the canonical address of a currently published page.','toPath');
   const rows=await tx.select({from:schema.siteRedirects.fromPath,to:schema.siteRedirects.toPath}).from(schema.siteRedirects).where(and(eq(schema.siteRedirects.enabled,true),ne(schema.siteRedirects.id,p.id)));
   // Canonical destinations cannot themselves redirect. This also excludes cycles.
   if(rows.some(r=>r.from===p.toPath))throw bad('The destination already redirects. Use its final public address.','toPath');
   if(rows.some(r=>r.to===p.fromPath))throw bad('Another redirect points to this source. Update that redirect to its final destination first.','fromPath');
  }
  const values={fromPath:p.fromPath,toPath:p.toPath,enabled:p.enabled,reason:p.reason,version:p.version+1,updatedBy:actor.id,updatedAt:new Date()};
  const [saved]=before?await tx.update(schema.siteRedirects).set(values).where(eq(schema.siteRedirects.id,p.id)).returning():await tx.insert(schema.siteRedirects).values({id:p.id,...values}).returning();
  await audit(req,actor,'settings.redirect_'+(before?'updated':'created'),{type:'redirect',id:p.id},before||null,saved,tx);return saved;
 });
}
export async function resolveRedirect(path:string){const normalized=redirectPath(path);if(!normalized)return {path:null};const [row]=await db.select().from(schema.siteRedirects).where(and(eq(schema.siteRedirects.fromPath,normalized),eq(schema.siteRedirects.enabled,true))).limit(1);if(!row||await reservedSource(normalized,db))return {path:null};
 // Refuse stale or manually injected destinations. A redirect never authorizes a private read.
 const target=redirectPath(row.toPath);if(!target||target===normalized||legacyTarget(target)||!await currentPublicPath(target))return {path:null};
 const [chain]=await db.select({id:schema.siteRedirects.id}).from(schema.siteRedirects).where(and(eq(schema.siteRedirects.fromPath,target),eq(schema.siteRedirects.enabled,true))).limit(1);return {path:chain?null:target};
}
