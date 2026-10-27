import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { api } from "@/server/route";
import { notFound } from "@/server/http";
import {publicResearchPdf,pdfResponse} from "@/server/publisher-pdf";
import {publicDocument} from "@/server/report-files";
import {documentPath} from "@/server/report-cover";

/** A private file is public only while a live publication explicitly references its viewing copy. */
export const GET=api<{id:string}>(async(_req,{params})=>{
  const id=z.uuid().parse(params.id);
  const {post,file}=await publicDocument(id);
  if(file.purpose==="research_manuscript")return pdfResponse((await publicResearchPdf(post)).bytes);
  const bytes=await fs.readFile(documentPath(file)).catch(()=>null);if(!bytes)throw notFound();
  const fresh=await publicDocument(id);if(fresh.file.storageKey!==file.storageKey)throw notFound();
  const extension=path.extname(file.storageKey!).replace(/[^.a-z0-9]/g,"");
  return new Response(new Uint8Array(bytes),{headers:{"Content-Type":file.mime,"Content-Length":String(bytes.length),"Content-Disposition":`attachment; filename="psf-publication${extension}"`,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox; default-src 'none'","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}});
});
