import {requireResearchEnabled,requireResearchWorkspace} from "@/server/research-module";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { z } from "zod";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { bad, forbidden, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { FILE_PURPOSES } from "@/server/document-format";
import { presentFile, storePrivateFile } from "@/server/private-files";
import { audit } from "@/server/audit";
export const POST = api(async req => {
  const u = await requireUser(req, "account.self"), purpose = z.enum(FILE_PURPOSES).parse(req.headers.get("x-upload-purpose"));
  if(purpose==='application_response')throw forbidden("Attach your reply through its current application information request.");
  if (purpose === "publication_update") throw forbidden("Attach update evidence through its publication record.");
  if (purpose === "inbox_attachment") throw forbidden("Use the correction form to attach supporting evidence.");
  const permission = purpose === "report" ? "reports.submit" : purpose === "review_annotation" ? "review.perform" : "research.submit";
  if (u.mfaRequired && !u.mfaEnabled) throw forbidden();
  if (purpose === "application_id"||purpose === "application_writing_sample") {
    if (!u.emailVerified) throw forbidden("Verify your email before uploading an application document.");
    if(purpose==="application_id")await requireResearchEnabled();
    const [application] = await db.select({ id: schema.contributorApplications.id,model:schema.contributorApplications.applicationModel }).from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,u.id),eq(schema.contributorApplications.track,purpose === "application_writing_sample"?"article":"research"),inArray(schema.contributorApplications.status,["draft","returned","withdrawn"])));
    if (!application) throw forbidden(purpose === "application_writing_sample"?"An editable article application is required.":"An editable research application is required.");
    if(purpose==="application_writing_sample"&&application.model==="november_2026")throw forbidden("New writer applications use your statement and publication links, without a writing-sample upload.");
  } else if (!u.permissions.has(permission) && !(purpose === "report" && u.permissions.has("reports.write_direct"))) throw forbidden();
  if(purpose.startsWith("research_")||purpose==="review_annotation")await requireResearchWorkspace(u);
  await limit("private-files:" + u.id, 40, 3600);
  let name: string;
  try { name = decodeURIComponent(req.headers.get("x-file-name") || ""); } catch { throw bad("Invalid filename."); }
  name = name.replace(/[\x00-\x1f\x7f/\\]/g, "_").slice(0, 200);
  if (!name) throw bad("Choose a file.");
  const file = await storePrivateFile(req, u, purpose, name);
  await audit(req, u, "document.uploaded", { type: "private_file", id: file.id }, undefined, { purpose, bytes: file.bytes });
  return ok({ file: presentFile(file, true) }, { status: 201 });
});
