import { isCurrentPublicArticle } from "./public-visibility";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { allArticles,toSummary } from "@/lib/content";
import { ensureLive } from "@/lib/live";
import type { ArticleSummary } from "@psf/contracts";
import { audit,appendAudit } from "./audit";
import { bad,conflict,notFound } from "./http";
import { taxonomySnapshot,type TaxonomySnapshot } from "./taxonomy";
import { featuredSlots,type FeaturedSlot } from "./featured-slots";
import { snapshotOf,type Post } from "./publication-snapshots";
import { mediaLookup } from "./media";
import { lockRoleManagement } from "./role-management";
import { isSuperAdmin } from "./publication-authors";
import type { AuthUser } from "./session";
import type { Permission } from "./permissions";
import { revalidateSite } from "./revalidate";
import { homeStoryKey } from "../../../shared/home-story";
import { researchEnabled } from "./research-module";
import { loadExtras,extraKey,extraSummary,type Extra,type ExtraKind } from "./featured-extras";
import { galleryVisible } from "./gallery-domain";
import { factCheckCardsById } from "./fact-checks";
import { ilike,or } from "drizzle-orm";

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Placement=typeof schema.featuredPlacements.$inferSelect;
async function availableSlots(taxonomy:TaxonomySnapshot,reader:Pick<typeof db,"select">=db){
 const slots=featuredSlots(taxonomy.topics(),taxonomy.publicData().reportCategories);
 if(await researchEnabled(reader))return slots;
 return slots.flatMap(slot=>{
  const kinds=slot.kinds.filter(kind=>kind!=="research");
  return kinds.length?[{...slot,kinds}]:[];
 });
}
export const PlacementInput=z.object({slotKey:z.string().min(1).max(240),position:z.number().int().min(1).max(4),postId:z.uuid().optional(),item:z.object({kind:z.enum(["gallery","fact_check"]),id:z.uuid()}).optional(),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}).nullable(),replace:z.array(z.object({id:z.uuid(),version:z.number().int().positive()})).max(20).default([])});
type Input=z.infer<typeof PlacementInput>;
export const featuredKind=(post:Post)=>post.live?.publication?.kind||post.publication?.kind||(post.source!=="archive"&&post.format==="Report"?"report":"article");
function matches(slot:FeaturedSlot,post:Post,taxonomy:TaxonomySnapshot){const view=post.live||snapshotOf(post),classification=taxonomy.classification(view.topic,view.subtopic),category=view.publication?.category?taxonomy.canonical(view.publication.category.id):null;return slot.kinds.includes(featuredKind(post))&&(!slot.topic||slot.topic===classification.slug)&&(!slot.subtopic||slot.subtopic===classification.subtopic?.slug)&&(!slot.category||category?.id===slot.category||category?.parentId===slot.category);}
function open(row:Placement){return !row.endedAt&&!["ended","cancelled"].includes(row.state);}
function phase(row:Placement,now:Date){return !open(row)?row.state:row.startsAt>now?"scheduled":row.endsAt&&row.endsAt<=now?"holding":"active";}
function validAt(row:Placement,post:Post|undefined,slot:FeaturedSlot|undefined,now:Date,taxonomy:TaxonomySnapshot){return !!post&&!post.retraction&&!!slot&&matches(slot,post,taxonomy)&&(post.status==="published"||post.status==="scheduled"&&!!post.scheduledAt&&post.scheduledAt<=row.startsAt&&row.startsAt>now);}
/** A placement is valid while its publication, photograph or fact check is public and fits the slot. */
function validRow(row:Placement,post:Post|undefined,slot:FeaturedSlot|undefined,now:Date,taxonomy:TaxonomySnapshot,extras:Map<string,Extra>){
 if(row.itemKind)return !!slot&&slot.kinds.includes(row.itemKind as ExtraKind)&&!!row.itemId&&extras.has(extraKey(row.itemKind,row.itemId));
 return validAt(row,post,slot,now,taxonomy);
}
const extraRefs=(rows:Placement[])=>rows.filter(r=>r.itemKind&&r.itemId).map(r=>({kind:r.itemKind as ExtraKind,id:r.itemId!}));
const overlap=(a:{startsAt:Date;endsAt:Date|null},b:{startsAt:Date;endsAt:Date|null})=>a.startsAt.getTime()<(b.endsAt?.getTime()??Infinity)&&b.startsAt.getTime()<(a.endsAt?.getTime()??Infinity);
const publicPath=(post:Post)=>`/${featuredKind(post)==="research"?"research":featuredKind(post)==="report"?"reports":"articles"}/${post.slug}`;

async function reconcile(tx:Tx,now:Date){
 const taxonomy=await taxonomySnapshot(tx);
 const rows=await tx.select().from(schema.featuredPlacements).where(isNull(schema.featuredPlacements.endedAt)).for("update");
 const ids=[...new Set(rows.map(r=>r.postId).filter((id):id is string=>!!id))],extras=await loadExtras(extraRefs(rows));
 const posts=ids.length?await tx.select().from(schema.posts).where(inArray(schema.posts.id,ids)):[];
 const byId=new Map(posts.map(p=>[p.id,p])),slots=new Map(featuredSlots(taxonomy.topics(),taxonomy.publicData().reportCategories).map(s=>[s.key,s])),winners=new Map<string,Placement>();
 for(const row of rows.filter(r=>open(r)&&r.startsAt<=now&&validRow(r,r.postId?byId.get(r.postId):undefined,slots.get(r.slotKey),now,taxonomy,extras)).sort((a,b)=>b.startsAt.getTime()-a.startsAt.getTime()||b.createdAt.getTime()-a.createdAt.getTime()||b.id.localeCompare(a.id)))if(!winners.has(row.slotKey+":"+row.position))winners.set(row.slotKey+":"+row.position,row);
 let changed=0;
 for(const row of rows){
  const valid=validRow(row,row.postId?byId.get(row.postId):undefined,slots.get(row.slotKey),now,taxonomy,extras),winner=winners.get(row.slotKey+":"+row.position);
  const ended=!valid||row.startsAt<=now&&winner&&winner.id!==row.id;
  const state=ended?(row.startsAt>now?"cancelled":"ended"):phase(row,now);
  if(state!==row.state||ended){await tx.update(schema.featuredPlacements).set({state,...(ended?{endedAt:now,endReason:!valid?"publication_unavailable":"replaced"}:{}),updatedAt:now}).where(eq(schema.featuredPlacements.id,row.id));await appendAudit(null,{action:"featured."+(state==="active"?"started":state),targetType:"featured_placement",targetId:row.id,targetLabel:row.postId?byId.get(row.postId)?.title:row.itemKind,before:{state:row.state},after:{state,slotKey:row.slotKey,position:row.position,postId:row.postId,reason:ended?(!valid?"publication_unavailable":"replaced"):null}},tx);changed++;}
 }
 return changed;
}
export async function refreshFeatured(){
 const changed=await db.transaction(async tx=>{await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);return reconcile(tx,new Date());});
 if(changed)await revalidateSite(["featured","home","topics","research"]);return changed;
}

async function candidateView(post:Post,u:AuthUser){
 const view=post.live||snapshotOf(post),kind=featuredKind(post),identities=post.status==="published"||kind!=="research"||u.permissions.has("research.see_identities");
 await ensureLive();
 const published=post.status==="published"?allArticles().find(item=>item.slug===post.slug):undefined;
 const image=published?toSummary(published).image:view.featuredMediaId?(await mediaLookup([view.featuredMediaId],{privateUrls:true}))(view.featuredMediaId):null;
 return {id:post.id,title:view.title,summary:view.summary,slug:post.slug,href:publicPath(post),kind,status:post.status,scheduledAt:post.scheduledAt,publishedAt:post.publishedAt,author:identities?view.byline:null,topic:view.topic,subtopic:view.subtopic,image};
}
function canSelect(u:AuthUser,post:Post){if(!post.active||post.deletedAt||post.purgedAt||post.retraction)return false;if(post.status==="published")return true;const family=featuredKind(post)==="research"?"research":featuredKind(post)==="report"?"reports":"articles";return post.status==="scheduled"&&!u.permissions.has("research.review")&&u.permissions.has(`${family}.view_all` as Permission);}
async function extraCandidates(slot:FeaturedSlot,query:string,selectedId?:string){
 const out:{id:string;title:string;summary:string;slug:string;href:string;kind:ExtraKind;status:string;scheduledAt:null;publishedAt:Date|string;author:string|null;topic:string;subtopic:null;image:unknown}[]=[];
 const term=query.replace(/[\\%_]/g,"\\$&");
 if(slot.kinds.includes("gallery")){
  const g=schema.galleryPhotos,rows=await db.select({id:g.id}).from(g).where(and(galleryVisible(),term?or(ilike(g.title,"%"+term+"%"),ilike(g.slug,"%"+term+"%")):undefined)).orderBy(desc(g.publishedAt),desc(g.id)).limit(12);
  const found=await loadExtras(rows.map(r=>({kind:"gallery" as const,id:r.id})));for(const e of rows.map(r=>found.get(extraKey("gallery",r.id))).filter((e):e is Extra=>!!e))out.push({id:e.id,title:e.title,summary:e.summary,slug:e.slug,href:e.href,kind:"gallery",status:"published",scheduledAt:null,publishedAt:e.publishedAt,author:e.byline,topic:e.topic.name,subtopic:null,image:e.image});
 }
 if(slot.kinds.includes("fact_check")){
  const f=schema.factChecks,rows=await db.select({id:f.id}).from(f).where(and(eq(f.status,"published"),term?or(ilike(f.title,"%"+term+"%"),ilike(f.slug,"%"+term+"%")):undefined)).orderBy(desc(f.publishedAt)).limit(12);
  const cards=await factCheckCardsById(rows.map(r=>r.id)),found=await loadExtras(rows.filter(r=>cards.has(r.id)).map(r=>({kind:"fact_check" as const,id:r.id})));
  for(const e of rows.map(r=>found.get(extraKey("fact_check",r.id))).filter((e):e is Extra=>!!e))out.push({id:e.id,title:e.title,summary:e.summary,slug:e.slug,href:e.href,kind:"fact_check",status:"published",scheduledAt:null,publishedAt:e.publishedAt,author:e.byline,topic:e.topic.name,subtopic:null,image:e.image});
 }
 return selectedId?out.sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)):out;
}
export async function featuredCandidates(u:AuthUser,slotKey:string,q:string,selectedId?:string){
 const taxonomy=await taxonomySnapshot();
 const slot=(await availableSlots(taxonomy)).find(s=>s.key===slotKey);if(!slot)throw bad("Choose a valid featured slot.","slotKey");
 const rows=await db.select().from(schema.posts).where(inArray(schema.posts.status,["published","scheduled"])).orderBy(desc(schema.posts.publishedAt),desc(schema.posts.updatedAt));
 if(selectedId)z.uuid().parse(selectedId);
 const query=q.trim().toLowerCase().slice(0,100);const found=rows.filter(p=>canSelect(u,p)&&matches(slot,p,taxonomy)&&(!query||((p.live?.title||p.title)+" "+p.slug).toLowerCase().includes(query))).slice(0,25);
 const selected=selectedId?rows.find(p=>p.id===selectedId&&canSelect(u,p)&&matches(slot,p,taxonomy)):undefined;
 const items=selected?[selected,...found.filter(p=>p.id!==selected.id)].slice(0,25):found;
 const extras=await extraCandidates(slot,query,selectedId);
 return {items:[...await Promise.all(items.map(p=>candidateView(p,u))),...extras]};
}
async function validate(tx:Tx,u:AuthUser,input:Input,except?:Placement){
 const taxonomy=await taxonomySnapshot(tx);
 const slot=(await availableSlots(taxonomy,tx)).find(s=>s.key===input.slotKey);if(!slot||input.position>slot.positions)throw bad("Choose a valid slot position.","position");
 const startsAt=new Date(input.startsAt),endsAt=input.endsAt?new Date(input.endsAt):null;
 if(endsAt&&endsAt<=startsAt)throw bad("The end must be later than the start.","endsAt");
 if(!input.postId===!input.item)throw bad("Choose one item to feature.","postId");
 let post:Post|undefined,extra:Extra|undefined;
 if(input.item){
  if(!slot.kinds.includes(input.item.kind))throw bad("This section cannot show that kind of content.","item");
  extra=(await loadExtras([input.item])).get(extraKey(input.item.kind,input.item.id));
  if(!extra)throw bad("Choose a published photograph or fact check.","item");
 }else{
  [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,input.postId!));
  if(!post||!canSelect(u,post))throw bad("Choose an available published item, or a scheduled item you can review.","postId");
  if(!matches(slot,post,taxonomy))throw bad("This item does not match the slot's topic or content type.","postId");
  if(post.status==="scheduled"&&(!post.scheduledAt||post.scheduledAt>startsAt))throw bad("The item must be published by the placement's start time.","startsAt");
 }
 const ref=post?.id??extra!.id;
 if(except&&phase(except,new Date())!=="scheduled"&&((except.postId??except.itemId)!==ref||except.slotKey!==slot.key||except.position!==input.position||except.startsAt.getTime()!==startsAt.getTime()))throw conflict("For an active placement, only its end time can change. Add a replacement to change the item or start time.");
 const rows=await tx.select().from(schema.featuredPlacements).where(and(eq(schema.featuredPlacements.slotKey,slot.key),isNull(schema.featuredPlacements.endedAt)));
 const conflicts=rows.filter(r=>r.id!==except?.id&&r.position===input.position&&open(r)&&overlap(r,{startsAt,endsAt}));
 const duplicates=rows.filter(r=>r.id!==except?.id&&r.position!==input.position&&(r.postId??r.itemId)===ref&&open(r)&&overlap(r,{startsAt,endsAt}));
 return {slot,post,extra,startsAt,endsAt,conflicts,duplicates};
}
export async function previewPlacement(u:AuthUser,input:Input,id?:string){
 const value=await db.transaction(async tx=>{
  const [existing]=id?await tx.select().from(schema.featuredPlacements).where(eq(schema.featuredPlacements.id,id)):[];
  if(id&&!existing)throw notFound();
  const value=await validate(tx,u,input,existing);
  return value;
 });
 const content=value.post?await candidateView(value.post,u):{id:value.extra!.id,title:value.extra!.title,summary:value.extra!.summary,slug:value.extra!.slug,href:value.extra!.href,kind:value.extra!.kind,status:"published",scheduledAt:null,publishedAt:value.extra!.publishedAt,author:value.extra!.byline,topic:value.extra!.topic.name,subtopic:null,image:value.extra!.image};
 return {content,slot:value.slot,conflicts:value.conflicts.map(r=>({id:r.id,version:r.version,startsAt:r.startsAt,endsAt:r.endsAt})),duplicateInSection:!!value.duplicates.length};
}
export async function savePlacement(req:Request,u:AuthUser,input:Input,id?:string,version?:number){
 const saved=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,u,"featured.manage");await reconcile(tx,new Date());
  const [existing]=id?await tx.select().from(schema.featuredPlacements).where(eq(schema.featuredPlacements.id,id)).for("update"):[];
  if(id&&(!existing||!open(existing)))throw conflict("This placement has ended. Add a new placement instead.");
  if(existing&&existing.version!==version)throw conflict("This placement changed. Reload it before saving.");
  const value=await validate(tx,actor,input,existing);
  const expected=new Map(input.replace.map(r=>[r.id,r.version]));
  if(value.conflicts.length!==expected.size||value.conflicts.some(r=>expected.get(r.id)!==r.version))throw conflict("The placement overlaps another schedule. Review the current conflicts before replacing it.");
  for(const row of value.conflicts){
   const cancelled=row.startsAt>=value.startsAt;
   await tx.update(schema.featuredPlacements).set(cancelled?{state:row.startsAt>new Date()?"cancelled":"ended",endedAt:new Date(),endReason:"replaced",version:row.version+1,updatedBy:actor.id,updatedAt:new Date()}:{endsAt:value.startsAt,version:row.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.featuredPlacements.id,row.id));
  }
  const values={slotKey:value.slot.key,position:input.position,postId:value.post?.id??null,itemKind:value.extra?.kind??null,itemId:value.extra?.id??null,startsAt:value.startsAt,endsAt:value.endsAt,state:value.startsAt>new Date()?"scheduled":value.endsAt&&value.endsAt<=new Date()?"holding":"active",updatedBy:actor.id,updatedAt:new Date()};
  const [row]=existing?await tx.update(schema.featuredPlacements).set({...values,version:existing.version+1}).where(eq(schema.featuredPlacements.id,existing.id)).returning():await tx.insert(schema.featuredPlacements).values({...values,createdBy:actor.id}).returning();
  await reconcile(tx,new Date());
  await audit(req,actor,existing?"featured.updated":"featured.created",{type:"featured_placement",id:row.id},existing||null,{...row,replaced:value.conflicts.map(r=>r.id)},tx);return row;
 });
 await revalidateSite(["featured","home","topics","research"]);return {id:saved.id,version:saved.version};
}
export const PlacementOrderInput=z.object({
 slotKey:z.string().min(1).max(240),
 order:z.array(z.object({id:z.uuid(),version:z.number().int().positive()}).strict()).min(2).max(4),
}).strict();

export async function reorderPlacements(req:Request,user:AuthUser,input:z.infer<typeof PlacementOrderInput>){
 const changed=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,'featured.manage'),now=new Date();
  const taxonomy=await taxonomySnapshot(tx);
  const slot=(await availableSlots(taxonomy,tx)).find(candidate=>candidate.key===input.slotKey);
  if(!slot)throw notFound('Featured section not found.');
  await reconcile(tx,now);
  const rows=(await tx.select().from(schema.featuredPlacements)
   .where(and(eq(schema.featuredPlacements.slotKey,slot.key),isNull(schema.featuredPlacements.endedAt))).for('update')).filter(open);
  const current=rows.filter(row=>row.startsAt<=now).sort((a,b)=>a.position-b.position);
  const byId=new Map(current.map(row=>[row.id,row]));
  const versions=new Map(input.order.map(row=>[row.id,row.version]));
  if(versions.size!==input.order.length||versions.size!==current.length||current.some(row=>versions.get(row.id)!==row.version)){
   throw conflict('The current placements changed. Reload the section before saving its order.');
  }
  const positions=current.map(row=>row.position);
  const planned=input.order.map((entry,index)=>({row:byId.get(entry.id)!,position:positions[index]}));
  const future=rows.filter(row=>row.startsAt>now);
  if(planned.some(({row,position})=>position!==row.position&&future.some(other=>other.position===position&&overlap(row,other)))){
   throw conflict('This order overlaps a future placement. Review the schedule and choose another order.');
  }
  let count=0;
  for(const {row,position} of planned){
   if(row.position===position)continue;
   await tx.update(schema.featuredPlacements).set({position,updatedAt:now,updatedBy:actor.id,version:row.version+1})
    .where(eq(schema.featuredPlacements.id,row.id));
   await audit(req,actor,'featured.reordered',{type:'featured_placement',id:row.id},
    {slotKey:slot.key,position:row.position,version:row.version},{slotKey:slot.key,position,version:row.version+1},tx);
   count++;
  }
  return count;
 });
 if(changed)await revalidateSite(['featured','home','topics','research']);
 return {changed};
}

export async function removePlacement(req:Request,u:AuthUser,id:string,version:number){
 await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,"featured.manage");const [row]=await tx.select().from(schema.featuredPlacements).where(eq(schema.featuredPlacements.id,id)).for("update");if(!row)throw notFound();if(!open(row)||row.version!==version)throw conflict("This placement changed. Reload it before removing it.");const state=row.startsAt>new Date()?"cancelled":"ended";await tx.update(schema.featuredPlacements).set({state,endedAt:new Date(),endReason:"removed_by_editor",version:row.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.featuredPlacements.id,id));await audit(req,actor,"featured.removed",{type:"featured_placement",id},row,{state},tx);});await revalidateSite(["featured","home","topics","research"]);
}

export async function featuredOverview(u:AuthUser,slotKey?:string){
 const taxonomy=await taxonomySnapshot();
 const slots=await availableSlots(taxonomy);if(slotKey&&!slots.some(s=>s.key===slotKey))throw notFound("Featured slot not found.");
 const now=new Date(),cutoff=new Date(Date.now()-30*86400000),rows=await db.select({placement:schema.featuredPlacements,post:schema.posts}).from(schema.featuredPlacements).leftJoin(schema.posts,eq(schema.posts.id,schema.featuredPlacements.postId)).orderBy(desc(schema.featuredPlacements.startsAt));
 const extras=await loadExtras(extraRefs(rows.map(r=>r.placement)));
 const publicSlots=await featuredContent(),publicBySlug=new Map(allArticles().map(a=>[a.slug,toSummary(a)]));
 return {slots:slots.filter(s=>!slotKey||s.key===slotKey).map(slot=>({...slot,positions:Array.from({length:slot.positions},(_,i)=>{
   const list=rows.filter(r=>slot.kinds.includes(r.post?featuredKind(r.post):r.placement.itemKind as ExtraKind)&&r.placement.slotKey===slot.key&&r.placement.position===i+1&&(open(r.placement)||r.placement.endedAt&&r.placement.endedAt>=cutoff));
   const current=list.find(r=>open(r.placement)&&r.placement.startsAt<=now&&validRow(r.placement,r.post??undefined,slot,now,taxonomy,extras));
   const next=list.filter(r=>open(r.placement)&&r.placement.startsAt>now&&validRow(r.placement,r.post??undefined,slot,now,taxonomy,extras)).sort((a,b)=>a.placement.startsAt.getTime()-b.placement.startsAt.getTime())[0];
   return {position:i+1,state:current?phase(current.placement,now):"fallback",current:current?present(current):null,next:next?present(next):null,fallback:publicSlots.positions[slot.key]?.[i]||null,history:list.map(present)};
 })})),generatedAt:now.toISOString()};
 function present({placement:p,post}:{placement:Placement;post:Post|null}){
  if(!post){const extra=p.itemKind&&p.itemId?extras.get(extraKey(p.itemKind,p.itemId)):undefined;return {...p,state:phase(p,now),title:extra?.title||"Unavailable item",image:extra?.image||null,href:extra?.href||null,contentStatus:extra?"published":"unavailable",editable:true};}
  const family=featuredKind(post)==="research"?"research":featuredKind(post)==="report"?"reports":"articles";
  const visible=post.status==="published"||isSuperAdmin(u)||post.status!=="removed_ban"&&!u.permissions.has("research.review")&&u.permissions.has(`${family}.view_all` as Permission);
  return {...p,state:phase(p,now),title:visible?post.live?.title||post.title:"Unavailable publication",image:post.status==="published"?publicBySlug.get(post.slug)?.image||null:null,href:post.status==="published"?publicPath(post):null,contentStatus:post.status,editable:canSelect(u,post)};
 }
}

/** Derive visible items at request time as well as on cron, so a late job never exposes private work. */
export async function featuredContent(keys?:string[],excluded:string[]=[]){
 await ensureLive();const taxonomy=await taxonomySnapshot();const now=new Date(),slots=featuredSlots(taxonomy.topics(),taxonomy.publicData().reportCategories).filter(s=>!keys||keys.includes(s.key));
 const [placements,posts]=await Promise.all([db.select().from(schema.featuredPlacements).where(isNull(schema.featuredPlacements.endedAt)).orderBy(desc(schema.featuredPlacements.startsAt),desc(schema.featuredPlacements.createdAt)),db.select().from(schema.posts)]);
 const byId=new Map(posts.map(p=>[p.id,p])),bySlug=new Map(posts.map(p=>[p.slug,p])),extras=await loadExtras(extraRefs(placements));
 const researchIds=new Set((await db.select({id:schema.submissions.publishedPostId}).from(schema.submissions).where(eq(schema.submissions.status,"published"))).map(s=>s.id));
 const publicArticles=allArticles().filter(a=>{const p=bySlug.get(a.slug);return !p?.retraction&&isCurrentPublicArticle(a,p,now.getTime())&&(!p||featuredKind(p)!=="research"||researchIds.has(p.id));});
 const publicBySlug=new Map(publicArticles.map(a=>[a.slug,toSummary(a)])),out:Record<string,ArticleSummary[]>={},positions:Record<string,(ArticleSummary|null)[]>={},homeUsed=new Set(excluded.map(slug=>{const item=publicBySlug.get(slug);return item?homeStoryKey(item):'slug:'+slug;}));
 for(const slot of slots){
  const home=slot.page==="Home",keyOf=home?homeStoryKey:(a:Pick<ArticleSummary,'slug'>)=>a.slug;
  const mayRepeat=(article:ArticleSummary)=>!home||article.provenance.source!=='pakstrategic-archive';
  const used=new Set(home?homeUsed:excluded),items:ArticleSummary[]=[],chosenByPosition=new Map<number,ArticleSummary>();
  for(let position=1;position<=slot.positions;position++){
    const placement=placements.find(r=>r.slotKey===slot.key&&r.position===position&&r.startsAt<=now&&open(r)&&validRow(r,r.postId?byId.get(r.postId):undefined,slot,now,taxonomy,extras));
    const post=placement?.postId?byId.get(placement.postId):undefined,extra=placement?.itemKind&&placement.itemId?extras.get(extraKey(placement.itemKind,placement.itemId)):undefined,chosen=extra?extraSummary(extra):post?publicBySlug.get(post.slug):undefined;
    if(chosen)chosenByPosition.set(position,chosen);
  }
  const reserved=new Set([...chosenByPosition.values()].map(keyOf));
  const fallback=publicArticles.filter(a=>{const p=bySlug.get(a.slug);return p&&matches(slot,p,taxonomy)&&(slot.key!=="home_hero_lead"&&slot.key!=="home_top_stories"||featuredKind(p)==="article");});
  const placed:(ArticleSummary|null)[]=[];
  for(let position=1;position<=slot.positions;position++){
    const chosen=chosenByPosition.get(position);
    const free=fallback.filter(a=>!reserved.has(keyOf(a))&&!items.some(i=>keyOf(i)===keyOf(a)));
    const selected=chosen&&!items.some(i=>keyOf(i)===keyOf(chosen))&&(mayRepeat(chosen)||!used.has(keyOf(chosen)))?chosen:undefined;
    const candidate=selected??free.find(a=>!used.has(keyOf(a)))??(slot.key!=="home_top_stories"?free.find(mayRepeat):undefined);
    const summary=candidate?(publicBySlug.get(candidate.slug)??candidate):null;placed.push(summary);
    if(summary){const key=keyOf(summary);items.push(summary);used.add(key);if(home)homeUsed.add(key);}
  }out[slot.key]=items;positions[slot.key]=placed;
 }return {slots:out,positions,generatedAt:now.toISOString()};
}
