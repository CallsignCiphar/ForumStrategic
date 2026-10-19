import {isDeepStrictEqual} from 'node:util';
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { and, asc, desc, eq, inArray, lte } from "drizzle-orm";
import type { Image } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { apiUrl } from "@/lib/site";
import {conflict} from "./http";
import type { PreparedImage } from "./image-processing";
import type {RichNode} from "@/lib/richtext";

/** Persistent upload folder (production: a Coolify volume mounted at /app/media). */
export const MEDIA_DIR = path.resolve(/* turbopackIgnore: true */ process.env.MEDIA_DIR || path.join(process.cwd(), "..", "media"));
export type MediaRow = typeof schema.media.$inferSelect & {replayed?:boolean};
export const mediaUrl = (m: Pick<MediaRow, "storageKey"> & {version?:number}) => apiUrl(`/media/uploads/${m.storageKey}?v=${m.version||1}`);
export const toImage = (m: MediaRow): Image => ({ url: mediaUrl(m), width: m.width, height: m.height, alt: m.alt, caption: m.caption, credit: m.credit || undefined, focalPoint:m.processing.edits?.focalPoint });

export type MediaRef={id:string;version?:number};
type Reader=Pick<typeof db,'select'|'selectDistinctOn'>;
/** Every revision uses immutable bytes. A public alias without a version resolves to the latest. */
export async function mediaVersion(id:string,version?:number,reader:Pick<typeof db,'select'>=db){
 const [m]=await reader.select().from(schema.media).where(eq(schema.media.id,id));if(!m)return null;
 if(version===undefined||version===m.version)return m;
 const [v]=await reader.select().from(schema.mediaVersions).where(and(eq(schema.mediaVersions.mediaId,id),eq(schema.mediaVersions.version,version)));
 return v?{...m,...v,id:m.id,storageKey:m.storageKey}:null;
}
export async function versionsAt(ids:string[],at:Date,reader:Reader=db){
 if(!ids.length)return new Map<string,number>();
 const rows=await reader.selectDistinctOn([schema.mediaVersions.mediaId],{id:schema.mediaVersions.mediaId,version:schema.mediaVersions.version}).from(schema.mediaVersions).where(and(inArray(schema.mediaVersions.mediaId,[...new Set(ids)]),lte(schema.mediaVersions.createdAt,at))).orderBy(schema.mediaVersions.mediaId,desc(schema.mediaVersions.version));
 const result=new Map(rows.map(r=>[r.id,r.version])),missing=ids.filter(id=>!result.has(id));
 // For records predating media history, version 1 is the retained baseline; never substitute a later replacement.
 if(missing.length){const baseline=await reader.select().from(schema.mediaVersions).where(and(inArray(schema.mediaVersions.mediaId,missing),eq(schema.mediaVersions.version,1)));for(const row of baseline)result.set(row.mediaId,1);}
 return result;
}
/** Never send user-supplied image URLs to a reviewer/editor browser. Freeze historical views to their saved bytes. */
export async function presentImageDocument<T>(value:T,at?:Date,reader:Reader=db,pin=false):Promise<T>{
 if(!value||typeof value!=='object')return value;
 const doc=structuredClone(value) as unknown as RichNode,ids:string[]=[];
 const collect=(n:RichNode)=>{if(n.type==='image'&&typeof n.attrs?.mediaId==='string')ids.push(n.attrs.mediaId);n.content?.forEach(collect);};collect(doc);
 const versions=at?await versionsAt(ids,at,reader):new Map<string,number>();
 const walk=(n:RichNode)=>{if(n.type==='image'&&typeof n.attrs?.mediaId==='string'){const id=n.attrs.mediaId,explicit=Number(n.attrs.mediaVersion),version=Number.isSafeInteger(explicit)&&explicit>0?explicit:versions.get(id);n.attrs={...n.attrs,...pin&&version?{mediaVersion:version}:{},src:`/api/v1/me/media/${id}/file${version?'?version='+version:''}`};}n.content?.forEach(walk);};walk(doc);return doc as T;
}
/** Restore retains the selected revision even when the shared library changes later. */
export async function pinImageDocument<T>(value:T,at:Date,reader:Reader=db){return presentImageDocument(value,at,reader,true);}
export async function pinDetailsImages<T extends Record<string,unknown>>(details:T,at:Date,reader:Reader=db):Promise<T>{
 const result={...details} as Record<string,unknown>,keys=['card','cover','hero','share'];
 const versions=await versionsAt(keys.flatMap(key=>typeof result[key+'ImageId']==='string'?[result[key+'ImageId'] as string]:[]),at,reader);
 for(const key of keys){const id=result[key+'ImageId'];if(typeof id==='string'&&!result[key+'ImageVersion']&&versions.has(id))result[key+'ImageVersion']=versions.get(id);}
 return result as T;
}
/** Load current or explicitly pinned media into the public block renderer. */
export async function mediaLookup(refs:(string|MediaRef)[], options:{privateUrls?:boolean;reader?:Pick<typeof db,"select">}={}):Promise<(id:string,version?:number)=>Image|null>{
 const reader=options.reader||db;
 const requested=refs.map(r=>typeof r==='string'?{id:r}:r),ids=[...new Set(requested.map(r=>r.id))].filter(Boolean);
 const rows=ids.length?await reader.select().from(schema.media).where(inArray(schema.media.id,ids)):[];
 const map=new Map<string,Image>();
 const add=(r:MediaRow,key:string)=>{if(r.isPublic||options.privateUrls)map.set(key,{...toImage(r),...!r.isPublic?{url:`/api/v1/me/media/${r.id}/file?version=${r.version}`}:{}});};
 rows.forEach(r=>{add(r,r.id);add(r,r.id+':'+r.version);});
 const pinned=requested.filter(r=>r.version&&rows.some(m=>m.id===r.id&&m.version!==r.version));
 if(pinned.length){const versions=await reader.select().from(schema.mediaVersions).where(and(inArray(schema.mediaVersions.mediaId,pinned.map(r=>r.id)),inArray(schema.mediaVersions.version,pinned.map(r=>r.version!))));for(const v of versions){const parent=rows.find(r=>r.id===v.mediaId);if(parent&&(parent.isPublic||options.privateUrls)){const historical={...parent,...v,id:parent.id,...!parent.isPublic?{isPublic:false}:{}};if(!v.isPublic&&!options.privateUrls&&parent.isPublic){const [published]=await reader.select().from(schema.mediaVersions).where(and(eq(schema.mediaVersions.mediaId,parent.id),eq(schema.mediaVersions.sha256,v.sha256),eq(schema.mediaVersions.isPublic,true))).orderBy(asc(schema.mediaVersions.version)).limit(1);if(published)map.set(parent.id+':'+v.version,{...toImage(historical),url:mediaUrl({...parent,version:published.version})});}else add(historical,parent.id+':'+v.version);}}}
 return(id,version)=>map.get(version?id+':'+version:id)??null;
}
export async function storePreparedImage(file:File,prepared:PreparedImage,uploadedBy:string,meta:{alt:string;caption?:string;credit?:string},options:{id?:string;private?:boolean;purpose?:string;executor?:Pick<typeof db,'select'|'insert'>}={}):Promise<MediaRow>{
 const executor=options.executor||db,sha256=createHash('sha256').update(prepared.bytes).digest('hex');
 if(options.id){const [prior]=await executor.select().from(schema.media).where(eq(schema.media.id,options.id));if(prior){if(prior.uploadedBy!==uploadedBy||prior.sha256!==sha256||prior.isPublic===!!options.private||prior.purpose!==(options.purpose||'content')||prior.originalName!==(file.name.slice(0,200)||'image')||prior.alt!==meta.alt||prior.caption!==(meta.caption||'')||prior.credit!==(meta.credit||'')||prior.processing.kind!==prepared.kind||!isDeepStrictEqual(prior.processing.edits||{},prepared.edits))throw conflict('This upload request was already used with different information. Choose the image again to start a new request.');return {...prior,replayed:true};}}
 const now=new Date(),storageKey=`${options.private?'private/':''}${now.getUTCFullYear()}/${String(now.getUTCMonth()+1).padStart(2,'0')}/${randomUUID()}.${prepared.extension}`,full=path.join(MEDIA_DIR,storageKey);
 await fs.mkdir(path.dirname(full),{recursive:true});await fs.writeFile(full,prepared.bytes,{flag:'wx'});
 try{const [row]=await executor.insert(schema.media).values({id:options.id,storageKey,fileKey:storageKey,isPublic:!options.private,purpose:options.purpose||'content',originalName:file.name.slice(0,200)||'image',mime:prepared.mime,bytes:prepared.bytes.length,width:prepared.width,height:prepared.height,sha256,uploadedBy,updatedBy:uploadedBy,alt:meta.alt,caption:meta.caption||'',credit:meta.credit||'',processing:{kind:prepared.kind,sourceWidth:prepared.sourceWidth,sourceHeight:prepared.sourceHeight,edits:prepared.edits}}).returning();return row;}catch(e){await fs.unlink(full).catch(()=>{});throw e;}
}
/** Call only after the transaction has settled. Never removes a committed asset on response failure. */
export async function removeUncommittedImage(row:MediaRow|undefined){if(!row)return;const [exists]=await db.select({id:schema.media.id}).from(schema.media).where(eq(schema.media.id,row.id));if(!exists)await fs.unlink(path.join(MEDIA_DIR,row.fileKey)).catch(()=>{});}
export async function mediaFileKeys(id:string,reader:Pick<typeof db,'select'>=db){const rows=await reader.select({key:schema.mediaVersions.fileKey}).from(schema.mediaVersions).where(eq(schema.mediaVersions.mediaId,id));return [...new Set(rows.map(r=>r.key))];}
