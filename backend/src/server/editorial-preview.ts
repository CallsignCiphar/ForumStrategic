import {isCurrentAuthoring} from '../../../shared/authoring-rules';
import {previewLocations} from './public-reader-locations';
import {and,eq} from "drizzle-orm";
import {db,schema} from "@/db/client";
import type {ArticleDetail,EditorialPreview,Format} from "@psf/contracts";
import {docMediaRefs,docToBlocks,docWordCount,type RichNode} from "@/lib/richtext";
import {sanitizeBlocks} from "@/lib/sanitize";
import {paragraphsToHtml} from "@/lib/paragraphs";
import {slugify} from "@/lib/content";
import {mediaLookup} from "./media";
import {publicationRecord} from "./publication";
import {coauthorState} from "./coauthors";
import {contentFamily,canReadAll} from "./submission-access";
import {canSubmitType} from "./workflow";
import {taxonomySnapshot} from "./taxonomy";
import {lockRoleManagement} from "./role-management";
import {validateSubmissionMedia} from "./submission-document";
import {conflict,notFound} from "./http";
import type {AuthUser} from "./session";
/** Preview the saved revision with current permission checks, never a browser-supplied document. */
export async function editorialPreview(actor:AuthUser,id:string,revision:number):Promise<EditorialPreview>{
 return db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,"account.self");
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("share");
  if(!s||["deleted","removed_ban"].includes(s.status))throw notFound("This preview is unavailable.");
  const family=contentFamily(s.type),owner=s.authorId===u.id&&u.permissions.has("submission.own")&&canSubmitType(u,s.type);
  const staff=canReadAll(u,s.type)&&(family==="research"?u.permissions.has("research.see_identities"):u.permissions.has(`${family}.edit_any`));
  if(!owner&&!staff)throw notFound("This preview is unavailable.");
  if(s.editRevision!==revision)throw conflict("This manuscript changed. Save and open a new preview before submitting.");
  const [version]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,id),eq(schema.submissionVersions.version,s.currentVersion)));
  if(!version)throw notFound("This manuscript version is unavailable.");
  const doc=version.doc as RichNode|null;
  await validateSubmissionMedia(s.authorId,doc,s.details,tx,{doc,details:s.details,type:s.type},s.type);
  const coauthors=family==='research'&&!isCurrentAuthoring(s.details)?null:await coauthorState(s,tx);
  const previewSub=coauthors?{...s,details:{...s.details,coauthors:coauthors.accepted.map(({id,...author})=>({...author,userId:id}))}}:s;
  const record=await publicationRecord(tx,previewSub,{preview:true});
  const d=s.details,refs=[...docMediaRefs(doc),...(['card','cover','hero','share'] as const).flatMap(kind=>typeof d[kind+'ImageId']==='string'?[{id:d[kind+'ImageId'] as string,version:d[kind+'ImageVersion'] as number|undefined}]:[])];
  const media=await mediaLookup(refs,{privateUrls:true,reader:tx});
  const image=(kind:'card'|'cover'|'hero')=>{const id=d[kind+'ImageId'];if(typeof id!=='string')return null;const m=media(id,d[kind+'ImageVersion'] as number|undefined);return m?{...m,alt:String(d[kind+'Alt']||m.alt),...kind!=='card'?{caption:String(d[kind+'Caption']||m.caption||''),credit:String(d[kind+'Credit']||m.credit||'')}:{} }:null;};
  const blocks=sanitizeBlocks(doc?docToBlocks(doc,media,record.references):version.body.split(/\n{2,}/).filter(text=>text.trim()).map(text=>({type:'paragraph' as const,html:paragraphsToHtml(text).replace(/^<p>|<\/p>$/g,''),text})));
  const [post]=s.publishedPostId?await tx.select().from(schema.posts).where(eq(schema.posts.id,s.publishedPostId)):[];
  const date=post?.publishedAt||s.updatedAt,words=doc?docWordCount(doc):version.body.trim().split(/\s+/).filter(Boolean).length,first=record.authors[0];
  const article:ArticleDetail={slug:post?.slug||String(d.slug||slugify(s.title)||'untitled'),title:s.title,summary:s.abstract,format:(family==='reports'?'Report':family==='research'?'Analysis':s.type) as Format,topic:(await taxonomySnapshot(tx)).classification(s.areaTopic,s.areaSub),tags:s.keywords,author:{name:first?.name||'PSF',slug:first?.profileSlug||'',kind:'person'},publishedAt:date.toISOString(),modifiedAt:date.toISOString(),readingMinutes:Math.max(1,Math.round(words/230)),wordCount:words,image:image('card'),heroImage:record.kind==='report'?image('hero'):null,coverImage:image('cover')||(record.kind==='report'&&record.files.some(f=>f.purpose==='report')?{url:`/api/v1/files/${record.files.find(f=>f.purpose==='report')!.id}/cover`,width:1240,height:1754,alt:'Cover of '+s.title}:null),status:'full',provenance:{legacyUrl:'',archiveUrl:'',source:'psf'},publication:record,locations:await previewLocations(record.locationIds,tx),publicationKind:record.kind,publicationLabel:record.type,blocks,hashtags:[],seo:{title:typeof d.seoTitle==='string'?d.seoTitle:null,description:typeof d.seoDescription==='string'?d.seoDescription:null}};
  return {article,shareImage:typeof d.shareImageId==='string'?media(d.shareImageId,d.shareImageVersion as number):null,editRevision:s.editRevision,family,returnPath:owner?`/portal/${family}/${s.id}/edit`:`/admin/${family}/${s.id}`,published:!!post?.publishedAt};
 });
}
