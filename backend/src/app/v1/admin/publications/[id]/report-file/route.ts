import {z} from 'zod';
import {eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {lockRoleManagement} from '@/server/role-management';
import {assertPublicationAccess} from '@/server/publication-access';
import {storePrivateFile,presentFile} from '@/server/private-files';
import {bad,notFound,ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {audit} from '@/server/audit';
export const POST=api<{id:string}>(async(req,{params})=>{
 const id=z.uuid().parse(params.id);
 const access=async()=>db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,await requireUser(req,'reports.edit_any'),'reports.edit_any');
  const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('share');
  if(!post)throw notFound();
  const {family}=await assertPublicationAccess(tx,actor,post,'edit');
  if(family!=='reports'||post.publication?.kind!=='report')throw notFound();return actor;
 });
 const actor=await access();await limit('report-upload:'+actor.id,30,3600);
 let name:string;try{name=decodeURIComponent(req.headers.get('x-file-name')||'');}catch{throw bad('Invalid filename.');}
 name=name.replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,200);if(!name)throw bad('Choose a report PDF.');
 const file=await storePrivateFile(req,actor,'report',name);
 try{const current=await access();await audit(req,current,'report.file_uploaded',{type:'post',id},undefined,{fileId:file.id,bytes:file.bytes});}
 catch(e){await db.update(schema.privateFiles).set({deletedAt:new Date()}).where(eq(schema.privateFiles.id,file.id));throw e;}
 return ok({file:presentFile(file,true)},{status:201});
});
