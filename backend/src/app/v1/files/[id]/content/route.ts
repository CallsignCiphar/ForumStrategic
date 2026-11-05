import {audit} from "@/server/audit";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { conflict, forbidden, notFound } from "@/server/http";
import { authorizedFile, presentFile } from "@/server/private-files";
import { MEDIA_DIR } from "@/server/media";
export const GET = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req), { file, owner } = await authorizedFile(u, z.uuid().parse(params.id));
  if(['application_id','application_response'].includes(file.purpose)&&!owner&&!u.permissions.has('users.edit'))throw forbidden('Application-document downloads require user-edit permission.');
  if (file.status !== "ready" || !file.storageKey) throw conflict(file.status === "rejected" ? "This file was rejected." : "This file is still processing.");
  const bytes = await fs.readFile(path.join(MEDIA_DIR, file.storageKey)).catch(() => null); if (!bytes) throw notFound();
  const current=await requireUser(req),access=await authorizedFile(current,file.id);
  if(['application_id','application_response'].includes(access.file.purpose)&&!access.owner&&!current.permissions.has('users.edit'))throw forbidden('Application-document downloads require user-edit permission.');
  if(access.file.status!=='ready'||access.file.storageKey!==file.storageKey)throw notFound();
  if(file.purpose==='application_id')await audit(req,current,"document.identity_downloaded",{type:"private_file",id:file.id});
  if(file.purpose==='application_response')await audit(req,current,"document.application_reply_downloaded",{type:"private_file",id:file.id});
  const name = presentFile(file, owner).name, mode = file.mime === "application/pdf" || file.mime.startsWith("image/") ? "inline" : "attachment";
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": file.mime, "Content-Length": String(bytes.length), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${mode}; filename="document${path.extname(name).replace(/[^.a-z0-9]/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    "Content-Security-Policy": "sandbox; default-src 'none'", "Referrer-Policy": "no-referrer", "X-Frame-Options": "SAMEORIGIN", "X-Robots-Tag":"noindex, nofollow, noarchive",
  }});
});
