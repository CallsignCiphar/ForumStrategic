import {isCurrentAuthoring,REPORT_FILE_MAX_MB} from '../../../shared/authoring-rules';
import {requireResearchWorkspace} from "./research-module";
import {eligibleResearchReviewer} from "./research-reviewers";
import {reviewAvailability} from "./review-availability";
import { appendAudit } from "@/server/audit";
import { isSuperAdmin } from "./publication-authors";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { bad, conflict, notFound, HttpError } from "./http";
import { MEDIA_DIR } from "./media";
import { FILE_RULES, type FilePurpose, checkFileHeader, prepareDocument } from "./document-format";
import { scanDocument, ScanUnavailable } from "./file-scanner";
import { canReadAll, isCoauthor, PEER_REVIEWED } from "./submission-access";
import type { AuthUser } from "./session";
export type PrivateFile = typeof schema.privateFiles.$inferSelect;
type Executor = Pick<typeof db, "select">;
export const FILE_FIELDS = { reportFileId: "report", manuscriptFileId: "research_manuscript", responseFileId:"research_response", titlePageFileId: "research_title_page", ethicsFileId:"research_ethics", supplementaryFileIds: "research_supplement" } as const;
export function documentRefs(details: Record<string, unknown> | undefined | null) {
  return Object.entries(FILE_FIELDS).flatMap(([field, purpose]) => {
    const value = details?.[field];
    return (Array.isArray(value) ? value : typeof value === "string" ? [value] : []).filter((v): v is string => typeof v === "string").map(id => ({ id, purpose }));
  });
}
export async function validateSubmissionFiles(ownerId: string, details: Record<string, unknown>, executor: Executor = db, ready = false) {
  const refs = documentRefs(details); if (!refs.length) return;
  const rows = await executor.select().from(schema.privateFiles).where(inArray(schema.privateFiles.id, refs.map(r => r.id))).for("share");
  for (const ref of refs) {
    const file = rows.find(f => f.id === ref.id);
    if (!file || file.uploadedBy !== ownerId || file.purpose !== ref.purpose || file.deletedAt) throw bad("Choose a file you uploaded for this field.", "files");
    if(ref.purpose==="report"&&isCurrentAuthoring(details)&&file.bytes>REPORT_FILE_MAX_MB*1024*1024)throw bad("Choose a report PDF no larger than 20 MB.","reportFileId");
    if (file.status === "rejected") throw bad(file.rejectionReason || "Replace the rejected file.", "files");
    if (ready && file.status !== "ready") throw conflict("Wait for every file to finish processing before submitting.", "files");
  }
}
/** Identity documents belong only to the applicant and cannot be reused as manuscript files. */
export async function validateApplicationFile(ownerId: string, id: unknown, executor: Executor = db, ready = false, required = false) {
  if (!id) {if(required&&ready)throw bad('Upload your student or institutional ID.','idFileId');return;}
  const [file] = await executor.select().from(schema.privateFiles).where(eq(schema.privateFiles.id, String(id))).for("share");
  if (!file || file.uploadedBy !== ownerId || file.purpose !== "application_id" || file.deletedAt || file.deleteAfter && file.deleteAfter <= new Date()) throw bad("Choose an ID document you uploaded for this application.", "idFileId");
  if(required&&file.bytes>5*1024*1024)throw bad('Choose an ID document up to 5 MB.','idFileId');
  if (file.status === "rejected") throw bad(file.rejectionReason || "Replace the rejected ID document.", "idFileId");
  if (ready && file.status !== "ready") throw conflict("Wait for the ID document to finish its security check before submitting.", "idFileId");
}
/** Optional article application samples never become submission/publication documents. */
export async function validateApplicationWritingSample(ownerId:string,id:unknown,executor:Executor=db,ready=false){
 if(!id)return;
 const [file]=await executor.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,String(id))).for("share");
 if(!file||file.uploadedBy!==ownerId||file.purpose!=="application_writing_sample"||file.deletedAt||file.deleteAfter&&file.deleteAfter<=new Date())throw bad("Choose a writing sample you uploaded for this application.","writingSampleFileId");
 if(file.status==="rejected")throw bad(file.rejectionReason||"Replace or remove the rejected writing sample.","writingSampleFileId");
 if(ready&&file.status!=="ready")throw conflict("Wait for the writing sample to finish its security check, or remove the optional sample before submitting.","writingSampleFileId");
}
export async function readUpload(req: Request, max: number) {
  if (Number(req.headers.get("content-length") || 0) > max) throw new HttpError(413, "too_large", "This file exceeds the size limit.");
  const reader = req.body?.getReader(); if (!reader) throw bad("Choose a file.", "file");
  const chunks: Uint8Array[] = []; let size = 0;
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > max) { await reader.cancel(); throw new HttpError(413, "too_large", "This file exceeds the size limit."); } chunks.push(value); } }
  finally { reader.releaseLock(); }
  const declared=req.headers.get("content-length");
  if(declared!==null&&Number(declared)!==size)throw bad("The file upload was incomplete. Try uploading it again.","file");
  return Buffer.concat(chunks, size);
}
export async function storePrivateFile(req: Request, u: AuthUser, purpose: FilePurpose, name: string) {
  const bytes = await readUpload(req, FILE_RULES[purpose].maxMB * 1024 * 1024);
  return storePrivateFileBytes(bytes,u,purpose,name);
}
/** A bounded upload may be persisted under the caller's fresh authorization transaction. */
export async function storePrivateFileBytes(bytes:Buffer,u:AuthUser,purpose:FilePurpose,name:string,context?:{executor:Pick<typeof db,'insert'>;applicationInfoRequestId:string}) {
  if(purpose==='application_response'&&!context||context&&purpose!=='application_response')throw bad('Use the application request to attach this file.','file');
  const { extension, mime } = checkFileHeader(name, purpose, bytes);
  const id = randomUUID(), sourceKey = `documents/${id}/source.${extension}`, full = path.join(MEDIA_DIR, sourceKey);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes, { flag: "wx", mode: 0o600 });
  try {
    const [row] = await (context?.executor||db).insert(schema.privateFiles).values({ id, uploadedBy: u.id, purpose, originalName: name, mime, bytes: bytes.length, sourceKey, sha256: createHash("sha256").update(bytes).digest("hex"),...context?{applicationInfoRequestId:context.applicationInfoRequestId}:{} }).returning();
    return row;
  } catch (e) { await fs.unlink(full).catch(() => {}); throw e; }
}
/** Only a generated upload whose transaction rolled back may be removed here. */
export async function discardUncommittedDocument(id:string){
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid rollback upload identifier');
 const [row]=await db.select({id:schema.privateFiles.id}).from(schema.privateFiles).where(eq(schema.privateFiles.id,id));
 if(!row)await fs.rm(path.join(MEDIA_DIR,'documents',id),{recursive:true,force:true});
}
export function presentFile(file: PrivateFile, owner = false) {
  const ext = path.extname(file.originalName).toLowerCase(), label = FILE_RULES[file.purpose as FilePurpose]?.label || "Document";
  return { id: file.id, purpose: file.purpose, name: owner ? file.originalName : label + ext, mime: file.mime, bytes: file.bytes, pageCount: file.pageCount, status: file.status, error: file.rejectionReason, authorMetadataWarning: owner && file.authorMetadataWarning, deleteAfter: file.deleteAfter, url: file.status === "ready" ? `/api/v1/files/${file.id}/content` : null };
}
/** References are checked against frozen versions; guessing a UUID never grants document access. */
export async function authorizedFile(u: AuthUser, id: string) {
  const [file] = await db.select().from(schema.privateFiles).where(and(eq(schema.privateFiles.id, id), isNull(schema.privateFiles.deletedAt)));
  if (!file || file.deleteAfter && file.deleteAfter <= new Date()) throw notFound();
  if(file.purpose.startsWith("research_")||file.purpose==="review_annotation")await requireResearchWorkspace(u);
  if (file.purpose === "inbox_attachment") throw notFound();
  if(file.purpose==='application_response'){
    if(!file.applicationInfoRequestId)throw notFound();
    const [reference]=await db.select({application:schema.contributorApplications,request:schema.applicationInfoRequests}).from(schema.applicationInfoRequests).innerJoin(schema.contributorApplications,eq(schema.contributorApplications.id,schema.applicationInfoRequests.applicationId)).where(eq(schema.applicationInfoRequests.id,file.applicationInfoRequestId));
    if(!reference||reference.application.userId!==file.uploadedBy)throw notFound();
    if(reference.application.track==='research')await (await import('./research-module')).requireResearchEnabled();
    if(file.uploadedBy===u.id)return {file,owner:true};
    if(u.mfaRequired&&!u.mfaEnabled||!u.permissions.has('applications.view')||u.permissions.has('research.review')||reference.request.replyFileId!==file.id)throw notFound();
    return {file,owner:false};
  }
  if(file.purpose === "publication_update") {
    if(u.mfaRequired&&!u.mfaEnabled)throw notFound();
    const {canReadUpdateAttachment}=await import('./publication-updates');
    if(!await canReadUpdateAttachment(u,file))throw notFound();
    return {file,owner:file.uploadedBy===u.id};
  }
  if (file.uploadedBy === u.id) return { file, owner: true };
  if (u.mfaRequired && !u.mfaEnabled) throw notFound();
  if (file.purpose === "application_id") {
    if (u.permissions.has("applications.view") && !u.permissions.has("research.review")) {
      const [application] = await db.select({ id: schema.contributorApplications.id }).from(schema.contributorApplications).where(sql`${schema.contributorApplications.details}->>'idFileId' = ${id}`).limit(1);
      if (application) return { file, owner: false };
    }
    throw notFound();
  }
  if(file.purpose==="application_writing_sample"){
    if(u.permissions.has("applications.view")&&!u.permissions.has("research.review")&&file.uploadedBy){
      const [application]=await db.select({id:schema.contributorApplications.id}).from(schema.contributorApplications).where(and(eq(schema.contributorApplications.track,"article"),eq(schema.contributorApplications.userId,file.uploadedBy),sql`${schema.contributorApplications.details}->>'writingSampleFileId' = ${id}`)).limit(1);
      if(application)return {file,owner:false};
    }
    throw notFound();
  }
  if(file.purpose==='report'&&await (await import('./report-files')).canReadReportEdition(u,id))return {file,owner:false};
  const refs = await db.select({ s: schema.submissions, v: schema.submissionVersions }).from(schema.submissionVersions)
    .innerJoin(schema.submissions, eq(schema.submissions.id, schema.submissionVersions.submissionId))
    .where(sql`${schema.submissionVersions.metadata}->'details'->>'reportFileId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'manuscriptFileId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'responseFileId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'titlePageFileId' = ${id} OR ${schema.submissionVersions.metadata}->'details'->>'ethicsFileId' = ${id} OR (${schema.submissionVersions.metadata}->'details'->'supplementaryFileIds') ? ${id}`);
  for (const { s } of refs) {
    if(s.status==="removed_ban"&&!isSuperAdmin(u))continue;
    if (canReadAll(u, s.type) && (!["research_title_page","research_ethics"].includes(file.purpose) || u.permissions.has("research.see_identities"))) return { file, owner: false };
  }
  if(file.purpose==="report"&&u.permissions.has("submission.own")){
    const invitations=await db.select({submissionId:schema.coauthorInvitations.submissionId}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.submissions.authorId)).where(and(eq(schema.coauthorInvitations.userId,u.id),inArray(schema.coauthorInvitations.status,["pending","accepted","declined"]),eq(schema.users.status,"active")));
    if(refs.some(({s,v})=>["Report","OSINT report"].includes(s.type)&&!["removed_ban","deleted","rejected"].includes(s.status)&&v.version===s.currentVersion&&s.details.reportFileId===id&&invitations.some(i=>i.submissionId===s.id)))return {file,owner:false};
  }
  if (["research_manuscript", "research_supplement", "research_response"].includes(file.purpose) && u.permissions.has("review.perform")) {
    const assignments = await db.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.reviewerId, u.id), inArray(schema.reviewAssignments.status, ["invited", "accepted", "submitted"])));
    for(const assignment of assignments){
      const reference=refs.find(({s,v})=>s.id===assignment.submissionId&&v.version===assignment.version&&PEER_REVIEWED.has(s.type)&&reviewAvailability(assignment,s).canOpen&&s.authorId!==u.id&&!isCoauthor(s.details,u.email,u.id)&&!isCoauthor(v.metadata?.details as Record<string,unknown>,u.email,u.id));
      if(reference&&await eligibleResearchReviewer(db,u.id,reference.s,assignment.version,assignment.slot))return {file,owner:false};
    }
  }
  if (file.purpose === "review_annotation") {
    const refs = await db.select({ a: schema.reviewAssignments, s: schema.submissions }).from(schema.reviewAssignments).innerJoin(schema.submissions, eq(schema.submissions.id, schema.reviewAssignments.submissionId)).where(eq(schema.reviewAssignments.annotatedFileId, id));
    if (refs.some(({ a, s }) => (s.status!=="removed_ban"||isSuperAdmin(u)) && a.status === "submitted" && (s.authorId === u.id || canReadAll(u, s.type)))) return { file, owner: false };
  }
  throw notFound();
}
export async function reviewFiles(metadata: Record<string, unknown> | null | undefined) {
  const refs = documentRefs(metadata?.details as Record<string, unknown>).filter(r => ["research_manuscript", "research_supplement", "research_response"].includes(r.purpose));
  if (!refs.length) return [];
  const files = await db.select().from(schema.privateFiles).where(and(inArray(schema.privateFiles.id, refs.map(r => r.id)), eq(schema.privateFiles.status, "ready"), isNull(schema.privateFiles.deletedAt)));
  return files.filter(f => refs.some(r => r.id === f.id && r.purpose === f.purpose)).map(f => presentFile(f));
}
let scanning = false;
export async function processPrivateFiles(max = 3) {
  if (scanning || !process.env.CLAMD_HOST) return;
  scanning = true;
  try {
    for (let n = 0; n < max; n++) {
      const file = await db.transaction(async tx => {
        const [row] = await tx.select().from(schema.privateFiles).where(and(eq(schema.privateFiles.status, "processing"), isNull(schema.privateFiles.deletedAt), lt(schema.privateFiles.nextScanAt, new Date()), or(isNull(schema.privateFiles.scanLeaseUntil), lt(schema.privateFiles.scanLeaseUntil, new Date())))).orderBy(asc(schema.privateFiles.createdAt)).limit(1).for("update", { skipLocked: true });
        if (!row) return null;
        await tx.update(schema.privateFiles).set({ scanLeaseUntil: new Date(Date.now() + 120_000), scanAttempts: row.scanAttempts + 1 }).where(eq(schema.privateFiles.id, row.id));
        return row;
      });
      if (!file) break;
      try {
        const bytes = await fs.readFile(path.join(MEDIA_DIR, file.sourceKey));
        if (createHash("sha256").update(bytes).digest("hex") !== file.sha256) throw bad("The uploaded file failed its integrity check. Upload a new copy.");
        if (await scanDocument(bytes) !== "clean") throw bad("This file did not pass its security scan. Upload a clean copy.");
        const [owner] = file.uploadedBy ? await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, file.uploadedBy)) : [];
        const ext = path.extname(file.originalName).slice(1).toLowerCase();
        const prepared = await prepareDocument(bytes, ext, file.purpose as FilePurpose, owner?.name || "");
        const storageKey = `documents/${file.id}/view.${ext}`;
        await fs.writeFile(path.join(MEDIA_DIR, storageKey), prepared.bytes, { mode: 0o600 });
        await db.update(schema.privateFiles).set({ status: "ready", storageKey, bytes: prepared.bytes.length, pageCount: prepared.pageCount, authorMetadataWarning: prepared.authorMetadataWarning, scannedAt: new Date(), scanLeaseUntil: null }).where(and(eq(schema.privateFiles.id, file.id), isNull(schema.privateFiles.deletedAt)));
      } catch (e) {
        if (e instanceof HttpError && e.status === 400) await db.update(schema.privateFiles).set({ status: "rejected", rejectionReason: e.message, scanLeaseUntil: null }).where(eq(schema.privateFiles.id, file.id));
        else {
          await db.update(schema.privateFiles).set({ scanLeaseUntil: null, nextScanAt: new Date(Date.now() + Math.min(3600, 30 * 2 ** Math.min(file.scanAttempts, 7)) * 1000) }).where(eq(schema.privateFiles.id, file.id));
          if (!(e instanceof ScanUnavailable)) console.warn("[private files] document processing failed; retry scheduled");
        }
      }
    }
  } finally { scanning = false; }
}

export const referencedDocument = (id: string | typeof schema.privateFiles.id) => sql`exists (
  select 1 from submission_versions where metadata->'details'->>'reportFileId' = ${id}::text or metadata->'details'->>'manuscriptFileId' = ${id}::text or metadata->'details'->>'responseFileId' = ${id}::text or metadata->'details'->>'titlePageFileId' = ${id}::text or metadata->'details'->>'ethicsFileId' = ${id}::text or (metadata->'details'->'supplementaryFileIds') ? ${id}::text
) or exists (
  select 1 from submissions where details->>'reportFileId' = ${id}::text or details->>'manuscriptFileId' = ${id}::text or details->>'responseFileId' = ${id}::text or details->>'titlePageFileId' = ${id}::text or details->>'ethicsFileId' = ${id}::text or (details->'supplementaryFileIds') ? ${id}::text
) or exists (select 1 from review_assignments where annotated_file_id = ${id}::uuid)
  or exists (select 1 from posts where publication->'files' @> jsonb_build_array(jsonb_build_object('id',${id}::text)) or live->'publication'->'files' @> jsonb_build_array(jsonb_build_object('id',${id}::text)))
  or exists (select 1 from contributor_applications where details->>'idFileId' = ${id}::text or details->>'writingSampleFileId' = ${id}::text)
  or exists (select 1 from application_info_requests where reply_file_id = ${id}::uuid)
  or exists (select 1 from inbox_threads where attachment_id = ${id}::uuid)
  or exists (select 1 from publication_update_requests where attachment_id = ${id}::uuid)
  or exists (select 1 from post_revisions where publication->'files' @> jsonb_build_array(jsonb_build_object('id',${id}::text)))`;

/** Lock applications before files, matching application-save/decision lock order. */
async function expireApplicationFiles() {
  const due = await db.select({id:schema.privateFiles.id}).from(schema.privateFiles).where(and(eq(schema.privateFiles.purpose,"application_id"),lte(schema.privateFiles.deleteAfter,new Date()))).orderBy(asc(schema.privateFiles.deleteAfter)).limit(200);
  const expired:string[]=[];
  for (const {id} of due) {
    const marked = await db.transaction(async tx => {
      await tx.select({id:schema.contributorApplications.id}).from(schema.contributorApplications).where(sql`${schema.contributorApplications.details}->>'idFileId' = ${id}`).orderBy(asc(schema.contributorApplications.id)).for("update");
      const [file]=await tx.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,id)).for("update");
      if (!file || file.purpose!=="application_id" || !file.deleteAfter || file.deleteAfter>new Date()) return false;
      await tx.update(schema.contributorApplications).set({details:sql`(${schema.contributorApplications.details} - 'idFileId') || jsonb_build_object('idDocumentRemovedAt', now())`,version:sql`${schema.contributorApplications.version} + 1`,updatedAt:new Date()}).where(sql`${schema.contributorApplications.details}->>'idFileId' = ${id}`);
      if (!file.deletedAt) await appendAudit(null,{action:"document.retention_expired",targetType:"private_file",targetId:id,after:{purpose:"application_id"}},tx);
      await tx.update(schema.privateFiles).set({deletedAt:new Date()}).where(eq(schema.privateFiles.id,id));
      return true;
    });
    if (marked) expired.push(id);
  }
  return expired;
}

/** Reply attachments use the same application-before-file lock order as replies and decisions. */
export async function expireApplicationResponseFiles(){
 const due=await db.select({id:schema.privateFiles.id,requestId:schema.privateFiles.applicationInfoRequestId}).from(schema.privateFiles).where(and(eq(schema.privateFiles.purpose,'application_response'),lte(schema.privateFiles.deleteAfter,new Date()))).orderBy(asc(schema.privateFiles.deleteAfter)).limit(200),expired:string[]=[];
 for(const candidate of due){
  const marked=await db.transaction(async tx=>{
   const [context]=candidate.requestId?await tx.select({applicationId:schema.applicationInfoRequests.applicationId}).from(schema.applicationInfoRequests).where(eq(schema.applicationInfoRequests.id,candidate.requestId)):[];
   if(context){
    await tx.select({id:schema.contributorApplications.id}).from(schema.contributorApplications).where(eq(schema.contributorApplications.id,context.applicationId)).for('update');
    await tx.select({id:schema.applicationInfoRequests.id}).from(schema.applicationInfoRequests).where(eq(schema.applicationInfoRequests.applicationId,context.applicationId)).orderBy(asc(schema.applicationInfoRequests.id)).for('update');
   }
   const [file]=await tx.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,candidate.id)).for('update');
   if(!file||file.purpose!=='application_response'||!file.deleteAfter||file.deleteAfter>new Date())return false;
   const cleared=await tx.update(schema.applicationInfoRequests).set({replyFileId:null}).where(eq(schema.applicationInfoRequests.replyFileId,file.id)).returning({applicationId:schema.applicationInfoRequests.applicationId});
   if(cleared.length)await tx.update(schema.contributorApplications).set({version:sql`${schema.contributorApplications.version}+1`,updatedAt:new Date()}).where(inArray(schema.contributorApplications.id,[...new Set(cleared.map(r=>r.applicationId))]));
   if(!file.deletedAt)await appendAudit(null,{action:'document.retention_expired',targetType:'private_file',targetId:file.id,after:{purpose:'application_response'}},tx);
   await tx.update(schema.privateFiles).set({deletedAt:new Date()}).where(eq(schema.privateFiles.id,file.id));return true;
  });
  if(marked)expired.push(candidate.id);
 }
 return expired;
}

/** Unattached uploads expire after seven days; application documents become inaccessible at their deadline and are purged by this daily job. */
export async function purgeUnusedPrivateFiles() {
  const cutoff = new Date(Date.now() - 7 * 86400000);
  const expired = [...await expireApplicationFiles(),...await expireApplicationResponseFiles()];
  const marked = await db.transaction(async tx => {
    const candidates = await tx.select().from(schema.privateFiles).where(and(or(lt(schema.privateFiles.createdAt, cutoff), sql`${schema.privateFiles.deletedAt} is not null`), sql`not (${referencedDocument(schema.privateFiles.id)})`)).orderBy(asc(schema.privateFiles.createdAt)).limit(200).for("update", { skipLocked: true });
    const ids: string[] = [];
    for (const file of candidates) {
      // A new statement after acquiring the file lock sees saves that committed while we waited.
      const referenced = await tx.execute(sql`select 1 where ${referencedDocument(file.id)}`);
      if (referenced.rows.length) continue;
      await tx.update(schema.privateFiles).set({ deletedAt: new Date() }).where(eq(schema.privateFiles.id, file.id)); ids.push(file.id);
    }
    return ids;
  });
  let removed = 0;
  for (const id of new Set([...expired, ...marked])) {
    try {
      await fs.rm(path.join(MEDIA_DIR, "documents", id), { recursive: true, force: true });
      await db.delete(schema.privateFiles).where(and(eq(schema.privateFiles.id, id), sql`${schema.privateFiles.deletedAt} is not null`)); removed++;
    } catch { console.warn("[private files] cleanup will retry on the next retention run"); }
  }
  return removed;
}

/** Explicit editorial hard deletion only marks exclusively unreferenced documents.
 * The existing daily file cleanup retries failures; shared editions remain retained. */
export async function markUnreferencedDocuments(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],ids:string[]){
 const unique=[...new Set(ids)].sort();if(!unique.length)return [];
 const rows=await tx.select({id:schema.privateFiles.id}).from(schema.privateFiles).where(inArray(schema.privateFiles.id,unique)).orderBy(asc(schema.privateFiles.id)).for('update');const marked:string[]=[];
 for(const row of rows){const used=await tx.execute(sql`select 1 where ${referencedDocument(row.id)}`);if(used.rows.length)continue;await tx.update(schema.privateFiles).set({deletedAt:new Date()}).where(eq(schema.privateFiles.id,row.id));marked.push(row.id);}return marked;
}
export async function purgeMarkedDocuments(ids: string[]) {
  let removed = 0;
  for (const id of [...new Set(ids)].sort()) {
    if (!/^[a-f0-9-]{36}$/.test(id)) continue;
    try {
      removed += await db.transaction(async tx => {
        const [file] = await tx.select({ id: schema.privateFiles.id }).from(schema.privateFiles)
          .where(and(eq(schema.privateFiles.id, id), sql`${schema.privateFiles.deletedAt} is not null`)).for("update");
        if (!file) return 0;
        const [reference] = await tx.select({ referenced: referencedDocument(schema.privateFiles.id) })
          .from(schema.privateFiles).where(eq(schema.privateFiles.id, id));
        if (!reference || reference.referenced) return 0;
        // Keep the row locked through file removal. Upload/attachment claims also lock this
        // row and reject deleted files, so another editor cannot revive a removed document.
        await fs.rm(path.join(MEDIA_DIR, "documents", id), { recursive: true, force: true });
        const deleted = await tx.delete(schema.privateFiles).where(and(eq(schema.privateFiles.id, id),
          sql`${schema.privateFiles.deletedAt} is not null`, sql`not (${referencedDocument(schema.privateFiles.id)})`))
          .returning({ id: schema.privateFiles.id });
        return deleted.length;
      });
    } catch {
      // The already-marked row remains for the ordinary retention retry.
      console.warn("[private files] explicit removal queued for retention retry");
    }
  }
  return removed;
}
