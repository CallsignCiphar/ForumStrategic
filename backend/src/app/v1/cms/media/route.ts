import {IMAGE_RULES,isImageKind,type ImageRule} from "../../../../../../shared/image-rules";
import { and,eq,desc, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { intParam } from "@/lib/http";
import { bad, ok, forbidden } from "@/server/http";
import { mediaUrl, storePreparedImage,removeUncommittedImage,type MediaRow } from "@/server/media";
import {imageUpload} from "@/server/image-upload";
import {lockRoleManagement} from "@/server/role-management";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const GET = api(async (req) => {
  const actor=await requireUser(req);
  const canList=(u:typeof actor)=>u.permissions.has("cms.access")||u.permissions.has("media.manage")||u.permissions.has("articles.edit_any")||u.permissions.has("reports.edit_any")||new URL(req.url).searchParams.get("kind")==="share"&&["articles.publish","reports.publish","research.publish","newsroom.manage"].some(p=>u.permissions.has(p as never));
  if(!canList(actor))throw forbidden();
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 100).replace(/[%_]/g, "\\$&");
  let page = intParam(u.searchParams.get("page"), 1, 1, 500);
  const m = schema.media;
  const kind=u.searchParams.get("kind");if(kind&&!isImageKind(kind))throw bad("Invalid image field.");const rule:ImageRule|null=kind&&isImageKind(kind)?IMAGE_RULES[kind]:null;
  const where = and(eq(m.isPublic,true),eq(m.purpose,"content"),rule?and(sql`${m.mime} in (${sql.join(rule.formats.map(f=>sql`${"image/"+f}`),sql`,`)})`,sql`${m.bytes}<=${rule.maxBytes} AND ${m.width}>=${rule.minimum.width} AND ${m.height}>=${rule.minimum.height}`,rule.ratio?sql`abs(${m.width}*${rule.ratio[1]}-${m.height}*${rule.ratio[0]})<=${Math.max(...rule.ratio)}`:undefined):undefined,q ? or(ilike(m.originalName, `%${q}%`), ilike(m.alt, `%${q}%`), ilike(m.caption, `%${q}%`)) : undefined);
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(m).where(where);
  const pageCount = Math.max(1, Math.ceil(total / 48));
  page = Math.min(page, pageCount);
  const rows = await db.select().from(m).where(where)
    .orderBy(desc(m.createdAt), desc(m.id)).limit(48).offset((page - 1) * 48);
  const current=await db.transaction(tx=>lockRoleManagement(tx,actor,'account.self'));if(!canList(current))throw forbidden();
  return ok({ media: rows.map((r) => ({ id:r.id,version:r.version,url:mediaUrl(r),originalName:r.originalName,mime:r.mime,bytes:r.bytes,width:r.width,height:r.height,alt:r.alt,caption:r.caption,credit:r.credit,createdAt:r.createdAt })), page, pageCount, total, pageSize: 48 });
});

/** Legacy CMS uses the same bounded, scanned image pipeline as the unified workspace. */
export const POST=api(async req=>{const u=await requireUser(req,'media.manage');await limit('media:upload:'+u.id,60,3600);const upload=await imageUpload(req,['body','card','cover','infographic','gallery','share','report-cover'],'body');let stored:MediaRow|undefined;
 try{const row=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,'media.manage');stored=await storePreparedImage(upload.file,upload.prepared,actor.id,upload.meta,{id:upload.uploadId,executor:tx});if(!stored.replayed)await audit(req,actor,'media.uploaded',{type:'media',id:stored.id},null,{kind:upload.kind,bytes:stored.bytes},tx);return stored;});return ok({media:{...row,url:mediaUrl(row)}},{status:201});}catch(e){await removeUncommittedImage(stored);throw e;}
});
