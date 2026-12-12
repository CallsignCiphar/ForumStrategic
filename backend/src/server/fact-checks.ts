import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {and,desc,eq,gt,ilike,inArray,lte,ne,or,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import {bad,conflict,notFound} from './http';
import {audit} from './audit';
import {revalidateSite} from './revalidate';
import {lockRoleManagement} from './role-management';
import {MEDIA_DIR,mediaLookup,storePreparedImage,removeUncommittedImage,toImage,type MediaRow} from './media';
import {imageUpload} from './image-upload';
import {taxonomySnapshot} from './taxonomy';
import {DEFAULT_STAMP,FACT_MIN_WORDS,FACT_SUMMARY_MIN,FACT_TITLE_MIN,FACT_VERDICTS,factCheckSlug,wordCount,type FactCheckAdminItem,type FactCheckAdminList,type FactCheckCard,type FactCheckDetail,type FactCheckFeed,type FactImage,type FactStatus} from '../../../shared/fact-check';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Row=typeof schema.factChecks.$inferSelect;
const stamp=z.object({x:z.number().min(0).max(100),y:z.number().min(0).max(100),scale:z.number().min(10).max(90)}).nullable().default(null);
const httpsUrl=z.string().trim().url().max(1000).refine(s=>s.startsWith('https://'),'Use an HTTPS source link.').nullable().default(null);
const optionalText=(max:number)=>z.string().trim().max(max).nullable().default(null).transform(v=>v||null);
export const FactCheckInput=z.object({
 title:z.string().trim().min(FACT_TITLE_MIN,`Use at least ${FACT_TITLE_MIN} characters for the title.`).max(120),
 summary:z.string().trim().max(200).default('').refine(v=>!v||v.length>=FACT_SUMMARY_MIN,`Use at least ${FACT_SUMMARY_MIN} characters for the summary.`),
 verdict:z.enum(FACT_VERDICTS).default('False'),
 topicSlug:z.string().regex(/^[a-z0-9-]+$/).nullable().default(null),
 mythText:z.string().trim().max(12000).default(''),truthText:z.string().trim().max(12000).default(''),
 mythImageId:z.uuid().nullable().default(null),truthImageId:z.uuid().nullable().default(null),
 mythStamp:stamp,truthStamp:stamp,
 mythSourceLabel:optionalText(120),mythSourceUrl:httpsUrl,truthSourceLabel:optionalText(120),truthSourceUrl:httpsUrl,
 spreadOn:optionalText(200),firstSeen:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
 relatedPath:z.string().regex(/^\/(?:articles|reports)\/[a-z0-9-]+$/,'Use a PSF article or report path such as /articles/example.').nullable().default(null),
 byline:z.string().trim().min(2).max(80).default('PSF Desk'),
 seoTitle:optionalText(70),seoDescription:optionalText(170),
}).strict();
export const FactCheckVersion=z.object({version:z.number().int().positive()});
export const FactCheckAction=z.object({
 action:z.enum(['publish','schedule','unpublish','delete','restore']),version:z.number().int().positive(),
 publishAt:z.iso.datetime({offset:true}).nullable().default(null),
});
const state=(r:Row,now=new Date()):FactStatus=>r.status==='published'?(r.publishedAt&&r.publishedAt>now?'scheduled':'published'):r.status as FactStatus;
const publicPath=(r:Row)=>r.status==='published'&&r.publishedAt&&r.publishedAt<=new Date()?'/fact-check/'+r.slug:null;
/** What is still missing before this item may go public. */
export function factCheckGaps(r:Pick<Row,'title'|'summary'|'mythText'|'truthText'|'mythImageId'|'truthImageId'>){
 const gaps:string[]=[];
 if(r.title.trim().length<FACT_TITLE_MIN)gaps.push(`The title needs at least ${FACT_TITLE_MIN} characters.`);
 if(r.summary.trim().length<FACT_SUMMARY_MIN)gaps.push(`The summary needs at least ${FACT_SUMMARY_MIN} characters.`);
 if(wordCount(r.mythText)<FACT_MIN_WORDS)gaps.push(`The myth needs at least ${FACT_MIN_WORDS} words.`);
 if(wordCount(r.truthText)<FACT_MIN_WORDS)gaps.push(`The truth needs at least ${FACT_MIN_WORDS} words.`);
 if(!r.mythImageId)gaps.push('Add the myth image.');
 if(!r.truthImageId)gaps.push('Add the truth image.');
 return gaps;
}
const adminImage=(m:typeof schema.media.$inferSelect|undefined):(FactImage&{id:string})|null=>m?{id:m.id,...toImage(m),url:m.isPublic?toImage(m).url:`/api/v1/admin/fact-checks/media/${m.id}`}:null;
async function adminView(rows:Row[],reader:Pick<typeof db,'select'>=db):Promise<FactCheckAdminItem[]>{
 const ids=[...new Set(rows.flatMap(r=>[r.mythImageId,r.truthImageId]).filter((v):v is string=>!!v))];
 const media=ids.length?await reader.select().from(schema.media).where(inArray(schema.media.id,ids)):[];
 const by=new Map(media.map(m=>[m.id,m]));
 return rows.map(r=>({
  id:r.id,slug:r.slug,title:r.title,summary:r.summary,verdict:r.verdict as FactCheckAdminItem['verdict'],topicSlug:r.topicSlug,
  mythText:r.mythText,truthText:r.truthText,mythImage:adminImage(r.mythImageId?by.get(r.mythImageId):undefined),truthImage:adminImage(r.truthImageId?by.get(r.truthImageId):undefined),
  mythStamp:r.mythStamp||DEFAULT_STAMP,truthStamp:r.truthStamp||DEFAULT_STAMP,
  mythSource:{label:r.mythSourceLabel,url:r.mythSourceUrl},truthSource:{label:r.truthSourceLabel,url:r.truthSourceUrl},
  spreadOn:r.spreadOn,firstSeen:r.firstSeen,relatedPath:r.relatedPath,byline:r.byline,seoTitle:r.seoTitle,seoDescription:r.seoDescription,
  status:state(r),publishedAt:r.publishedAt?.toISOString()||null,version:r.version,updatedAt:r.updatedAt.toISOString(),publicPath:publicPath(r),ready:factCheckGaps(r),
 }));
}
export async function factCheckAdminList(user:AuthUser,params:URLSearchParams):Promise<FactCheckAdminList>{
 const page=Math.max(1,Number(params.get('page'))||1),pageSize=Math.min(50,Math.max(5,Number(params.get('pageSize'))||20));
 const status=params.get('status')||'all',verdict=params.get('verdict')||'',q=(params.get('q')||'').trim().slice(0,120),now=new Date();
 const filters=[ne(schema.factChecks.status,'deleted')];
 if(status==='deleted')filters.splice(0,1,eq(schema.factChecks.status,'deleted'));
 else if(status==='published')filters.push(eq(schema.factChecks.status,'published'),lte(schema.factChecks.publishedAt,now));
 else if(status==='scheduled')filters.push(eq(schema.factChecks.status,'published'),gt(schema.factChecks.publishedAt,now));
 else if(status==='draft'||status==='unpublished')filters.push(eq(schema.factChecks.status,status));
 if((FACT_VERDICTS as readonly string[]).includes(verdict))filters.push(eq(schema.factChecks.verdict,verdict));
 if(q)filters.push(or(ilike(schema.factChecks.title,'%'+q.replace(/[\\%_]/g,'\\$&')+'%'),ilike(schema.factChecks.summary,'%'+q.replace(/[\\%_]/g,'\\$&')+'%'))!);
 const where=and(...filters);
 const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(schema.factChecks).where(where);
 const rows=await db.select().from(schema.factChecks).where(where).orderBy(desc(schema.factChecks.updatedAt)).limit(pageSize).offset((page-1)*pageSize);
 const grouped=await db.select({status:schema.factChecks.status,future:sql<boolean>`coalesce(${schema.factChecks.publishedAt}>now(),false)`,n:sql<number>`count(*)::int`}).from(schema.factChecks).groupBy(schema.factChecks.status,sql`coalesce(${schema.factChecks.publishedAt}>now(),false)`);
 const counts:Record<FactStatus,number>={draft:0,scheduled:0,published:0,unpublished:0,deleted:0};
 for(const g of grouped)counts[g.status==='published'&&g.future?'scheduled':g.status as FactStatus]+=g.n;
 return {items:await adminView(rows),total,page,pageSize,counts,canDelete:user.permissions.has('factchecks.delete')};
}
export async function factCheckAdminItem(id:string){
 const [row]=await db.select().from(schema.factChecks).where(eq(schema.factChecks.id,z.uuid().parse(id)));
 if(!row)throw notFound();
 return (await adminView([row]))[0];
}
async function validateInput(tx:Tx,input:z.infer<typeof FactCheckInput>){
 if(input.topicSlug){const taxonomy=await taxonomySnapshot(tx),chosen=taxonomy.resolve('/topics/'+input.topicSlug);if(!chosen||!taxonomy.enabled(chosen))throw bad('Choose an active topic.','topicSlug');}
 for(const [field,id] of [['mythImageId',input.mythImageId],['truthImageId',input.truthImageId]] as const){
  if(!id)continue;
  const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id)).for('update');
  if(!m||!m.isPublic&&m.purpose!=='fact-check')throw bad('Upload the image again.',field);
  if(!['image/jpeg','image/png','image/webp'].includes(m.mime))throw bad('Use a JPEG, PNG or WebP image.',field);
 }
}
/** Images become public with the item, exactly as newsroom thumbnails do. */
async function publishImages(tx:Tx,ids:(string|null)[]){
 for(const id of ids){
  if(!id)continue;
  const [m]=await tx.select().from(schema.media).where(eq(schema.media.id,id)).for('update');
  if(!m)throw bad('An image is missing. Upload it again.');
  if(m.alt.trim().length<3)throw bad('Add a description to every image before publishing.');
  if(m.isPublic)continue;
  const key=m.storageKey.replace(/^private\//,'');
  if(key===m.storageKey)throw bad('Invalid private image storage.');
  await tx.update(schema.media).set({isPublic:true,storageKey:key}).where(eq(schema.media.id,id));
 }
}
async function uniqueSlug(tx:Tx,title:string){
 const base=factCheckSlug(title)||'fact-check';
 for(let i=0;i<5;i++){
  const slug=i?`${base}-${randomBytes(2).toString('hex')}`:base;
  const [taken]=await tx.select({id:schema.factChecks.id}).from(schema.factChecks).where(eq(schema.factChecks.slug,slug));
  if(!taken)return slug;
 }
 throw conflict('Choose a different title.');
}
const columns=(i:z.infer<typeof FactCheckInput>)=>({
 title:i.title,summary:i.summary,verdict:i.verdict,topicSlug:i.topicSlug,mythText:i.mythText,truthText:i.truthText,
 mythImageId:i.mythImageId,truthImageId:i.truthImageId,mythStamp:i.mythStamp,truthStamp:i.truthStamp,
 mythSourceLabel:i.mythSourceLabel,mythSourceUrl:i.mythSourceUrl,truthSourceLabel:i.truthSourceLabel,truthSourceUrl:i.truthSourceUrl,
 spreadOn:i.spreadOn,firstSeen:i.firstSeen,relatedPath:i.relatedPath,byline:i.byline,seoTitle:i.seoTitle,seoDescription:i.seoDescription,
});
export async function saveFactCheck(req:Request,actor:AuthUser,input:z.infer<typeof FactCheckInput>,id?:string,version?:number){
 const saved=await db.transaction(async tx=>{
  const user=await lockRoleManagement(tx,actor,'factchecks.manage');
  await validateInput(tx,input);
  if(!id){
   const slug=await uniqueSlug(tx,input.title);
   const [row]=await tx.insert(schema.factChecks).values({...columns(input),slug,createdBy:user.id,updatedBy:user.id}).returning();
   await audit(req,user,'fact_check.created',{type:'fact_check',id:row.id},null,{title:row.title,verdict:row.verdict},tx);
   return row;
  }
  const [old]=await tx.select().from(schema.factChecks).where(eq(schema.factChecks.id,id)).for('update');
  if(!old||old.status==='deleted')throw notFound();
  if(old.version!==version)throw conflict('This fact check changed. Reload it before saving.');
  const live=old.status==='published';
  if(live){const gaps=factCheckGaps({...old,...columns(input)});if(gaps.length)throw bad(gaps[0]);await publishImages(tx,[input.mythImageId,input.truthImageId]);}
  const [row]=await tx.update(schema.factChecks).set({...columns(input),version:old.version+1,updatedBy:user.id,updatedAt:new Date()}).where(eq(schema.factChecks.id,id)).returning();
  await audit(req,user,'fact_check.updated',{type:'fact_check',id},{title:old.title,verdict:old.verdict,version:old.version},{title:row.title,verdict:row.verdict,version:row.version},tx);
  return row;
 });
 await revalidateSite(['fact-checks','home']);
 return (await adminView([saved]))[0];
}
export async function actOnFactCheck(req:Request,actor:AuthUser,id:string,input:z.infer<typeof FactCheckAction>){
 const saved=await db.transaction(async tx=>{
  const user=await lockRoleManagement(tx,actor,input.action==='delete'||input.action==='restore'?'factchecks.delete':'factchecks.manage');
  const [old]=await tx.select().from(schema.factChecks).where(eq(schema.factChecks.id,id)).for('update');
  if(!old)throw notFound();
  if(old.version!==input.version)throw conflict('This fact check changed. Reload it before continuing.');
  const patch:Partial<Row>={};
  if(input.action==='publish'||input.action==='schedule'){
   if(old.status==='deleted')throw conflict('Restore this fact check first.');
   const gaps=factCheckGaps(old);if(gaps.length)throw bad(gaps[0]);
   await publishImages(tx,[old.mythImageId,old.truthImageId]);
   if(input.action==='schedule'){
    if(!input.publishAt||new Date(input.publishAt).getTime()<=Date.now())throw bad('Choose a future publication time.','publishAt');
    patch.publishedAt=new Date(input.publishAt);
   }else patch.publishedAt=old.status==='published'&&old.publishedAt&&old.publishedAt<=new Date()?old.publishedAt:new Date();
   patch.status='published';
  }else if(input.action==='unpublish'){
   if(old.status!=='published')throw conflict('Only a published or scheduled fact check can be unpublished.');
   patch.status='unpublished';
  }else if(input.action==='delete'){
   if(old.status==='deleted')throw conflict('Already deleted.');
   patch.status='deleted';patch.deletedAt=new Date();
  }else{
   if(old.status!=='deleted')throw conflict('Only a deleted fact check can be restored.');
   patch.status='draft';patch.deletedAt=null;
  }
  const [row]=await tx.update(schema.factChecks).set({...patch,version:old.version+1,updatedBy:user.id,updatedAt:new Date()}).where(eq(schema.factChecks.id,id)).returning();
  await audit(req,user,'fact_check.'+input.action,{type:'fact_check',id},{status:old.status,publishedAt:old.publishedAt},{status:row.status,publishedAt:row.publishedAt},tx);
  return row;
 });
 await revalidateSite(['fact-checks','home']);
 return (await adminView([saved]))[0];
}
export async function uploadFactCheckImage(req:Request,user:AuthUser){
 const upload=await imageUpload(req,['fact-check'],'fact-check');
 let stored:MediaRow|undefined;
 try{
  return await db.transaction(async tx=>{
   const actor=await lockRoleManagement(tx,user,'factchecks.manage');
   stored=await storePreparedImage(upload.file,upload.prepared,actor.id,upload.meta,{id:upload.uploadId,private:true,purpose:'fact-check',executor:tx});
   if(!stored.replayed)await audit(req,actor,'fact_check.image_uploaded',{type:'media',id:stored.id},null,{bytes:stored.bytes},tx);
   return adminImage(stored)!;
  });
 }catch(e){await removeUncommittedImage(stored);throw e;}
}
export async function factCheckImageFile(id:string){
 z.uuid().parse(id);
 const [m]=await db.select().from(schema.media).where(and(eq(schema.media.id,id),or(eq(schema.media.purpose,'fact-check'),eq(schema.media.isPublic,true))));
 if(!m)throw notFound();
 const file=await fs.readFile(path.join(MEDIA_DIR,m.fileKey)).catch(()=>null);
 if(!file)throw notFound();
 return new Response(new Uint8Array(file),{headers:{'Content-Type':m.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Length':String(file.length)}});
}
/* ---------- public ---------- */
const visible=(now=new Date())=>and(eq(schema.factChecks.status,'published'),lte(schema.factChecks.publishedAt,now));
async function publicCards(rows:Row[]):Promise<FactCheckCard[]>{
 const ids=rows.flatMap(r=>[r.mythImageId,r.truthImageId]).filter((v):v is string=>!!v);
 const lookup=await mediaLookup(ids),taxonomy=await taxonomySnapshot(db);
 const image=(id:string|null):FactImage|null=>{const i=id?lookup(id):null;return i?{url:i.url,width:i.width,height:i.height,alt:i.alt}:null;};
 return rows.map(r=>{const topic=r.topicSlug?taxonomy.resolve('/topics/'+r.topicSlug):null;return {
  slug:r.slug,title:r.title,summary:r.summary,verdict:r.verdict as FactCheckCard['verdict'],topic:topic?{slug:r.topicSlug!,name:topic.name}:null,
  byline:r.byline,publishedAt:r.publishedAt!.toISOString(),mythImage:image(r.mythImageId),truthImage:image(r.truthImageId),
 };});
}
/** Public cards for specific fact checks, keyed by id. Items that are not live are left out. */
export async function factCheckCardsById(ids:string[]):Promise<Map<string,FactCheckCard>>{
 if(!ids.length)return new Map();
 const rows=await db.select().from(schema.factChecks).where(and(inArray(schema.factChecks.id,ids),visible()));
 const cards=await publicCards(rows);
 return new Map(rows.map((r,i)=>[r.id,cards[i]]));
}
export async function publicFactChecks(params:URLSearchParams):Promise<FactCheckFeed>{
 const pageSize=Math.min(24,Math.max(1,Number(params.get('pageSize'))||12)),page=Math.max(1,Number(params.get('page'))||1);
 const verdict=params.get('verdict')||'',now=new Date(),filters=[visible(now)];
 if((FACT_VERDICTS as readonly string[]).includes(verdict))filters.push(eq(schema.factChecks.verdict,verdict));
 const where=and(...filters);
 const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(schema.factChecks).where(where);
 const rows=await db.select().from(schema.factChecks).where(where).orderBy(desc(schema.factChecks.publishedAt)).limit(pageSize).offset((page-1)*pageSize);
 const grouped=await db.select({verdict:schema.factChecks.verdict,n:sql<number>`count(*)::int`}).from(schema.factChecks).where(visible(now)).groupBy(schema.factChecks.verdict);
 return {items:await publicCards(rows),total,page,pageSize,verdicts:Object.fromEntries(grouped.map(g=>[g.verdict,g.n]))};
}
export async function publicFactCheck(slug:string):Promise<FactCheckDetail>{
 const [row]=await db.select().from(schema.factChecks).where(and(eq(schema.factChecks.slug,slug.slice(0,200)),visible()));
 if(!row)throw notFound();
 const others=await db.select().from(schema.factChecks).where(and(visible(),ne(schema.factChecks.id,row.id))).orderBy(desc(schema.factChecks.publishedAt)).limit(3);
 const [card]=await publicCards([row]);
 return {...card,mythText:row.mythText,truthText:row.truthText,mythStamp:row.mythStamp||DEFAULT_STAMP,truthStamp:row.truthStamp||DEFAULT_STAMP,
  mythSource:{label:row.mythSourceLabel,url:row.mythSourceUrl},truthSource:{label:row.truthSourceLabel,url:row.truthSourceUrl},
  spreadOn:row.spreadOn,firstSeen:row.firstSeen,relatedPath:row.relatedPath,seoTitle:row.seoTitle,seoDescription:row.seoDescription,
  updatedAt:row.updatedAt.toISOString(),more:await publicCards(others)};
}
