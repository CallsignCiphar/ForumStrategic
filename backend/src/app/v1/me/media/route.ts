import {z} from 'zod';
import {and,desc,eq,ilike,or,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {ok,bad} from '@/server/http';
import {audit} from '@/server/audit';
import {limit} from '@/server/rate-limit';
import {storePreparedImage,removeUncommittedImage,type MediaRow} from '@/server/media';
import {imageUpload} from '@/server/image-upload';
import {lockRoleManagement} from '@/server/role-management';
import {IMAGE_RULES,type ImageRule} from '../../../../../../shared/image-rules';
const kinds=['body','card','cover','infographic','gallery','share','report-cover'] as const;
const present=(m:MediaRow)=>({id:m.id,version:m.version,url:`/api/v1/me/media/${m.id}/file?version=${m.version}`,alt:m.alt,caption:m.caption,credit:m.credit,width:m.width,height:m.height,bytes:m.bytes,name:m.originalName,mime:m.mime,processing:m.processing});
export const GET=api(async req=>{
 const u=await requireUser(req,'submission.create'),q=z.object({kind:z.enum(kinds).optional(),q:z.string().trim().max(100).default(''),page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:z.coerce.number().refine(n=>[25,50,100].includes(n)).default(25)}).parse(Object.fromEntries(new URL(req.url).searchParams)),rule:ImageRule|null=q.kind?IMAGE_RULES[q.kind]:null;
 return db.transaction(async tx=>{
  await lockRoleManagement(tx,u,'submission.create');const m=schema.media,search='%'+q.q.replace(/[\\%_]/g,'\\$&')+'%',where=and(eq(m.uploadedBy,u.id),eq(m.purpose,'content'),q.q?or(ilike(m.alt,search),ilike(m.originalName,search),ilike(m.credit,search)):undefined,rule?and(sql`${m.mime} in (${sql.join(rule.formats.map(f=>sql`${'image/'+f}`),sql`,`)})`,sql`${m.bytes}<=${rule.maxBytes} AND ${m.width}>=${rule.minimum.width} AND ${m.height}>=${rule.minimum.height}`,q.kind==='share'?sql`${m.width}=1200 AND ${m.height}=630`:undefined,rule.ratio?sql`abs(${m.width}*${rule.ratio[1]}-${m.height}*${rule.ratio[0]})<=${Math.max(...rule.ratio)}`:undefined):undefined);
  const [{total}]=await tx.select({total:sql<number>`count(*)::int`}).from(m).where(where),pageCount=Math.max(1,Math.ceil(total/q.pageSize)),page=Math.min(q.page,pageCount);
  const media=await tx.select().from(m).where(where).orderBy(desc(m.createdAt),desc(m.id)).limit(q.pageSize).offset((page-1)*q.pageSize);return ok({media:media.map(present),page,pageCount,pageSize:q.pageSize,total});
 });
});
export const POST=api(async req=>{const u=await requireUser(req,'submission.create');await limit('contributor:media:'+u.id,60,3600);const upload=await imageUpload(req,kinds,'body',{contributorMetadata:true});let stored:MediaRow|undefined;
 try{const result=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,'submission.create');stored=await storePreparedImage(upload.file,upload.prepared,actor.id,upload.meta,{id:upload.uploadId,private:true,executor:tx});if(!stored.replayed)await audit(req,actor,'media.contributor_uploaded',{type:'media',id:stored.id},null,{kind:upload.kind,bytes:stored.bytes},tx);return present(stored);});return ok({media:result},{status:201});}catch(e){await removeUncommittedImage(stored);throw e;}
});
