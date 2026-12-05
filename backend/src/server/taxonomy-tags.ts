import {createHash} from 'node:crypto';
import {db,schema} from '@/db/client';
import type {TaxonomyReader} from './taxonomy';
export const tagKey=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
export const tagName=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/g,' ');
const virtualId=(key:string)=>{const h=createHash('sha256').update('psf-tag\0'+key).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
export type TagIdentity={id:string;key:string;name:string;version:number;stored:boolean};
export async function tagSnapshot(executor:TaxonomyReader=db){
 const [rows,aliases]=await Promise.all([executor.select().from(schema.taxonomyTags),executor.select().from(schema.taxonomyTagAliases)]);
 const byId=new Map(rows.map(r=>[r.id,r])),byKey=new Map(aliases.map(a=>[a.key,a.tagId]));
 function canonical(id:string):TagIdentity|null{const visited=new Set<string>();while(!visited.has(id)){visited.add(id);const r=byId.get(id);if(!r||r.deletedAt)return null;if(!r.mergedIntoId)return{id:r.id,key:r.key,name:r.name,version:r.version,stored:true};id=r.mergedIntoId;}return null;}
 function resolve(value:string):TagIdentity|null{const key=tagKey(value);if(!key)return null;const id=byKey.get(key);return id?canonical(id):{id:virtualId(key),key,name:tagName(value),version:0,stored:false};}
 function project(values:unknown):string[]{if(!Array.isArray(values))return[];const found=new Map<string,string>();for(const v of values){if(typeof v!=='string')continue;const r=resolve(v);if(r&&!found.has(r.id))found.set(r.id,r.name);}return[...found.values()];}
 return {rows,aliases,byId,byKey,canonical,resolve,project};
}
export type TagSnapshot=Awaited<ReturnType<typeof tagSnapshot>>;
export type TagUsage=TagIdentity&{contentCount:number;publishedCount:number;createdAt:Date|null};
/** The inventory includes new free-form tags without performing writes during a read. */
export async function tagUsage(t:TagSnapshot,executor:TaxonomyReader=db):Promise<TagUsage[]>{
 const [posts,subs,versions]=await Promise.all([
  executor.select({id:schema.posts.id,tags:schema.posts.tags,live:schema.posts.live,status:schema.posts.status,createdAt:schema.posts.createdAt}).from(schema.posts),
  executor.select({id:schema.submissions.id,keywords:schema.submissions.keywords,postId:schema.submissions.publishedPostId,createdAt:schema.submissions.createdAt}).from(schema.submissions),
  executor.select({id:schema.submissionVersions.submissionId,metadata:schema.submissionVersions.metadata}).from(schema.submissionVersions),
 ]);
 const items=new Map<string,{tag:TagIdentity;refs:Set<string>;published:Set<string>;first:Date|null}>();
 for(const row of t.rows){const tag=t.canonical(row.id);if(tag?.id===row.id)items.set(tag.id,{tag,refs:new Set(),published:new Set(),first:row.createdAt});}
 function add(values:unknown,key:string,published=false,at:Date|null=null){if(!Array.isArray(values))return;for(const value of values){if(typeof value!=='string')continue;const tag=t.resolve(value);if(!tag)continue;let item=items.get(tag.id);if(!item){item={tag,refs:new Set(),published:new Set(),first:null};items.set(tag.id,item);}item.refs.add(key);if(at&&(!item.first||at<item.first))item.first=at;if(published)item.published.add(key);}}
 for(const p of posts){add(p.tags,'post:'+p.id,false,p.createdAt);add(p.live?.tags||p.tags,'post:'+p.id,p.status==='published',p.createdAt);}
 const subKeys=new Map(subs.map(s=>[s.id,s.postId?'post:'+s.postId:'submission:'+s.id]));
 for(const s of subs)add(s.keywords,subKeys.get(s.id)!,false,s.createdAt);
 for(const v of versions)add(v.metadata?.keywords,subKeys.get(v.id)||'submission:'+v.id);
 return [...items.values()].map(r=>({...r.tag,contentCount:r.refs.size,publishedCount:r.published.size,createdAt:r.first}));
}
