import {audit} from "@/server/audit";
import { z } from "zod";
import { findArticle, toDetail } from "@/lib/content";
import { ensureLive } from "@/lib/live";
import { docMediaRefs, docToBlocks, type RichNode } from "@/lib/richtext";
import { sanitizeBlocks } from "@/lib/sanitize";
import { readablePost } from "@/server/post-access";
import { ok } from "@/server/http";
import { mediaLookup } from "@/server/media";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** The working copy rendered exactly as the public API would send it (drafts included). */
export const GET = api<{ id: string }>(async (req, { params }) => {
  const actor=await requireUser(req, "cms.access");
  const p = await readablePost(actor,z.string().uuid().parse(params.id));
  let blocks;
  if (p.doc) blocks = docToBlocks(p.doc as RichNode, await mediaLookup(docMediaRefs(p.doc as RichNode)),p.publication?.references);
  else { await ensureLive(); const a = findArticle(p.slug); blocks = a ? toDetail(a).blocks : []; }
  blocks = sanitizeBlocks(blocks);
  const fresh=await requireUser(req,"cms.access");await readablePost(fresh,p.id);
  await audit(req,fresh,"cms.previewed",{type:"post",id:p.id});
  return ok({ title: p.title, summary: p.summary, blocks });
});
