import {AUTHORING_MODEL,isCurrentAuthoring,isEventReportCategory,REPORT_SUMMARY_MIN,REPORT_SUMMARY_MAX,ARTICLE_REPORT_REFERENCE_MAX} from '../../../shared/authoring-rules';
import {ReportSummaryDoc,reportSummaryText} from "./report-summary";
import { and,eq,inArray } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { missingFootnotes,docMediaIds,docMediaRefs } from "@/lib/richtext";
import { z } from "zod";
import { taxonomySnapshot, type TaxonomyReader } from "./taxonomy";
import { docText, validateDoc, type RichNode } from "@/lib/richtext";
import { bad } from "./http";
import { validateSubmissionFiles } from "./private-files";
import { mediaVersion } from "./media";
import {safeEditorialLink} from "../../../shared/editor-content";
import { IMAGE_RULES,imageMatchesRule,type ImageKind } from "../../../shared/image-rules";

const text = (max: number) => z.string().trim().max(max);
const url = z.string().url().max(1000).refine(v => /^https?:\/\//i.test(v)&&!!safeEditorialLink(v), "Use an http or https URL.");
export const SubmissionDetails = z.object({
  authoringModel:z.literal(AUTHORING_MODEL).optional(),eventDate:z.union([z.iso.date(),z.literal("")]).optional(),eventCity:text(150).optional(),venue:text(200).optional(),partners:text(1000).optional(),participantsConsent:z.boolean().optional(),
  summaryDoc:ReportSummaryDoc.optional(),
  heroImageId:z.uuid().nullable().optional(),heroImageVersion:z.number().int().positive().optional(),heroAlt:text(160).optional(),heroCaption:text(200).optional(),heroCredit:text(100).optional(),
  standfirst: text(220).optional(), takeaways: z.array(text(300)).max(7).optional(),
  references: z.array(z.object({ id:z.string().uuid().optional(), text:text(2000), url:url.optional().or(z.literal("")) })).max(200).refine(refs=>new Set(refs.flatMap(r=>r.id?[r.id]:[])).size===refs.filter(r=>r.id).length,"Each reference needs a unique identifier.").optional(),
  locationIds: z.array(z.string().regex(/^[a-z0-9-]{2,100}$/)).max(5).optional(),
  shareImageId: z.string().uuid().nullable().optional(), shareImageVersion:z.number().int().positive().optional(),
  cardImageId: z.string().uuid().nullable().optional(), coverImageId: z.string().uuid().nullable().optional(),
  cardImageVersion:z.number().int().positive().optional(), coverImageVersion:z.number().int().positive().optional(),
  cardAlt:text(160).optional(), coverAlt:text(160).optional(), coverCaption:text(200).optional(), coverCredit:text(100).optional(),
  seoTitle:text(60).optional(), seoDescription:text(160).optional(), slug:text(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).or(z.literal("")).optional(),
  reportCategory:text(161).optional(), researchCategory:text(161).optional(),
  humanParticipants:z.boolean().optional(),basedOnThesis:z.boolean().optional(),conflictDisclosure:z.enum(["none","declared"]).optional(),ethicsFileId:z.uuid().nullable().optional(),
  paperType:z.enum(["Research article","Policy brief","Review article","Case study","Commentary"]).optional(),
  runningTitle:text(60).optional(), funding:text(2000).optional(), conflicts:text(2000).optional(), ethics:text(2000).optional(), dataAvailability:text(2000).optional(), previouslyPresented:text(1000).optional(),
  coauthors:z.array(z.object({userId:z.uuid().optional(),requestId:z.uuid().optional(),requestVersion:z.number().int().positive().optional(),name:text(100),email:text(254),institution:text(160),orcid:text(25).optional(),corresponding:z.boolean().optional()})).max(8).optional(),
  referenceStyle:z.enum(["APA 7","Chicago author-date"]).optional(),
  suggestedReviewers:z.array(z.object({name:text(100),institution:text(160),email:text(254)})).max(3).optional(),
  excludedReviewers:text(1000).optional(), responseToReviewers:text(5000).optional(), responseFileId:z.string().uuid().nullable().optional(),
  reportFileId:z.string().uuid().nullable().optional(), manuscriptFileId:z.string().uuid().nullable().optional(), titlePageFileId:z.string().uuid().nullable().optional(), supplementaryFileIds:z.array(z.string().uuid()).max(5).optional(),
  original:z.boolean().optional(), agreement:z.boolean().optional(), anonymised:z.boolean().optional(), coauthorConsent:z.boolean().optional(), notUnderReview:z.boolean().optional(),
});
/** Current article/report editors are bounded without truncating retained reference lists. */
export function validateAuthoringFields(type:string,details:Record<string,unknown>,current=isCurrentAuthoring(details)){
 if(current&&!['Research paper','Policy brief','Emerging Scholars'].includes(type)&&Array.isArray(details.references)&&details.references.length>ARTICLE_REPORT_REFERENCE_MAX)throw bad("Include up to "+ARTICLE_REPORT_REFERENCE_MAX+" sources.","references");
}
export function parseDocument(doc:unknown):{doc:RichNode;body:string}{
 try{const clean=validateDoc(doc);return {doc:clean,body:docText(clean)};}catch(e){throw bad((e as Error).message,"doc");}
}
export async function validateClassification(topic:string,sub?:string|null,executor:TaxonomyReader=db){
 const t=await taxonomySnapshot(executor),parent=t.resolve("/topics/"+topic),child=sub?t.resolve("/topics/"+topic+"/"+sub):undefined;
 if(topic&&(!parent||!t.enabled(parent)))throw bad("Choose an active topic.","areaTopic");
 if(sub&&(!child||child.kind!=="subtopic"||!t.enabled(child)||t.canonical(child.parentId)?.id!==parent?.id))throw bad("Choose an active subtopic within the selected topic.","areaSub");
}
export async function validateSectionCategory(type:string,details:Record<string,unknown>,executor:TaxonomyReader=db,required=false){
 const kind=["Research paper","Policy brief","Emerging Scholars"].includes(type)?"research":["Report","OSINT report"].includes(type)?"report":null;
 if(!kind)return;const t=await taxonomySnapshot(executor),key=kind+"Category",value=details[key];
 if(typeof value==='string'&&value){const category=t.section(kind,value);if(!category||!t.enabled(category))throw bad("Choose an active "+kind+" category.",key);}
 else if(required)throw bad("Choose a "+kind+" category.",key);
}
export function snapshotMetadata(s:{type:string;title:string;abstract:string;areaTopic:string;areaSub:string|null;keywords:string[];details:Record<string,unknown>;reviewModel?:string}){
 return {reviewModel:s.reviewModel,type:s.type,title:s.title,abstract:s.abstract,areaTopic:s.areaTopic,areaSub:s.areaSub,keywords:s.keywords,details:s.details};
}

export async function validateSubmissionMedia(userId:string,doc:RichNode|null|undefined,details:Record<string,unknown>,executor:Pick<typeof db,"select">=db,existing?:{doc:RichNode|null|undefined;details:Record<string,unknown>;type?:string},contentType="Analysis"){
 await validateSubmissionFiles(userId,details,executor);
 if(details.heroImageId&&!['Report','OSINT report'].includes(contentType))throw bad("The separate wide cover is available only for reports.","heroImageId");
 if(details.shareImageId&&!details.shareImageVersion)throw bad("Choose a saved share image version.","shareImageId");
 const refs=(node:RichNode|null|undefined,d:Record<string,unknown>)=>[...docMediaRefs(node),...(['card','cover','hero','share'] as const).flatMap(kind=>typeof d[kind+'ImageId']==='string'?[{id:d[kind+'ImageId'] as string,version:d[kind+'ImageVersion'] as number|undefined,kind}]:[])];
 const current=refs(doc,details),prior=existing?refs(existing.doc,existing.details):[],ids=[...new Set(current.map(r=>r.id))];if(!ids.length)return;
 const rows=await executor.select().from(schema.media).where(inArray(schema.media.id,ids));
 if(rows.length!==ids.length||rows.some(m=>m.uploadedBy!==userId&&!m.isPublic))throw bad("Choose an image from your own library.","doc");
 for(const ref of current){const parent=rows.find(m=>m.id===ref.id)!,m=ref.version?await mediaVersion(ref.id,ref.version,executor):parent;
  if(!m||!m.isPublic&&parent.uploadedBy!==userId)throw bad('That image version is not available.','doc');
  // Existing references remain readable/editable; newly assigned images must fit their field.
  const rule=IMAGE_RULES[ref.kind==='cover'&&['Report','OSINT report'].includes(contentType)?'report-cover':ref.kind==='hero'?'cover':ref.kind];
  if((ref.kind==='share'||existing?.type!==undefined&&existing.type!==contentType||!prior.some(p=>p.id===ref.id&&p.version===ref.version&&p.kind===ref.kind))&&(!imageMatchesRule(m,rule)||ref.kind==='share'&&(m.width!==1200||m.height!==630)))throw bad(rule.label+' does not meet this field’s format, dimensions or size requirements.',ref.kind==='body'?'doc':ref.kind+'ImageId');
 }
}

/** Submission and publication use the same requirements for rich and plain-text manuscripts.
 * Historical records remain readable; a new transition must meet current editorial requirements. */
export async function validateReady(s:{authorId:string;type:string;title:string;abstract:string;areaTopic:string;areaSub:string|null;keywords:string[];details:Record<string,unknown>;reviewModel?:string},v:{doc:unknown;body:string;coverNote?:string|null},executor:Pick<typeof db,"select">){
 await validateSubmissionFiles(s.authorId,s.details,executor,true);
 await validateSubmissionMedia(s.authorId,v.doc as RichNode|null,s.details,executor,{doc:v.doc as RichNode|null,details:s.details,type:s.type},s.type);
 validateAuthoringFields(s.type,s.details);
 const research=["Research paper","Policy brief","Emerging Scholars"].includes(s.type),report=["Report","OSINT report"].includes(s.type),d=SubmissionDetails.parse(s.details);
 if((v.coverNote?.length||0)>(research?2000:1000))throw bad("Keep the note to editors within "+(research?"2,000":"1,000")+" characters.","coverNote");
 if(missingFootnotes(v.doc as RichNode,d.references).length)throw bad("Every footnote must link to an existing, non-empty source. Restore or replace the missing source.","doc");
 if(reportSummaryText(s.type,s.abstract,s.details)!==s.abstract)throw bad("Save the current executive summary before submitting.","abstract");
 const words=v.body.trim().split(/\s+/).filter(Boolean).length,abstractWords=s.abstract.trim().split(/\s+/).filter(Boolean).length;
 if(s.title.length<10||s.title.length>(research?200:120))throw bad("Check the title length.","title");
 await validateClassification(s.areaTopic,s.areaSub,executor);await validateSectionCategory(s.type,s.details,executor,true);if(!s.areaTopic||!s.areaSub)throw bad("Choose a topic and subtopic.","areaSub");
 const brief=s.type==="Policy brief"||d.paperType==="Policy brief";
 const currentAuthoring=isCurrentAuthoring(d),min=research?(brief?1500:3000):report?(currentAuthoring?0:1500):400;
 if(words<min||research&&words>(brief?4000:12000))throw bad(`The manuscript must contain ${min}${research?"–"+(brief?4000:12000):" or more"} words.`,"doc");
 if(research?(abstractWords<150||abstractWords>300):report?(currentAuthoring?(s.abstract.length<REPORT_SUMMARY_MIN||s.abstract.length>REPORT_SUMMARY_MAX):(abstractWords<100||abstractWords>400)):(s.abstract.length<40||s.abstract.length>220))throw bad("Check the summary length.","abstract");
 if(!d.locationIds?.length)throw bad("Choose a location.","locationIds");
 const locations=await executor.select({id:schema.locations.id}).from(schema.locations).where(and(inArray(schema.locations.id,d.locationIds),eq(schema.locations.active,true)));
 if(locations.length!==new Set(d.locationIds).size)throw bad("Choose locations from the standard location list.","locationIds");
 if(!d.cardImageId||!d.cardAlt?.trim())throw bad("Choose a card image and describe it with alt text.","cardImageId");
 if(d.coverImageId&&!d.coverAlt?.trim())throw bad("Describe the cover image with alt text.","coverAlt");
 if(!research&&!report&&(!d.coverImageId||!d.coverAlt?.trim()||!d.coverCaption?.trim()))throw bad("Add the cover image, alt text and caption.","coverImageId");
 if(d.original!==true||d.agreement!==true||research&&!d.conflicts?.trim())throw bad("Complete the required author declarations."+(research?" Include the conflict of interest statement.":""),"declarations");
 if(!research&&!report&&(d.takeaways?.length||0)>5)throw bad("Articles can include up to five key takeaways.","takeaways");
 if(!research&&!report&&d.takeaways?.some(t=>t.length>200))throw bad("Keep each article takeaway within 200 characters.","takeaways");
 if(research){
  if(s.reviewModel==="academic_psf"){
   if(d.titlePageFileId)throw bad("Author identities are part of this review model; a separate title page is not accepted.","titlePageFileId");
   if(d.humanParticipants===undefined)throw bad("Declare whether the research involves human participants.","humanParticipants");
   if(d.humanParticipants&&!d.ethicsFileId)throw bad("Attach the ethics approval letter for research involving human participants.","ethicsFileId");
  }
  if(!d.paperType)throw bad("Choose a paper type.","paperType");
  if(d.coauthors?.some(a=>!a.name||(currentAuthoring?(!a.userId||!a.requestId):(!a.institution||!z.email().safeParse(a.email).success))))throw bad("Complete each co-author’s name, email and institution.","coauthors");
  if((d.coauthors?.filter(a=>a.corresponding).length||0)>1)throw bad("Choose one corresponding author.","coauthors");
  if(d.suggestedReviewers?.some(a=>!a.name||!a.institution||!z.email().safeParse(a.email).success))throw bad("Complete each suggested reviewer’s name, institution and email.","suggestedReviewers");

  const keywordMax=s.reviewModel==="academic_psf"?6:8;
  if(s.keywords.length<3||s.keywords.length>keywordMax||new Set(s.keywords.map(k=>k.trim().toLowerCase())).size!==s.keywords.length)throw bad(`Add 3–${keywordMax} distinct keywords.`,"keywords");
  if(s.reviewModel!=="academic_psf"&&!d.funding?.trim())throw bad("Add a funding statement, or state No funding.","funding");
  if((d.references?.filter(r=>r.text.trim()).length||0)<5)throw bad("Add at least five references.","references");
  if(!d.manuscriptFileId||s.reviewModel!=="academic_psf"&&d.anonymised!==true||d.coauthorConsent!==true||d.notUnderReview!==true)throw bad(s.reviewModel==="academic_psf"?"Upload the manuscript and complete the research declarations.":"Upload an anonymised manuscript and complete the research declarations.");
 }
 if(report&&(!d.heroImageId||!d.heroAlt?.trim()||!d.heroCaption?.trim()))throw bad("Add the report’s wide cover image, alt text and caption.","heroImageId");
 if(report){const problems=await (await import('./report-files')).reportFigureProblems(v.doc as RichNode|null,executor);if(problems.length)throw bad(problems.join(' '),'doc');}
 if(report&&!d.reportFileId)throw bad("Attach the full report PDF.","reportFileId");
 if(report&&(currentAuthoring?(d.takeaways?.length||0)>5:(d.takeaways?.filter(Boolean).length||0)<3))throw bad(currentAuthoring?"Include up to five optional key takeaways.":"Add at least three key findings.","takeaways");
 if(report&&currentAuthoring&&isEventReportCategory(d.reportCategory)){
  if(!d.eventDate||!d.eventCity?.trim())throw bad("Add the event date and city.","eventDate");
  if(d.participantsConsent!==true)throw bad("Confirm that participants agreed to this summary being published.","participantsConsent");
 }
}
