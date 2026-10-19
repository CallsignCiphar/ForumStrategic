import {randomUUID,createHash} from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {and,eq,sql} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {adSlot,topicAdvertisingApproved} from "./ads-registry";
import {audit} from "./audit";
import {bad,forbidden,HttpError,notFound} from "./http";
import {MEDIA_DIR} from "./media";
import {readUpload} from "./private-files";
import {scanDocument,ScanUnavailable} from "./file-scanner";
import {lockRoleManagement} from "./role-management";
import type {AuthUser} from "./session";
const types={jpeg:{extension:'jpg',mime:'image/jpeg'},png:{extension:'png',mime:'image/png'},webp:{extension:'webp',mime:'image/webp'},gif:{extension:'gif',mime:'image/gif'}} as const;
export async function uploadAdCreative(req:Request,user:AuthUser){
 const bytes=await readUpload(req,400*1024+20000);let form:FormData;
 try{form=await new Response(new Uint8Array(bytes),{headers:{'Content-Type':req.headers.get('content-type')||''}}).formData();}catch{throw bad('Choose an advertising image.','file');}
 if([...form.keys()].some(k=>!['file','slotKey','variant'].includes(k))||['file','slotKey','variant'].some(k=>form.getAll(k).length!==1))throw bad('Invalid upload fields.');
 const slot=adSlot(z.string().parse(form.get('slotKey'))),variant=z.enum(['desktop','mobile']).parse(form.get('variant')),file=form.get('file');if(!slot)throw bad('Choose an advertising slot.','slotKey');
 const size=variant==='desktop'?slot.desktopSize:slot.mobileSize;if(!size)throw bad('This slot is not displayed on mobile.','variant');
 if(!(file instanceof File)||!file.size||file.size>slot.maxBytes)throw bad(`Choose an image no larger than ${slot.maxBytes/1024} KB.`,'file');
 const input=Buffer.from(await file.arrayBuffer());
 try{if(await scanDocument(input)!=='clean')throw bad('The image did not pass its security check.','file');}catch(error){if(error instanceof ScanUnavailable)throw new HttpError(503,'scanner_unavailable','Image scanning is temporarily unavailable. Please try again.');throw error;}
 let meta;try{meta=await sharp(input,{animated:true,limitInputPixels:70000000}).metadata();}catch{throw bad('Choose a valid JPG, PNG, WebP or GIF image.','file');}
 const type=types[meta.format as keyof typeof types];if(!type)throw bad('Choose a JPG, PNG, WebP or GIF image.','file');
 const frames=meta.pages||1,width=meta.width||0,height=meta.pageHeight||meta.height||0;
 if(meta.orientation&&meta.orientation!==1)throw bad('Export the creative in its intended orientation before uploading.','file');
 if(!([1,2].some(scale=>width===size[0]*scale&&height===size[1]*scale)))throw bad(`Image is ${width} × ${height}. Use exactly ${size[0]} × ${size[1]}, or ${size[0]*2} × ${size[1]*2} pixels.`,'file');
 const delay=meta.delay||[],durationMs=frames>1?delay.reduce((a,b)=>a+b,0):0;
 if(frames>1){
  if(meta.format!=='gif')throw bad('Use GIF for animated creatives.','file');
  if(frames>45||delay.length!==frames||delay.some(d=>d<334)||durationMs>15000)throw bad('For accessibility, GIF animations must run for at most 15 seconds with at least 334 ms between frame changes.','file');
 }
 let pipeline=sharp(input,{animated:frames>1,limitInputPixels:70000000});
 pipeline=meta.format==='jpeg'?pipeline.jpeg({quality:90,mozjpeg:true}):meta.format==='png'?pipeline.png({compressionLevel:9}):meta.format==='webp'?pipeline.webp({quality:90}):pipeline.gif({loop:1,delay:frames>1?delay:undefined});
 const {data,info}=await pipeline.toBuffer({resolveWithObject:true});
 if(data.length>slot.maxBytes)throw bad(`The processed creative exceeds ${slot.maxBytes/1024} KB. Compress it and try again.`,'file');
 const id=randomUUID(),storageKey=`advertising/${id}.${type.extension}`,filename=path.join(MEDIA_DIR,storageKey);let written=false;
 try{return await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,'ads.manage');if(!actor.permissions.has('ads.view'))throw forbidden();
  const [enabled]=await tx.select().from(schema.adSlots).where(and(eq(schema.adSlots.key,slot.key),eq(schema.adSlots.active,true)));if(!enabled)throw bad('This advertising slot is not available.','slotKey');
  await fs.mkdir(path.dirname(filename),{recursive:true});await fs.writeFile(filename,data,{flag:'wx',mode:0o600});written=true;
  const [creative]=await tx.insert(schema.adCreatives).values({id,slotKey:slot.key,variant,storageKey,originalName:file.name.replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,200)||'creative',mime:type.mime,bytes:data.length,width:info.width,height:info.pageHeight||info.height,frames,durationMs,sha256:createHash('sha256').update(data).digest('hex'),uploadedBy:actor.id}).returning();
  await audit(req,actor,'ad.creative_uploaded',{type:'ad_creative',id},undefined,{slotKey:slot.key,variant,bytes:data.length,width:creative.width,height:creative.height,frames},tx);
  return {id,width:creative.width,height:creative.height,bytes:creative.bytes,mime:creative.mime,frames,durationMs,url:`/api/v1/admin/ads/creatives/${id}`};
 });}catch(error){if(written)await fs.unlink(filename).catch(()=>{});throw error;}
}
export async function adCreativeFile(req:Request,id:string,user?:AuthUser){
 return db.transaction(async tx=>{
  if(user)await lockRoleManagement(tx,user,'ads.view');
  const [creative]=await tx.select().from(schema.adCreatives).where(eq(schema.adCreatives.id,id));if(!creative)throw notFound();
  if(!user){if(creative.slotKey==='topic_banner'&&!topicAdvertisingApproved())throw notFound();const result=await tx.execute(sql`select 1 from ad_placement_slides s join ad_placements p on p.id=s.placement_id join ad_campaigns c on c.id=p.campaign_id join ad_slots a on a.key=p.slot_key where (s.desktop_id=${id}::uuid or s.mobile_id=${id}::uuid) and s.removed_at is null and p.removed_at is null and c.state='active' and a.active=true and p.starts_at<=now() and p.ends_at>now() limit 1`);if(!result.rowCount)throw notFound();}
  let data=await fs.readFile(path.join(MEDIA_DIR,creative.storageKey)).catch(()=>null);if(!data)throw notFound();let mime=creative.mime;
  if(new URL(req.url).searchParams.get("still")==="1"&&creative.frames>1){data=await sharp(data,{limitInputPixels:70000000}).png().toBuffer();mime="image/png";}
  return new Response(new Uint8Array(data),{headers:{'Content-Type':mime,'Content-Length':String(data.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; sandbox"}});
 });
}
/** A referenced creative remains available for authorized review; unused uploads expire in seven days. */
export async function purgeUnusedAdCreatives(){return db.transaction(async tx=>{
 await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
 const rows=await tx.select().from(schema.adCreatives).where(sql`${schema.adCreatives.createdAt}<now()-interval '7 days' and not exists(select 1 from ad_placement_slides s where s.desktop_id=${schema.adCreatives.id} or s.mobile_id=${schema.adCreatives.id})`).for('update');
 for(const row of rows){await fs.unlink(path.join(MEDIA_DIR,row.storageKey)).catch(e=>{if(e.code!=='ENOENT')throw e;});await tx.delete(schema.adCreatives).where(eq(schema.adCreatives.id,row.id));}return rows.length;
});}
