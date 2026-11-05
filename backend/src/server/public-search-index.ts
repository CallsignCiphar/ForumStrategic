import {and,eq,sql} from 'drizzle-orm';
import type {PublicBrowseItem} from '@psf/contracts';
import {db,schema} from '@/db/client';
import {toSummary,slugify} from '@/lib/content';
import {tokenize,searchIndexText} from '@/lib/search';
import {currentPublicArticles} from './public-visibility';
import {taxonomySnapshot} from './taxonomy';
import {tagSnapshot,tagKey} from './taxonomy-tags';
import {newsroomPublic,newsroomVisible} from './newsroom';
import {plainSummary} from './public-browse';
import {publicAuthor} from './public-profiles';
import {HttpError} from './http';

type Document=typeof schema.publicSearchDocuments.$inferInsert;
const blank={summary:'',meta:'',body:'',topic:'',subtopic:'',label:'',authors:[] as string[],institutions:[] as string[],tags:[] as string[],countries:[] as {code:string;name:string}[]};

/** Rebuild only from public projections. Mutable working manuscripts never enter this table. */
async function documents():Promise<Document[]>{
 const now=new Date();
 const [articles,posts,taxonomy,tags,geo,news,people]=await Promise.all([
  currentPublicArticles(),db.select({id:schema.posts.id,slug:schema.posts.slug}).from(schema.posts),taxonomySnapshot(),tagSnapshot(),
  db.select({link:schema.contentLocations,code:schema.locations.countryCode,name:schema.locations.countryName}).from(schema.contentLocations).innerJoin(schema.locations,eq(schema.locations.id,schema.contentLocations.locationId)).where(and(eq(schema.contentLocations.confirmed,true),eq(schema.locations.active,true))),
  db.select().from(schema.newsroomPosts).where(newsroomVisible(now)),
  db.select({slug:schema.profiles.slug,status:schema.users.status,isPublic:schema.profiles.isPublic,listed:schema.profiles.publicListingApproved}).from(schema.profiles).innerJoin(schema.users,eq(schema.users.id,schema.profiles.userId)),
 ]);
 const ids=new Map(posts.map(p=>[p.slug,p.id])),countries=new Map<string,{code:string;name:string}[]>(),out:Document[]=[],authors=new Map<string,{name:string;count:number}>();
 for(const g of geo){if(!g.code||!g.name)continue;const key=g.link.contentKind+':'+g.link.contentSlug,values=countries.get(key)||[];if(!values.some(c=>c.code===g.code))values.push({code:g.code,name:g.name});countries.set(key,values);}
 for(const a of articles){
  const kind=a.publicationKind||(a.format==='Report'?'report':'article'),key=kind+':'+a.slug,summary=toSummary(a),publication=a.publication,label=kind==='article'?taxonomy.labelName(publication?.type||a.format):publication?.type||a.format;
  const byline=publication?.authors.length?publication.authors.map(p=>({name:p.name,slug:p.profileSlug||slugify(p.name)})):[a.author];
  const item:PublicBrowseItem={kind,article:summary,...kind==='research'?{research:{...summary,researchType:label,abstract:publication?.abstract||a.summary,receivedAt:publication?.receivedAt||null,acceptedAt:publication?.acceptedAt||null,reviewerCount:publication?.reviewerCount||0}}:{}};
  const category=publication?.category?taxonomy.canonical(publication.category.id):undefined;
  out.push({...blank,key,kind,slug:a.slug,contentId:ids.get(a.slug),title:a.title,summary:[a.summary,publication?.abstract||''].join(' '),meta:[...a.tags,a.topic.name,a.topic.subtopic?.name||'',label,...byline.map(p=>p.name)].join(' '),body:a.bodyText,topic:a.topic.slug,subtopic:a.topic.subtopic?.slug||'',label,categoryId:category?.id,categoryParentId:category?.parentId,publishedAt:new Date(a.publishedAt),authors:byline.map(p=>p.name),institutions:[...new Set(publication?.authors.flatMap(p=>p.institution?[p.institution]:[])||[])],tags:tags.project(a.tags).map(tagKey),countries:countries.get(key)||[],payload:item});
  for(const p of byline){const old=authors.get(p.slug);authors.set(p.slug,{name:p.name,count:(old?.count||0)+1});}
 }
 for(const n of await newsroomPublic(news,now)){
  const summary=plainSummary(n.summary),key='newsroom:'+n.slug;
  out.push({...blank,key,kind:'newsroom',slug:n.slug,contentId:n.id,title:n.headline,summary,meta:[n.topic?.name||'',n.locationDetails?.countryName||'','PSF Newsroom'].join(' '),topic:n.topic?.slug||'',label:'News update',publishedAt:new Date(n.publishedAt),authors:['PSF Newsroom'],countries:n.locationDetails?.countryCode?[{code:n.locationDetails.countryCode,name:n.locationDetails.countryName}]:[],payload:{kind:'newsroom',newsroom:n,summaryText:summary}});
 }
 const registered=new Map(people.map(p=>[p.slug,p]));
 for(const p of people)if(p.status==='active'&&p.isPublic&&p.listed&&!authors.has(p.slug))authors.set(p.slug,{name:'',count:0});
 for(const [slug,a] of authors){
  if(registered.get(slug)?.status==='banned')continue;
  let title=a.name,description=`${a.count} published contribution${a.count===1?'':'s'}`;
  if(registered.has(slug)){
   try{const profile=await publicAuthor(slug,new URLSearchParams());title=profile.name;description=[profile.title,profile.affiliation].filter(Boolean).join(' · ')||`${profile.counts.all} published contributions`;}catch(error){if(error instanceof HttpError&&[404,410].includes(error.status))continue;throw error;}
  }
  out.push({...blank,key:'author:'+slug,kind:'author',slug,title,summary:description,payload:{key:'author:'+slug,title,href:'/authors/'+slug,description}});
 }
 for(const t of taxonomy.topics())for(const node of [t,...t.subtopics]){
  const path='/topics/'+t.slug+(node===t?'':'/'+node.slug),key='topic:'+path;out.push({...blank,key,kind:'topic',slug:path,title:node.name,summary:node.description,meta:t.name,topic:t.slug,subtopic:node===t?'':node.slug,payload:{key,title:node.name,href:path,description:node.description||t.name}});
 }
 return out.map(d=>({...d,title:searchIndexText(d.title),summary:searchIndexText(d.summary),meta:searchIndexText(d.meta),body:searchIndexText(d.body)}));
}

let pending:Promise<void>|undefined;
export async function ensurePublicSearchIndex(){
 const [state]=await db.select().from(schema.publicSearchState).where(eq(schema.publicSearchState.id,1));
 if(state&&state.indexedRevision===state.sourceRevision&&state.refreshAfter&&state.refreshAfter>new Date())return;
 pending??=rebuild().finally(()=>{pending=undefined;});
 await pending;
}
async function rebuild(){
 for(let attempt=0;attempt<4;attempt++){
  const [before]=await db.select().from(schema.publicSearchState).where(eq(schema.publicSearchState.id,1));
  if(!before)throw new HttpError(503,'search_unavailable','Search is temporarily unavailable. Please try again.');
  if(before.indexedRevision===before.sourceRevision&&before.refreshAfter&&before.refreshAfter>new Date())return;
  const rows=await documents(),terms=new Set<string>();
  // Original words, not stems, make misspelling suggestions readable and prefix-aware.
  for(const d of rows)for(const word of (d.title+' '+d.summary+' '+d.meta+' '+d.body).split(/[^\p{L}\p{N}]+/u))if(word.length>=3&&word.length<=60)terms.add(word);
  const saved=await db.transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(7195060)`);
   const [current]=await tx.select().from(schema.publicSearchState).where(eq(schema.publicSearchState.id,1)).for('update');
   if(current.sourceRevision!==before.sourceRevision)return false;
   if(current.indexedRevision===current.sourceRevision&&current.refreshAfter&&current.refreshAfter>new Date())return true;
   await tx.delete(schema.publicSearchDocuments);await tx.delete(schema.publicSearchTerms);
   for(let i=0;i<rows.length;i+=100)await tx.insert(schema.publicSearchDocuments).values(rows.slice(i,i+100));
   const words=[...terms];for(let i=0;i<words.length;i+=1000)await tx.insert(schema.publicSearchTerms).values(words.slice(i,i+1000).map(term=>({term})));
   const next=(await tx.execute<{at:Date}>(sql`select least(now()+interval '5 minutes',coalesce((select min(published_at) from posts where status='published' and published_at>now()),now()+interval '5 minutes'),coalesce((select min(published_at) from newsroom_posts where status='published' and published_at>now()),now()+interval '5 minutes')) as at`)).rows[0].at;
   await tx.update(schema.publicSearchState).set({indexedRevision:current.sourceRevision,indexedAt:new Date(),refreshAfter:new Date(next)}).where(eq(schema.publicSearchState.id,1));
   return true;
  });
  if(saved)return;
 }
 throw new HttpError(503,'search_updating','Search is updating. Please try again shortly.');
}

/** Compile bounded, alphanumeric terms as parameters; never interpolate raw tsquery syntax. */
export async function searchExpression(query:string){
 const terms=tokenize(query),exact=terms.map(t=>t+':*').join(' & ');
 if(!exact)return {terms,expression:'',expandedTerms:[] as string[]};
 const hit=await db.execute(sql`select 1 from public_search_documents where vector@@to_tsquery('english',${exact}) limit 1`);
 if(hit.rows.length)return {terms,expression:exact,expandedTerms:[] as string[]};
 const expandedTerms:string[]=[],parts:string[]=[];
 for(const term of terms){
  const prefix=await db.execute(sql`select 1 from public_search_terms where term like ${term+'%'} limit 1`);
  if(prefix.rows.length||term.length<4){parts.push(term+':*');continue;}
  const distance=Math.min(2,Math.floor(term.length/4));
  const choices=(await db.execute<{term:string}>(sql`select term from public_search_terms where term % ${term} and abs(length(term)-${term.length})<=${distance} and similarity(term,${term})>=0.35 order by similarity(term,${term}) desc,term limit 12`)).rows.map(r=>r.term).filter(word=>editDistance(term,word)<=distance).slice(0,3);
  expandedTerms.push(...choices);parts.push('('+[term,...choices].map(t=>t+':*').join(' | ')+')');
 }
 return {terms,expression:parts.join(' & '),expandedTerms:[...new Set(expandedTerms)]};
}

/** Bounded word lengths and a small candidate set keep typo expansion predictable. */
function editDistance(a:string,b:string){
 let previous=Array.from({length:b.length+1},(_,i)=>i),before=previous;
 for(let i=1;i<=a.length;i++){const current=[i];for(let j=1;j<=b.length;j++){current[j]=Math.min(current[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])current[j]=Math.min(current[j],before[j-2]+1);}before=previous;previous=current;}
 return previous[b.length];
}
