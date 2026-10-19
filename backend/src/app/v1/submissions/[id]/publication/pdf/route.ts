import {z} from "zod";
import {eq} from "drizzle-orm";
import {db,schema} from "@/db/client";
import {limit} from "@/server/rate-limit";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {forbidden,conflict} from "@/server/http";
import {researchPublicationTarget} from "@/server/research-publication-metadata";
import {publicationRecord} from "@/server/publication";
import {publicationPdfRecord,pdfResponse} from "@/server/publisher-pdf";
import {slugify} from "@/lib/content";
export const GET=api<{id:string}>(async(req,{params})=>{
 const u=await requireUser(req,'research.see_identities');await limit('publication-proof:'+u.id,30,300);
 const result=await db.transaction(async tx=>{const {s,version}=await researchPublicationTarget(tx,u,z.uuid().parse(params.id),'submission');if(!u.permissions.has('research.final_decide')&&!u.permissions.has('research.publish'))throw forbidden();if(!['awaiting_approval','approved','published'].includes(s.status)||!version?.frozenAt)throw conflict('The publication proof becomes available after peer review.');
 if(s.publishedPostId){const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,s.publishedPostId));const record=post?.live?.publication||post?.publication;if(!post||!record)throw conflict('The publication record is missing.');return publicationPdfRecord(tx,record,post.live?.title||post.title,post.publishedAt||post.scheduledAt||new Date(),(process.env.SITE_URL||'https://www.forumstrategic.com').replace(/\/$/,'')+'/research/'+post.slug,true,post.retraction||undefined);}
 const frozen={...s,...version.metadata,details:(version.metadata?.details||s.details) as Record<string,unknown>} as typeof s;
 return publicationPdfRecord(tx,await publicationRecord(tx,frozen),frozen.title,new Date(),(process.env.SITE_URL||'https://www.forumstrategic.com').replace(/\/$/,'')+'/research/'+(typeof frozen.details.slug==='string'&&frozen.details.slug?frozen.details.slug:slugify(frozen.title)),true);});return pdfResponse(result.bytes,true);
});
