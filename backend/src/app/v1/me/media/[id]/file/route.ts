import fs from "node:fs/promises";
import path from "node:path";
import { and,eq,inArray,sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { notFound,bad } from "@/server/http";
import { MEDIA_DIR,mediaVersion,versionsAt } from "@/server/media";
import { isSuperAdmin } from "@/server/publication-authors";
import {lockRoleManagement} from "@/server/role-management";
import { canReadAll, isCoauthor } from "@/server/submission-access";
export const GET=api<{id:string}>(async(req,{params})=>{
 const u=await requireUser(req),id=z.uuid().parse(params.id),raw=new URL(req.url).searchParams.get('version');if(raw!==null&&!/^[1-9][0-9]{0,8}$/.test(raw))throw bad('Invalid image version.');const m=await mediaVersion(id,raw?Number(raw):undefined);if(!m)throw notFound();
 const authorise=async(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],actor:typeof u)=>{
  const current=await mediaVersion(id,m.version,tx);if(!current)throw notFound();
  let allowed=current.uploadedBy===actor.id||current.isPublic;
  if(!allowed&&(!actor.mfaRequired||actor.mfaEnabled)){
   const refs=await tx.select({s:schema.submissions,version:schema.submissionVersions.version,metadata:schema.submissionVersions.metadata,doc:schema.submissionVersions.doc,frozenAt:schema.submissionVersions.frozenAt,createdAt:schema.submissionVersions.createdAt}).from(schema.submissionVersions).innerJoin(schema.submissions,eq(schema.submissions.id,schema.submissionVersions.submissionId)).where(sql`${schema.submissionVersions.doc}::text like ${"%"+id+"%"} OR ${schema.submissionVersions.metadata}->'details'->>'cardImageId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'coverImageId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'shareImageId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'heroImageId' = ${id}`);
   const visibleRefs=refs.filter(r=>r.s.status!=="removed_ban"||isSuperAdmin(actor));
   const pinnedRefs=await Promise.all(visibleRefs.map(async r=>{const found:number[]=[],baseline=r.frozenAt?(await versionsAt([id],r.frozenAt,tx)).get(id):current.version;
    const walk=(n:any)=>{if(n?.type==='image'&&n.attrs?.mediaId===id)found.push(Number.isSafeInteger(n.attrs.mediaVersion)?n.attrs.mediaVersion:baseline);n?.content?.forEach(walk);};walk(r.doc);
    const details=r.metadata?.details as Record<string,unknown>|undefined;for(const key of ['card','cover','hero'])if(details?.[key+'ImageId']===id)found.push(Number.isSafeInteger(details[key+'ImageVersion'])?Number(details[key+'ImageVersion']):baseline!);
    return {...r,hasVersion:found.includes(current.version)};
   }));
   allowed=visibleRefs.some(r=>canReadAll(actor,r.s.type)&&(!['Research paper','Policy brief','Emerging Scholars'].includes(r.s.type)||(r.metadata?.details as Record<string,unknown>|undefined)?.shareImageId!==id||actor.permissions.has('research.see_identities')));
   if(!allowed&&actor.permissions.has('submission.own')){
    const invited=await tx.select({id:schema.coauthorInvitations.submissionId}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.submissions.authorId)).where(and(eq(schema.coauthorInvitations.userId,actor.id),inArray(schema.coauthorInvitations.status,['pending','accepted','declined']),eq(schema.users.status,'active')));
    allowed=pinnedRefs.some(r=>r.hasVersion&&!['Research paper','Policy brief','Emerging Scholars'].includes(r.s.type)&&!['deleted','removed_ban','rejected'].includes(r.s.status)&&r.version===r.s.currentVersion&&invited.some(i=>i.id===r.s.id));
   }
   if(!allowed&&actor.permissions.has('research.review')){const assignments=await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.reviewerId,actor.id),inArray(schema.reviewAssignments.status,['invited','accepted','submitted'])));allowed=assignments.some(a=>pinnedRefs.some(r=>r.hasVersion&&r.s.id===a.submissionId&&r.version===a.version&&r.s.status!=='deleted'&&(a.status!=='invited'||a.createdAt.getTime()+5*86400000>Date.now())&&r.s.authorId!==actor.id&&!isCoauthor(r.s.details,actor.email,actor.id)&&!isCoauthor((r.metadata?.details||{}) as Record<string,unknown>,actor.email,actor.id)));}
  }
  if(!allowed)throw notFound();
 };
 await db.transaction(async tx=>authorise(tx,u));
 const bytes=await fs.readFile(path.join(MEDIA_DIR,m.fileKey)).catch(()=>null);if(!bytes)throw notFound();
 // Re-evaluate resource ownership and review assignment, not only the role, after I/O.
 await db.transaction(async tx=>authorise(tx,await lockRoleManagement(tx,u,'account.self')));

 return new Response(new Uint8Array(bytes),{headers:{"Content-Type":m.mime,"Content-Length":String(bytes.length),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":new URL(req.url).searchParams.get("download")==="1"?"attachment; filename=\"psf-infographic."+(m.mime.split("/")[1]||"img")+"\"":"inline","Content-Security-Policy":"default-src 'none'; sandbox","Referrer-Policy":"no-referrer"}});
});
