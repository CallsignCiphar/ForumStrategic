import {assertCoauthorConsent} from "./coauthors";
import {notify} from "./notifications";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type { LiveSnapshot } from "@/db/schema";
import { conflict } from "./http";
import { audit } from "./audit";
import { publishSubmissionMedia } from "./submission-media";
import { contentFamily } from "./submission-access";
import { validateReady, validateSubmissionMedia } from "./submission-document";
import type { Post } from "./publication-snapshots";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Complete a first scheduled publication in the same transaction as the public post. */
export async function finalizeScheduledSubmission(tx:Tx,post:Post,snapshot:LiveSnapshot,at:Date,actor:{id:string;email:string}|null,req:Request) {
  if(post.publishedAt)return;
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.publishedPostId,post.id)).for("update");
  if(!s)return; // Existing staff-authored CMS schedules have no contributor workflow.
  if(s.status!=="approved"||s.currentVersion!==snapshot.publication?.version)throw conflict("The scheduled manuscript no longer has approval for this version.");
  const [version]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion)));
  if(!version?.frozenAt)throw conflict("The scheduled manuscript is missing its approved snapshot.");
  const details=(version.metadata?.details||s.details) as Record<string,unknown>;
  const frozen={...s,...version.metadata,details} as typeof s;
  await assertCoauthorConsent(tx,frozen);
  await validateReady(frozen,version,tx);
  await validateSubmissionMedia(s.authorId,version.doc as import("@/lib/richtext").RichNode|null,details,tx,{doc:version.doc as import("@/lib/richtext").RichNode|null,details,type:frozen.type},frozen.type);
  await publishSubmissionMedia(tx,s.authorId,snapshot.doc,details);
  const publicPath=`/${contentFamily(s.type)==="research"?"research":contentFamily(s.type)==="reports"?"reports":"articles"}/${post.slug}`;
  await tx.update(schema.submissions).set({status:"published",editRevision:s.editRevision+1,updatedAt:new Date()}).where(eq(schema.submissions.id,s.id));
  await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:actor?.id||null,kind:"published",note:publicPath,visibleToAuthor:true});
  await audit(req,actor,"submission.published",{type:"submission",id:s.id},{status:s.status},{status:"published",publishedAt:at.toISOString(),postId:post.id},tx);
  const [author]=await tx.select({email:schema.users.email,name:schema.users.name}).from(schema.users).where(eq(schema.users.id,s.authorId));
  await notify(tx,{userId:s.authorId,kind:"submission_update",template:{key:contentFamily(s.type)==="research"?"research_published":"content_live",variables:{title:s.title,itemTitle:s.title,refId:s.code,...contentFamily(s.type)==="research"?{}:{type:s.type},dateTime:at.toLocaleString("en-GB",{timeZone:"Asia/Karachi"})}},category:"submissions",title:`${s.code}: Published`,body:`Your submission is now live: ${(process.env.SITE_URL||"").replace(/\/$/,"")}${publicPath}`,href:`/portal/${contentFamily(s.type)}/${s.id}`,dedupeKey:`published:${post.id}:${snapshot.publication?.version}`});
  if(contentFamily(s.type)!=="research"){
   const coauthors=await tx.select().from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.submissionId,s.id),eq(schema.coauthorInvitations.status,"accepted")));
   for(const c of coauthors)await notify(tx,{userId:c.userId,kind:"submission_update",template:{key:contentFamily(s.type)==="research"?"research_published":"content_live",variables:{title:s.title,itemTitle:s.title,refId:s.code,...contentFamily(s.type)==="research"?{}:{type:s.type},dateTime:at.toLocaleString("en-GB",{timeZone:"Asia/Karachi"})}},category:"submissions",title:`${s.code}: Published`,body:`Your co-authored work is now live: ${(process.env.SITE_URL||"").replace(/\/$/,"")}${publicPath}`,href:`/portal/coauthors/${c.id}`,permission:"submission.own",dedupeKey:`published:${post.id}:${snapshot.publication?.version}:${c.id}`});
  }
}
