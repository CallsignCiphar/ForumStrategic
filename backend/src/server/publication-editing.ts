import {validateArticleLabel} from "@/server/content-labels";
import {isCurrentAuthoring,isEventReportCategory} from '../../../shared/authoring-rules';
import {ReportSummaryDoc,reportSummaryText} from './report-summary';
import {previewShareImage} from './share-images';
import {previewLocations,publicationLocations} from './public-reader-locations';
import {replacementReportFile} from './report-files';
import {reserveReportNumber} from './report-numbers';
import {and,desc,eq,lt,or} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {LiveSnapshot} from '@/db/schema';
import {validateDoc,RichTextError,type RichNode,docMediaRefs,docToBlocks,docWordCount} from '@/lib/richtext';
import {sanitizeBlocks,sanitizeInline} from '@/lib/sanitize';
import {archiveArticles} from '@/lib/content';
import type {EditorialPreview,Format,Block} from '@psf/contracts';
import {assertPublicationAccess} from './publication-access';
import {addRevision,hasUnpublishedChanges,snapshotOf,sameSnapshot,type Post} from './publication-snapshots';
import {activeTopics,taxonomySnapshot} from './taxonomy';
import {lockRoleManagement} from './role-management';
import {validateCmsMedia,validatePublicationArtwork} from './editor-media';
import {pinImageDocument,versionsAt,mediaLookup} from './media';
import {audit} from './audit';
import {bad,conflict,notFound} from './http';
import {withPublicationLocations,validatePublicationLocations} from './publication-locations';
import type {AuthUser} from './session';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const text=(max:number)=>z.string().trim().max(max).refine(v=>!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v),'Remove unsupported control characters.');
const Details=z.object({eventDate:z.union([z.iso.date(),z.literal("")]).optional(),eventCity:text(150).optional(),venue:text(200).optional(),partners:text(1000).optional(),cardImageVersion:z.number().int().positive().optional(),coverImageVersion:z.number().int().positive().optional(),heroImageVersion:z.number().int().positive().optional(),heroMediaId:z.uuid().nullable().optional(),heroAlt:text(160).optional(),heroCaption:text(200).optional(),heroCredit:text(100).optional(),summaryDoc:ReportSummaryDoc.optional(),reportNumber:text(24).min(1).optional(),reportFileId:z.uuid().optional(),locationIds:z.array(z.string().regex(/^[a-z0-9-]{2,100}$/)).max(5).refine(ids=>new Set(ids).size===ids.length,'Choose each location once.').optional(),reportCategory:text(180).optional(),takeaways:z.array(text(300).min(1)).max(7).optional(),references:z.array(z.object({id:z.uuid().optional(),text:text(2000).min(1),url:z.string().url().max(1000).refine(v=>/^https?:\/\//i.test(v)).optional()}).strict()).max(200).optional(),coverMediaId:z.uuid().nullable().optional(),coverAlt:text(300).optional(),coverCaption:text(500).optional(),coverCredit:text(200).optional(),cardAlt:text(300).optional()}).strict();
export const PublicationPatch=z.object({
 details:Details.optional(),
 version:z.number().int().positive(),reason:text(1000).min(5).optional(),title:text(220).min(1).optional(),summary:text(5000).optional(),doc:z.unknown().optional(),
 format:text(40).min(2).optional(),topic:text(80).optional(),subtopic:text(80).nullable().optional(),tags:z.array(text(40).min(1)).max(12).optional(),
 byline:text(120).nullable().optional(),slug:z.string().min(3).max(90).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),seoTitle:text(70).nullable().optional(),seoDescription:text(170).nullable().optional(),featuredMediaId:z.uuid().nullable().optional(),
}).strict();
export const PublicationRestore=z.object({version:z.number().int().positive(),revisionId:z.uuid(),reason:text(1000).min(5)}).strict();
export const PublicationEditAction=z.discriminatedUnion('action',[
 PublicationPatch.extend({action:z.literal('save'),reason:text(1000).min(5)}),
 PublicationRestore.extend({action:z.literal('restore')}),
 z.object({action:z.literal('publish'),version:z.number().int().positive(),reason:text(1000).min(5)}).strict(),
]);
/** Lossless conversion of the former Portal's escaped paragraph format; unfamiliar HTML remains read-only. */
export function legacyParagraphDocument(html:string|null):RichNode|null{
 if(!html)return null;
 const parts=[...html.matchAll(/<p>([\s\S]*?)<\/p>/g)];if(parts.map(x=>x[0]).join('')!==html.trim()||!parts.length)return null;
 const content:RichNode[]=[];
 for(const part of parts){const source=part[1].replace(/<br\s*\/?>/gi,'\n');if(/<[^>]*>|&(?!amp;|lt;|gt;|quot;|#39;)/.test(source))return null;
 const value=source.replace(/&(amp|lt|gt|quot|#39);/g,(_,entity:string)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[entity]!);
 content.push({type:'paragraph',content:value?[{type:'text',text:value}]:[]});}
 return {type:'doc',content};
}
export const editablePublicationBody=(p:Post)=>p.source!=='archive'&&(!p.bodyHtml||!!p.doc||!!legacyParagraphDocument(p.bodyHtml));
/** A PSF desk item is the only linked submission whose publication has no personal author, so its byline stays editable. */
const isDeskItem=(p:Post,submission:unknown,family:string)=>p.authorId===null&&!!submission&&family!=='research';
export function frozenLive(p:Post){return p.live||(p.publishedAt||['published','scheduled'].includes(p.status)?snapshotOf(p):null);}
async function currentPost(tx:Tx,u:AuthUser,id:string,version?:number,action:'read'|'edit'='read'){
 const [p]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for(action==='read'?'share':'update');
 if(!p)throw notFound('Publication not found.');
 const context=await assertPublicationAccess(tx,u,p,action);
 if(version!==undefined&&p.version!==version)throw conflict('This publication changed. Your draft has not been saved. Reload the current record before trying again.');
 return {p:await withPublicationLocations(tx,p),...context};
}
export async function editingView(actor:AuthUser,id:string){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),{p,family,submission}=await currentPost(tx,u,id);
 await assertPublicationAccess(tx,u,p,'edit');
 const history=await revisionPage(tx,id);
 const images=await mediaLookup(p.featuredMediaId?[{id:p.featuredMediaId,version:p.publication?.cardImageVersion}]:[],{privateUrls:true,reader:tx});
 return {post:{...p,doc:p.doc||legacyParagraphDocument(p.bodyHtml),unpublishedChanges:hasUnpublishedChanges(p)},family,bodyEditable:editablePublicationBody(p),bylineEditable:!p.publication?.authors.length||isDeskItem(p,submission,family),canPublish:u.permissions.has(`${family}.publish`)&&p.createdBy!==u.id&&p.authorId!==u.id&&(!submission||!!p.publishedAt),canManageMedia:u.permissions.has('media.manage'),canManageCoverage:u.permissions.has('globe.manage'),...history,featured:p.featuredMediaId?images(p.featuredMediaId,p.publication?.cardImageVersion):null};
});}

async function preserveWorkingRevision(tx:Tx,p:Post,by:string){
 const [latest]=await tx.select().from(schema.postRevisions).where(and(eq(schema.postRevisions.postId,p.id),eq(schema.postRevisions.version,p.version))).orderBy(desc(schema.postRevisions.createdAt),desc(schema.postRevisions.id)).limit(1);
 if(!latest?.fullSnapshot||!sameSnapshot(latest.fullSnapshot,snapshotOf(p)))await addRevision(p,'manual',by,tx);
}
async function revisionPage(tx:Tx,id:string,after?:string){
 let cursor;
 if(after){const [r]=await tx.select().from(schema.postRevisions).where(and(eq(schema.postRevisions.postId,id),eq(schema.postRevisions.id,after)));if(!r)throw notFound('Revision not found.');cursor=or(lt(schema.postRevisions.createdAt,r.createdAt),and(eq(schema.postRevisions.createdAt,r.createdAt),lt(schema.postRevisions.id,r.id)));}
 const rows=await tx.select({id:schema.postRevisions.id,version:schema.postRevisions.version,reason:schema.postRevisions.reason,note:schema.postRevisions.note,createdAt:schema.postRevisions.createdAt,title:schema.postRevisions.title,by:schema.users.name}).from(schema.postRevisions).leftJoin(schema.users,eq(schema.postRevisions.createdBy,schema.users.id)).where(and(eq(schema.postRevisions.postId,id),cursor)).orderBy(desc(schema.postRevisions.createdAt),desc(schema.postRevisions.id)).limit(26);
 return {revisions:rows.slice(0,25),nextRevisionId:rows.length>25?rows[24].id:null};
}
export async function publicationRevisionPage(actor:AuthUser,id:string,after?:string){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),{p}=await currentPost(tx,u,id);await assertPublicationAccess(tx,u,p,'edit');return revisionPage(tx,id,after);
});}
export async function savePublicationDraftInTransaction(tx:Tx,req:Request,actor:AuthUser,id:string,input:z.infer<typeof PublicationPatch>){
 const u=await lockRoleManagement(tx,actor,'account.self'),{p,family,submission}=await currentPost(tx,u,id,input.version,'edit');
 const {version,reason,doc,details,...patch}=input;
 if(patch.format){if(patch.format!==p.format&&(['Research paper','Policy brief','Emerging Scholars'].includes(patch.format)||family==='articles'&&['Report','OSINT report'].includes(patch.format)))throw bad('Keep the existing publication family.','format');await validateArticleLabel(patch.format,tx,p.format,p.source==='archive');}
 if(isCurrentAuthoring(p.publication)&&details?.references&&details.references.length>40)throw bad("Include up to 40 sources.","details.references");
 if(details&&!p.publication)throw bad("This publication does not have a structured metadata record.","details");
 const deskItem=isDeskItem(p,submission,family);
 if(p.publication?.authors.length&&patch.byline!==undefined&&patch.byline!==p.byline&&!deskItem)throw bad("Approved authorship cannot be changed through a text field.","byline");
 if(deskItem&&patch.byline!==undefined&&patch.byline!==null){const name=patch.byline.trim();if(name.length<2)throw bad("Use a byline of 2–120 characters.","byline");patch.byline=name;}
 const topics=await activeTopics(tx),topic=patch.topic??p.topic,subtopic=patch.subtopic===undefined?p.subtopic:patch.subtopic;
 if(patch.topic!==undefined&&!topics.some(t=>t.slug===topic))throw bad('Choose an active topic.','topic');
 if(subtopic&&!topics.find(t=>t.slug===topic)?.subtopics.some(s=>s.slug===subtopic))throw bad('Choose a subtopic within this topic.','subtopic');
 if(p.source!=='archive'&&patch.format&&((['Report','OSINT report'].includes(patch.format))!==(family==='reports')))throw bad('Use the existing content family for this publication.','format');
 if(patch.slug&&patch.slug!==p.slug)throw bad('The publication address is permanent. It cannot be changed here.','slug');
 if(patch.title)patch.title=sanitizeInline(patch.title).replace(/<[^>]+>/g,'');
 if(patch.tags){patch.tags=[...new Map(patch.tags.map(tag=>[tag.toLowerCase(),tag])).values()];if(patch.tags.length>10&&JSON.stringify(patch.tags)!==JSON.stringify(p.tags))throw bad('Choose up to ten tags.','tags');}
 for(const [field,max] of [['seoTitle',60],['seoDescription',160]] as const){if(patch[field]&&patch[field]!==p[field]&&patch[field]!.length>max)throw bad(`Keep this field within ${max} characters.`,field);}
 let value:RichNode|undefined;
 if(doc!==undefined){if(!editablePublicationBody(p))throw bad('The retained source text is read-only. Add a correction through the publication record.','doc');try{value=validateDoc(doc);}catch(e){if(e instanceof RichTextError)throw bad(e.message,'doc');throw e;}}
 await validateCmsMedia(value??p.doc as RichNode|null,patch.featuredMediaId===undefined?p.featuredMediaId:patch.featuredMediaId,tx,{doc:p.doc as RichNode|null,featuredId:p.featuredMediaId},details?.cardImageVersion??(patch.featuredMediaId!==undefined&&patch.featuredMediaId!==p.featuredMediaId?undefined:p.publication?.cardImageVersion));
 const now=new Date(),[last]=await tx.select({at:schema.postRevisions.createdAt}).from(schema.postRevisions).where(eq(schema.postRevisions.postId,id)).orderBy(desc(schema.postRevisions.createdAt)).limit(1);
 if(reason||!last||now.getTime()-last.at.getTime()>600000)await preserveWorkingRevision(tx,p,u.id);
 const {reportCategory,reportFileId,...metadata}=details||{};
 if(metadata.summaryDoc)patch.summary=reportSummaryText(family==='reports'?'Report':'Analysis',patch.summary??p.publication?.abstract??p.summary,metadata);
 else if(patch.summary!==undefined&&patch.summary!==p.publication?.abstract&&p.publication?.summaryDoc)metadata.summaryDoc=null;
 if(metadata.reportNumber!==undefined){if(family!=='reports'||!p.publishedAt)throw bad('Report numbers are assigned at first publication.','details.reportNumber');await reserveReportNumber(tx,p.id,metadata.reportNumber);}
 if(metadata.locationIds)await validatePublicationLocations(tx,metadata.locationIds);
 const taxonomy=reportCategory===undefined?null:await taxonomySnapshot(tx),category=taxonomy?.section('report',reportCategory);
 if(reportCategory!==undefined&&(family!=='reports'||!category||!taxonomy!.enabled(category)))throw bad('Choose an active report category.','details.reportCategory');
 if(isCurrentAuthoring(p.publication)&&reportCategory!==undefined&&isEventReportCategory(reportCategory)&&submission?.details.participantsConsent!==true)throw bad('The author must confirm participant publication approval through an editorial update before this event category can be published.','details.reportCategory');
 if(isCurrentAuthoring(p.publication)&&metadata.takeaways&&metadata.takeaways.length>5)throw bad('Include up to five optional key takeaways.','details.takeaways');
 const publication=p.publication?{...p.publication,...metadata,...deskItem&&patch.byline?{authors:[{...p.publication.authors[0],name:patch.byline}]}:{},...category?{category:{id:category.id,kind:'report' as const,slug:taxonomy!.present(category).path.split('/category/')[1],name:category.name}}:{},...patch.summary!==undefined?{abstract:patch.summary}:{},...patch.featuredMediaId!==undefined&&patch.featuredMediaId!==p.featuredMediaId?{cardImageVersion:details?.cardImageVersion}:{},...details?.heroMediaId!==undefined?{heroMediaId:details.heroMediaId||undefined,heroImageVersion:details.heroImageVersion??(details.heroMediaId===p.publication.heroMediaId?p.publication.heroImageVersion:undefined)}:{},...details?.coverMediaId!==undefined?{coverMediaId:details.coverMediaId||undefined,coverImageVersion:details.coverImageVersion??(details.coverMediaId===p.publication.coverMediaId?p.publication.coverImageVersion:undefined)}:{}}:null;
 if(reportFileId!==undefined){if(family!=='reports'||!publication)throw bad('Only reports can have a report PDF.','details.reportFileId');const file=await replacementReportFile(tx,u,p,reportFileId);publication.files=[...publication.files.filter(f=>f.purpose!=='report'),file];}
 if(details?.heroMediaId){if(family!=='reports')throw bad('Only reports have a separate wide cover.','details.heroMediaId');const {publicEditorImage}=await import('./editor-media'),m=await publicEditorImage(details.heroMediaId,publication?.heroImageVersion,tx),{IMAGE_RULES,imageMatchesRule}=await import('../../../shared/image-rules');if(!m||(details.heroMediaId!==p.publication?.heroMediaId||publication?.heroImageVersion!==p.publication?.heroImageVersion)&&!imageMatchesRule(m,IMAGE_RULES.cover))throw bad('Choose a published wide cover that meets the image requirements.','details.heroMediaId');}
 if(details?.coverMediaId){const {publicEditorImage}=await import('./editor-media'),m=await publicEditorImage(details.coverMediaId,publication?.coverImageVersion,tx);if(!m)throw bad('Choose a published cover image.','details.coverMediaId');if(details.coverMediaId!==p.publication?.coverMediaId||publication?.coverImageVersion!==p.publication?.coverImageVersion){const {IMAGE_RULES,imageMatchesRule}=await import('../../../shared/image-rules');if(!imageMatchesRule(m,IMAGE_RULES[family==='reports'?'report-cover':'cover']))throw bad('The cover image does not meet this publication’s image requirements.','details.coverMediaId');}}
 await validatePublicationArtwork(publication,tx);
 if(family==='reports'&&patch.summary!==undefined)patch.summary=patch.summary.slice(0,400);
 const [after]=await tx.update(schema.posts).set({...patch,...value?{doc:value}:{},publication:publication as typeof p.publication,live:frozenLive(p),version:p.version+1,updatedAt:now,updatedBy:u.id}).where(eq(schema.posts.id,id)).returning();
 if(reason)await addRevision(after,'manual',u.id,tx,reason);
 await audit(req,u,'publication.draft_saved',{type:'post',id},{version:p.version},{version:after.version,fields:Object.keys(patch).concat(value?['doc']:[]),reason:reason||'CMS working copy saved'},tx);
 return after;
}
export async function savePublicationDraft(req:Request,actor:AuthUser,id:string,input:z.infer<typeof PublicationPatch>){return db.transaction(tx=>savePublicationDraftInTransaction(tx,req,actor,id,input));}
export async function readPublicationRevision(actor:AuthUser,id:string,revisionId:string){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),{p}=await currentPost(tx,u,id);await assertPublicationAccess(tx,u,p,'edit');
 const [r]=await tx.select().from(schema.postRevisions).where(and(eq(schema.postRevisions.postId,id),eq(schema.postRevisions.id,revisionId)));
 if(!r)throw notFound('Revision not found.');
 return {revision:{id:r.id,version:r.version,createdAt:r.createdAt,note:r.note,snapshot:r.fullSnapshot||{...snapshotOf(p),title:r.title,summary:r.summary,doc:r.doc??p.doc,publication:r.publication??p.publication},complete:!!r.fullSnapshot},current:snapshotOf(p),version:p.version};
});}
export async function restorePublicationDraft(req:Request,actor:AuthUser,id:string,input:z.infer<typeof PublicationRestore>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),{p}=await currentPost(tx,u,id,input.version,'edit');
 const [r]=await tx.select().from(schema.postRevisions).where(and(eq(schema.postRevisions.postId,id),eq(schema.postRevisions.id,input.revisionId)));
 if(!r)throw notFound('Revision not found.');
 let snapshot:LiveSnapshot=r.fullSnapshot||{...snapshotOf(p),title:r.title,summary:r.summary,...p.source!=='archive'?{doc:r.doc??p.doc,publication:r.publication??p.publication}:{}};
 if(p.source==='archive')snapshot={...snapshot,doc:p.doc};
 const pins=await versionsAt([snapshot.featuredMediaId,snapshot.publication?.coverMediaId,snapshot.publication?.heroMediaId,snapshot.publication?.shareMediaId].filter((id):id is string=>!!id),r.createdAt,tx);
 snapshot={...snapshot,doc:snapshot.doc?await pinImageDocument(snapshot.doc,r.createdAt,tx):null,publication:snapshot.publication?{...snapshot.publication,cardImageVersion:snapshot.publication.cardImageVersion||(snapshot.featuredMediaId?pins.get(snapshot.featuredMediaId):undefined),heroImageVersion:snapshot.publication.heroImageVersion||(snapshot.publication.heroMediaId?pins.get(snapshot.publication.heroMediaId):undefined),shareImageVersion:snapshot.publication.shareImageVersion||(snapshot.publication.shareMediaId?pins.get(snapshot.publication.shareMediaId):undefined),coverImageVersion:snapshot.publication.coverImageVersion||(snapshot.publication.coverMediaId?pins.get(snapshot.publication.coverMediaId):undefined)}:null};
 await validateCmsMedia(snapshot.doc as RichNode|null,snapshot.featuredMediaId,tx,undefined,snapshot.publication?.cardImageVersion);await validatePublicationArtwork(snapshot.publication,tx);
 await preserveWorkingRevision(tx,p,u.id);
 const [after]=await tx.update(schema.posts).set({...snapshot,live:frozenLive(p),version:p.version+1,updatedAt:new Date(),updatedBy:u.id}).where(eq(schema.posts.id,id)).returning();
 await addRevision(after,'restore',u.id,tx,input.reason);
 await audit(req,u,'publication.revision_restored',{type:'post',id},{version:p.version},{version:after.version,revision:r.id,reason:input.reason},tx);return after;
});}
export async function publicationDraftPreview(actor:AuthUser,id:string,revision:number):Promise<EditorialPreview>{return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),{p,family}=await currentPost(tx,u,id,revision);await assertPublicationAccess(tx,u,p,'edit');
 const view=snapshotOf(p),source=p.source==='archive'?archiveArticles().find(a=>a.slug===p.slug):undefined,media=await mediaLookup([...docMediaRefs(view.doc as RichNode),...view.featuredMediaId?[{id:view.featuredMediaId,version:view.publication?.cardImageVersion}]:[],...view.publication?.heroMediaId?[{id:view.publication.heroMediaId,version:view.publication.heroImageVersion}]:[],...view.publication?.coverMediaId?[{id:view.publication.coverMediaId,version:view.publication.coverImageVersion}]:[],...view.publication?.shareMediaId?[{id:view.publication.shareMediaId,version:view.publication.shareImageVersion}]:[]],{privateUrls:true,reader:tx});
 const blocks=sanitizeBlocks(view.doc?docToBlocks(view.doc as RichNode,media,view.publication?.references):source?.blocks||[...(p.bodyHtml||'').matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>({type:'paragraph',html:m[1],text:m[1].replace(/<[^>]+>/g,'')} as Block)));
 const words=view.doc?docWordCount(view.doc as RichNode):source?.wordCount||0,at=(p.publishedAt||p.createdAt).toISOString();
 return {shareImage:await previewShareImage(p.id,view.publication,tx),editRevision:p.version,family,published:!!p.publishedAt,returnPath:`/admin/${family}/published/${id}/edit`,article:{slug:p.slug,title:view.title,summary:view.summary,format:view.format as Format,topic:(await taxonomySnapshot(tx)).classification(view.topic,view.subtopic),tags:view.tags,author:{name:view.byline||source?.author.name||'PSF Desk',slug:source?.author.slug||'',kind:'person'},publishedAt:at,modifiedAt:(p.publicUpdatedAt||p.publishedAt||p.createdAt).toISOString(),readingMinutes:Math.max(1,Math.round(words/230)),wordCount:words,image:view.featuredMediaId?media(view.featuredMediaId,view.publication?.cardImageVersion):source?.image||null,heroImage:view.publication?.kind==='report'&&view.publication.heroMediaId?(()=>{const m=media(view.publication.heroMediaId,view.publication.heroImageVersion);return m?{...m,alt:view.publication.heroAlt||m.alt,caption:view.publication.heroCaption||m.caption,credit:view.publication.heroCredit||m.credit}:null;})():null,coverImage:view.publication?.coverMediaId?media(view.publication.coverMediaId,view.publication.coverImageVersion):view.publication?.kind==='report'&&view.publication.files.some(f=>f.purpose==='report')?{url:`/api/v1/files/${view.publication.files.find(f=>f.purpose==='report')!.id}/cover`,width:1240,height:1754,alt:`Cover of ${view.title}`,caption:undefined,credit:undefined}:null,status:'full',provenance:source?.provenance||{legacyUrl:'',archiveUrl:'',source:'psf'},blocks,hashtags:[],locations:view.publication?.locationIds?await previewLocations(view.publication.locationIds,tx):await publicationLocations(p.slug,family==='reports'?'report':family==='research'?'research':'article',tx),corrections:p.corrections,publication:view.publication?{...view.publication,files:view.publication.files.map(f=>({...f,url:`/api/v1/files/${f.id}/content`}))}:undefined,publicationKind:view.publication?.kind,seo:{title:view.seoTitle,description:view.seoDescription}}};
});}
