import {z} from "zod";
import {db} from "@/db/client";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {forbidden,conflict} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {researchPublicationTarget} from "@/server/research-publication-metadata";
import {publicationPdfRecord,pdfResponse} from "@/server/publisher-pdf";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,'research.see_identities');await limit('publication-proof:'+u.id,30,300);if(!u.permissions.has('research.final_decide')&&!u.permissions.has('research.publish'))throw forbidden();const result=await db.transaction(async tx=>{const {post}=await researchPublicationTarget(tx,u,z.uuid().parse(params.id),'publication');const record=post?.live?.publication||post?.publication;if(!post||!record)throw conflict('The publication record is missing.');return publicationPdfRecord(tx,record,post.live?.title||post.title,post.publishedAt||post.scheduledAt||new Date(),(process.env.SITE_URL||'https://www.forumstrategic.com').replace(/\/$/,'')+'/research/'+post.slug,true,post.retraction||undefined);});return pdfResponse(result.bytes,true);});
