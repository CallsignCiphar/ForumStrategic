import {researchEnabledSql} from './research-module';
import {sql,type SQL} from 'drizzle-orm';
import type {PublicBrowseFeed,PublicBrowseItem,PublicSearchFeed,SearchOverlay,SearchSuggestion} from '@psf/contracts';
import {db} from '@/db/client';
import {intParam} from '@/lib/http';
import {browseQuery} from './public-browse-query';
import {ensurePublicSearchIndex,searchExpression} from './public-search-index';
import {HttpError} from './http';

// The revision check below covers every source table. These direct checks also protect
// removals and future publication dates within a query's database snapshot.
const visible=sql`(d.kind<>'research' or (${researchEnabledSql()})) and (d.published_at is null or d.published_at<=now()) and (
 d.kind in('author','topic') or d.content_id is null or
 (d.kind='newsroom' and exists(select 1 from newsroom_posts n where n.id=d.content_id and n.status='published' and n.active=true and n.deleted_at is null and n.purged_at is null and n.published_at<=now() and not exists(select 1 from users u where u.id=n.created_by and u.status='banned'))) or
 (d.kind in('article','report','research') and exists(select 1 from posts p where p.id=d.content_id and p.status='published' and p.active=true and p.deleted_at is null and p.purged_at is null and (p.published_at is null or p.published_at<=now()) and not exists(select 1 from submissions s where s.published_post_id=p.id and s.type in ('Research paper','Policy brief','Emerging Scholars') and s.status<>'published'))))`;
const ready=sql`exists(select 1 from public_search_state where id=1 and source_revision=indexed_revision and refresh_after>now())`;
const label:Record<string,string>={article:'Articles',report:'Reports',research:'Research',newsroom:'Newsroom',author:'Authors',topic:'Topics'};
const order=['article','report','research','newsroom','author','topic'];
function suggestion(item:PublicBrowseItem|SearchSuggestion):SearchSuggestion{
 if(!('kind'in item))return item;
 if(item.kind==='newsroom'){const n=item.newsroom;return {key:'newsroom:'+n.slug,href:'/newsroom/'+n.slug,title:n.headline,description:'PSF Newsroom',label:'Newsroom',image:n.image,publishedAt:n.publishedAt};}
 const a=item.article;return {key:item.kind+':'+a.slug,href:'/'+(item.kind==='article'?'articles':item.kind==='report'?'reports':'research')+'/'+a.slug,title:a.title,description:(a.publicationAuthors?.length?a.publicationAuthors.map(p=>p.name):[a.author.name]).join(', '),label:a.publicationLabel||a.format,image:a.image,publishedAt:a.publishedAt};
}

export async function publicSearch(p:URLSearchParams,options:{includeNewsroom?:boolean;overlay?:boolean}={}):Promise<PublicSearchFeed|SearchOverlay>{
 const q=await browseQuery(p,true),query=(p.get('q')||'').trim(),size=intParam(p.get('pageSize'),12,1,50),requestedPage=intParam(p.get('page'),1,1,10000);
 for(let attempt=0;attempt<3;attempt++){
  await ensurePublicSearchIndex();
  const {terms,expression,expandedTerms}=await searchExpression(query),match=!query?sql`true`:!expression?sql`false`:sql`d.vector@@to_tsquery('english',${expression})`;
  const score=expression&&(options.overlay||q.sort==='relevance')?sql`ts_rank(array[0.2,0.2,0.4,1.0]::real[],d.vector,to_tsquery('english',${expression}),32)` : sql`0`;
  if(options.overlay){
   const result=await executeSearch<{kind:string;total:string;payload:PublicBrowseItem|SearchSuggestion}>(sql`with ranked as (
    select d.kind,d.payload,count(*) over(partition by d.kind) as total,row_number() over(partition by d.kind order by ${score} desc,d.published_at desc nulls last,d.key) as position
    from public_search_documents d where ${ready} and ${visible} and ${match}
   ) select kind,total,payload from ranked where position<=4 order by kind,position`);
   if(!await indexStillCurrent())continue;
   const groups=order.flatMap(kind=>{const rows=result.rows.filter(r=>r.kind===kind);return rows.length?[{kind:kind as SearchOverlay['groups'][number]['kind'],label:label[kind],total:Number(rows[0].total),items:rows.map(r=>suggestion(r.payload))}]:[];});
   return {query,total:groups.reduce((n,g)=>n+g.total,0),publicationTotal:groups.filter(g=>!['author','topic'].includes(g.kind)).reduce((n,g)=>n+g.total,0),groups,...expandedTerms.length?{expandedTerms}:{}};
  }
  const conditions:SQL[]=[sql`true`];
  const any=(clauses:SQL[])=>sql`(${sql.join(clauses,sql` or `)})`;
  if(q.kinds.length)conditions.push(any(q.kinds.map(v=>sql`m.kind=${v}`)));
  if(q.types.length)conditions.push(any(q.types.map(v=>sql`m.label=${v}`)));
  if(q.topics.length)conditions.push(any(q.topics.map(v=>sql`m.topic=${v}`)));
  if(q.subtopics.length)conditions.push(any(q.subtopics.map(v=>sql`m.subtopic=${v}`)));
  if(q.targets.length)conditions.push(any(q.targets.map(t=>sql`m.category_id=${t.id}::uuid or m.category_parent_id=${t.id}::uuid`)));
  if(q.rawTag)conditions.push(q.tag?sql`${q.tag.key}=any(m.tags)`:sql`false`);
  if(q.authors.length)conditions.push(any(q.authors.map(v=>sql`exists(select 1 from unnest(m.authors) a where lower(a)=lower(${v}))`)));
  if(q.institutions.length)conditions.push(any(q.institutions.map(v=>sql`exists(select 1 from unnest(m.institutions) a where lower(a)=lower(${v}))`)));
  if(q.countries.length)conditions.push(any(q.countries.map(v=>sql`m.countries @> ${JSON.stringify([{code:v}])}::jsonb`)));
  if(q.years.length)conditions.push(any(q.years.map(v=>sql`extract(year from m.published_at at time zone 'Asia/Karachi')::int=${v}`)));
  if(q.from!==null)conditions.push(sql`m.published_at>=${new Date(q.from)}`);
  if(q.to!==null)conditions.push(sql`m.published_at<${new Date(q.to)}`);
  const reads=q.sort==='most-read'?sql`coalesce((select sum(reads) from item_read_counts where item_id=d.content_id),0)`:sql`0`;
  const sorting=q.sort==='most-read'?sql`reads desc,` : q.sort==='relevance'&&query?sql`score desc,`:sql``;
  const dateOrder=q.sort==='oldest'?sql`published_at asc nulls last`:sql`published_at desc nulls last`;
  const result=await executeSearch<{data:PublicBrowseFeed&{topicKeys:{topic:string;subtopic:string}[]}}>(sql`
   with matches as materialized(
    select d.key,d.kind,d.published_at,d.label,d.topic,d.subtopic,d.category_id,d.category_parent_id,d.authors,d.institutions,d.countries,d.tags,${score} as score,${reads} as reads
    from public_search_documents d where ${ready} and ${visible} and ${match} and d.kind in('article','report','research'${options.includeNewsroom===false?sql``:sql`,'newsroom'`})
   ), filtered as materialized(select * from matches m where ${sql.join(conditions,sql` and `)}),
   stats as(select count(*) as total,greatest(1,ceil(count(*)::numeric/${size}))::int as pages from filtered),
   page as(select least(${requestedPage},pages)::int as value from stats),
   chosen as(select key,row_number() over(order by ${sorting} ${dateOrder},key) as position from filtered order by ${sorting} ${dateOrder},key limit ${size} offset (select (value-1)*${size} from page))
   select json_build_object(
    'items',coalesce((select json_agg(d.payload order by c.position) from chosen c join public_search_documents d using(key)),'[]'::json),
    'total',(select total from stats),'page',(select value from page),'pageCount',(select pages from stats),'pageSize',${size}::int,
    'topicKeys',coalesce((select json_agg(t) from(select distinct topic,subtopic from matches where topic<>'') t),'[]'::json),
    'facets',json_build_object(
     'types',coalesce((select json_agg(label order by label) from(select distinct label from matches) f),'[]'::json),
     'kinds',coalesce((select json_agg(kind order by kind) from(select distinct kind from matches) f),'[]'::json),
     'years',coalesce((select json_agg(year order by year desc) from(select distinct extract(year from published_at at time zone 'Asia/Karachi')::int as year from matches) f),'[]'::json),
     'authors',coalesce((select json_agg(value order by value) from(select distinct unnest(authors) value from matches) f),'[]'::json),
     'institutions',coalesce((select json_agg(value order by value) from(select distinct unnest(institutions) value from matches) f),'[]'::json),
     'countries',coalesce((select json_agg(value order by value->>'name') from(select distinct jsonb_array_elements(countries) value from matches) f),'[]'::json)
    )) as data`);
  if(!await indexStillCurrent())continue;
  const {topicKeys,...data}=result.rows[0].data;
  data.facets.topics=q.taxonomy.topics().filter(t=>topicKeys.some(k=>k.topic===t.slug)).map(t=>({...t,subtopics:t.subtopics.filter(s=>topicKeys.some(k=>k.topic===t.slug&&k.subtopic===s.slug))}));
  return {...data,query,terms,sort:q.sort==='most-read'||q.sort==='oldest'?q.sort:q.sort==='relevance'&&query?'relevance':'newest',...expandedTerms.length?{expandedTerms}:{}};
 }
 throw new HttpError(503,'search_updating','Search is updating. Please try again shortly.');
}
async function indexStillCurrent(){return !!(await db.execute(sql`select 1 where ${ready}`)).rows.length;}

/** PostgreSQL's JIT compilation overhead dominates short interactive searches at scale.
 * Scope this setting to the read transaction; other workloads keep their defaults. */
async function executeSearch<T extends Record<string,unknown>>(statement:SQL){return db.transaction(async tx=>{await tx.execute(sql`set local jit=off`);return tx.execute<T>(statement);});}
