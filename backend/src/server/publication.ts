import { and, desc, eq, inArray } from "drizzle-orm";
import type { PublicationRecord } from "@psf/contracts";
import { db,schema } from "@/db/client";
import {researchPublicationFields} from "./research-publication-metadata";
import { bad } from "./http";
import { contentFamily } from "./submission-access";
import { taxonomySnapshot } from "./taxonomy";
import { SubmissionDetails } from "./submission-document";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Sub=typeof schema.submissions.$inferSelect;

/** Only explicitly public fields cross from private submission data into this snapshot. */
export async function publicationRecord(tx:Tx,s:Sub,options:{preview?:boolean;deskByline?:string}={}):Promise<PublicationRecord> {
  const d=SubmissionDetails.parse(s.details),family=contentFamily(s.type),kind=family==="articles"?"article":family==="reports"?"report":"research";
  const [author]=await tx.select({name:schema.users.name,slug:schema.profiles.slug,institution:schema.profiles.affiliation,orcid:schema.profiles.orcid,isPublic:schema.profiles.isPublic}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(eq(schema.users.id,s.authorId));
  const ids=(d.coauthors||[]).flatMap(a=>a.userId?[a.userId]:[]);
  const coProfiles=ids.length?await tx.select().from(schema.profiles).where(inArray(schema.profiles.userId,ids)):[];
  const coBylines=(d.coauthors||[]).map(a=>{const p=coProfiles.find(p=>p.userId===a.userId);return {name:a.name,institution:kind==="research"?a.institution:p?.isPublic?a.institution:"",...(kind==="research"&&a.orcid||p?.isPublic&&a.orcid?{orcid:a.orcid}:{}),...(p?.isPublic?{profileSlug:p.slug}:{}),corresponding:!!a.corresponding};});
  const bylines:PublicationRecord["authors"]=[{name:author?.name||"PSF",...(author?.isPublic&&author.slug?{profileSlug:author.slug}:{}),...(author?.isPublic&&author.institution?{institution:author.institution}:{}),...(author?.isPublic&&author.orcid?{orcid:author.orcid}:{}),corresponding:!d.coauthors?.some(a=>a.corresponding)},...coBylines];
  // A PSF desk item carries one chosen byline and never links a personal profile.
  const authors:PublicationRecord["authors"]=options.deskByline?[{name:options.deskByline,corresponding:true}]:bylines;
  const chosen:{id:string;purpose:string;label:string}[]=[];
  // Reports always use the PDF PSF generates from the text and images. An uploaded report PDF is no longer published.
  if(kind==="research"){
    if(d.manuscriptFileId)chosen.push({id:d.manuscriptFileId,purpose:"research_manuscript",label:"Research paper PDF"});
    (d.supplementaryFileIds||[]).forEach((id,i)=>chosen.push({id,purpose:"research_supplement",label:"Supplementary file "+(i+1)}));
  }
  const rows=chosen.length?await tx.select().from(schema.privateFiles).where(inArray(schema.privateFiles.id,chosen.map(f=>f.id))).for("share"):[];
  const files=chosen.flatMap(item=>{
    const file=rows.find(f=>f.id===item.id);
    if(!file||file.uploadedBy!==s.authorId||file.purpose!==item.purpose||file.status!=="ready"||file.deletedAt||!file.storageKey){if(options.preview)return [];throw bad("A publication file is missing or is not ready. Return the submission to its author before publishing.");}
    return [{...item,mime:file.mime,bytes:file.bytes,pageCount:file.pageCount,...options.preview?{url:"/api/v1/files/"+file.id+"/content"}:{}}];
  });
  const [decision]=await tx.select({at:schema.submissionEvents.createdAt}).from(schema.submissionEvents).where(and(eq(schema.submissionEvents.submissionId,s.id),eq(schema.submissionEvents.kind,"approved"))).orderBy(desc(schema.submissionEvents.createdAt)).limit(1);
  const reviews=kind==="research"?await tx.select({id:schema.reviewAssignments.id}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),eq(schema.reviewAssignments.version,s.reviewedVersion||s.currentVersion),eq(schema.reviewAssignments.status,"submitted"))):[];
  const taxonomy=await taxonomySnapshot(tx),category=kind!=="article"?taxonomy.section(kind,kind==="report"?d.reportCategory:d.researchCategory):undefined;
  const identity=kind==="research"?await researchPublicationFields(tx,s.publicationMetadata):null;
  return {kind,...kind==="research"?{reviewModel:s.reviewModel}:{},authoringModel:d.authoringModel,...kind==="report"?{eventDate:d.eventDate,eventCity:d.eventCity,venue:d.venue,partners:d.partners}:{},locationIds:d.locationIds||[],...identity||{},...category?{category:{id:category.id,kind:kind as "report"|"research",slug:taxonomy.present(category).path.split("/category/")[1],name:category.name}}:{},version:s.currentVersion,type:d.paperType||s.type,abstract:s.abstract,...kind==="report"&&d.summaryDoc?{summaryDoc:d.summaryDoc as unknown as Record<string,unknown>}:{},authors,takeaways:d.takeaways||[],references:d.references||[],files,...kind==="report"?{heroMediaId:d.heroImageId,heroImageVersion:d.heroImageVersion,heroAlt:d.heroAlt,heroCaption:d.heroCaption,heroCredit:d.heroCredit}:{},shareMediaId:d.shareImageId,shareImageVersion:d.shareImageVersion,cardImageVersion:d.cardImageVersion,coverImageVersion:d.coverImageVersion,cardAlt:d.cardAlt,coverMediaId:d.coverImageId,coverAlt:d.coverAlt,coverCaption:d.coverCaption,coverCredit:d.coverCredit,receivedAt:s.submittedAt?.toISOString()||null,acceptedAt:decision?.at.toISOString()||null,reviewerCount:reviews.length,...kind==="research"?{funding:d.funding,conflicts:d.conflicts,ethics:d.ethics,dataAvailability:d.dataAvailability,referenceStyle:d.referenceStyle}:{}};
}
