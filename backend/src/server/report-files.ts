import {isCurrentAuthoring,isEventReportCategory,REPORT_FILE_MAX_MB,REPORT_SUMMARY_MIN,REPORT_SUMMARY_MAX} from '../../../shared/authoring-rules';
import {requireResearchEnabled} from "./research-module";
import {docMediaRefs,docToBlocks,type RichNode} from '@/lib/richtext';
import {mediaLookup} from './media';
import {and,eq,isNull,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {PublicationRecord} from '@psf/contracts';
import type {Post} from './publication-snapshots';
import {bad,notFound} from './http';
import {isSuperAdmin} from './publication-authors';
import {assertPublicationAccess} from './publication-access';
import type {AuthUser} from './session';
type Reader=Pick<typeof db,'select'>;
export async function replacementReportFile(reader:Reader,actor:AuthUser,post:Post,id:string){
 const [file]=await reader.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,id)).for('share');
 const unchanged=post.publication?.files.some(f=>f.id===id&&f.purpose==='report');
 if(!file||file.purpose!=='report'||file.mime!=='application/pdf'||file.deletedAt||file.deleteAfter&&file.deleteAfter<=new Date()||!unchanged&&file.uploadedBy!==actor.id)throw bad('Choose a report PDF you uploaded for this publication.','details.reportFileId');
 if(file.status!=='ready'||!file.storageKey||!file.pageCount)throw bad('Wait for the report PDF to finish its security check.','details.reportFileId');
 return {id:file.id,purpose:'report',label:'Full report PDF',mime:file.mime,bytes:file.bytes,pageCount:file.pageCount};
}
/** Includes retained editions, but only for current staff with access to that report. */
export async function canReadReportEdition(u:AuthUser,id:string){
 const rows=await db.select().from(schema.posts).where(sql`(${schema.posts.publication}->'files' @> ${JSON.stringify([{id}])}::jsonb or ${schema.posts.live}->'publication'->'files' @> ${JSON.stringify([{id}])}::jsonb or exists(select 1 from post_revisions r where r.post_id=${schema.posts.id} and r.publication->'files' @> ${JSON.stringify([{id}])}::jsonb))`);
 for(const p of rows){
  if(p.purgedAt||p.status==='removed_ban'&&!isSuperAdmin(u))continue;
  if((p.publication?.kind||p.live?.publication?.kind)!=='report')continue;
  try{await assertPublicationAccess(db,u,p,'read');return true;}catch{/* Another linked record may be accessible. */}
 }
 return false;
}
/** Every request resolves the currently live edition; working copies and old PDF URLs stay private. */
export async function publicDocument(id:string,postId?:string){
 const record=sql`case when ${schema.posts.live} is not null then ${schema.posts.live}->'publication' else ${schema.posts.publication} end`;
 const rows=await db.select().from(schema.posts).where(and(eq(schema.posts.active,true),eq(schema.posts.status,'published'),isNull(schema.posts.deletedAt),isNull(schema.posts.purgedAt),sql`${schema.posts.publishedAt} <= now()`,postId?eq(schema.posts.id,postId):undefined,sql`${record}->'files' @> ${JSON.stringify([{id}])}::jsonb`));
 const [file]=rows.length?await db.select().from(schema.privateFiles).where(and(eq(schema.privateFiles.id,id),eq(schema.privateFiles.status,'ready'),isNull(schema.privateFiles.deletedAt))):[];
 if(!file||!file.storageKey||file.deleteAfter&&file.deleteAfter<=new Date()||!['report','research_manuscript','research_supplement'].includes(file.purpose))throw notFound();
 if(file.purpose!=="report")await requireResearchEnabled();
 for(const p of rows){
  const record=p.live?.publication??p.publication;
  if(file.purpose==='report'&&record?.kind!=='report'||file.purpose!=='report'&&record?.kind!=='research')continue;
  const authors=await db.select({removedAt:schema.postAuthors.removedAt}).from(schema.postAuthors).where(eq(schema.postAuthors.postId,p.id));
  if(authors.length&&authors.every(a=>a.removedAt))continue;
  return {post:p,file};
 }
 throw notFound();
}
export async function reportReadiness(record:PublicationRecord,reader:Reader){
 const words=record.abstract.trim().split(/\s+/).filter(Boolean).length,out:string[]=[];
 if(isCurrentAuthoring(record)?record.abstract.length<REPORT_SUMMARY_MIN||record.abstract.length>REPORT_SUMMARY_MAX:words<100||words>400)out.push(isCurrentAuthoring(record)?'The summary must contain 40–300 characters.':'The executive summary must contain 100–400 words.');
 if(isCurrentAuthoring(record)?record.takeaways.length>5:record.takeaways.length<3||record.takeaways.length>7)out.push(isCurrentAuthoring(record)?'Include up to five optional takeaways.':'Add 3–7 key findings.');
 if(isCurrentAuthoring(record)&&isEventReportCategory(record.category?.slug)&&(!record.eventDate||!record.eventCity?.trim()))out.push('Add the event date and city.');
 const report=record.files.find(f=>f.purpose==='report');
 const [file]=report?await reader.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,report.id)).for('share'):[];
 if(!file||file.purpose!=='report'||file.status!=='ready'||!file.storageKey||file.deletedAt||file.mime!=='application/pdf'||!file.pageCount||file.deleteAfter&&file.deleteAfter<=new Date())out.push('Choose a complete report PDF that has passed its security check.');
 if(isCurrentAuthoring(record)&&file&&file.bytes>REPORT_FILE_MAX_MB*1024*1024)out.push('Choose a report PDF no larger than 20 MB.');
 return out;
}

export async function reportFigureProblems(doc:RichNode|null,reader:Reader){
 if(!doc)return [];
 const blocks=docToBlocks(doc,await mediaLookup(docMediaRefs(doc),{privateUrls:true,reader}));
 const images=blocks.flatMap(b=>b.type==='image'?[b.image]:b.type==='gallery'?b.images:[]);
 return images.some(image=>!image.credit?.trim())?['Every report figure needs a source credit.']:[];
}
