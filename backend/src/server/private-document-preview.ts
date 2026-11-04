import {audit} from "./audit";
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import sharp from 'sharp';
import {MEDIA_DIR} from './media';
import {HttpError,bad,conflict,notFound} from './http';
import {requireUser} from './session';
import {authorizedFile} from './private-files';
import {limit} from './rate-limit';
const execute=promisify(execFile);let active=0;
/** Raster pages support inspection without granting access to the source document. */
export async function privateDocumentPreview(req:Request,id:string,page:number){
 const actor=await requireUser(req),{file}=await authorizedFile(actor,id);
 if(file.mime!=='application/pdf'&&!file.mime.startsWith('image/'))throw notFound();
 if(file.status!=='ready'||!file.storageKey)throw conflict('The document is not ready to view.');
 if(page>(file.pageCount||1))throw bad('This page does not exist.','page');
 await limit((file.purpose==='application_id'?'identity-preview:':'document-preview:')+actor.id,60,60);
 if(active>=2)throw new HttpError(503,'preview_busy','Document preview is busy. Please try again.');
 active++;
 try{
  const full=path.resolve(MEDIA_DIR,file.storageKey);if(!full.startsWith(path.resolve(MEDIA_DIR)+path.sep))throw notFound();
  const source=await fs.readFile(full).catch(()=>null);if(!source)throw notFound();
  let output:Buffer;
  if(file.mime==='application/pdf'){
   try{const result=await execute(process.env.PDFTOPPM_BIN||'pdftoppm',['-png','-singlefile','-f',String(page),'-l',String(page),'-scale-to','1800',full],{encoding:'buffer',timeout:20000,maxBuffer:16*1024*1024,killSignal:'SIGKILL'});output=result.stdout;}
   catch{throw new HttpError(503,'preview_unavailable','The document preview could not be prepared. Please try again.');}
  }else output=await sharp(source,{limitInputPixels:50000000}).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).png().toBuffer();
  const fresh=await requireUser(req),current=await authorizedFile(fresh,id);
  if(current.file.purpose!==file.purpose||current.file.status!=='ready'||current.file.storageKey!==file.storageKey||current.file.mime!==file.mime)throw notFound();
  if(file.purpose==='application_id')await audit(req,fresh,"document.identity_previewed",{type:"private_file",id},undefined,{page});
  if(file.purpose==='application_response')await audit(req,fresh,"document.application_reply_previewed",{type:"private_file",id},undefined,{page});
  return new Response(new Uint8Array(output),{headers:{'Content-Type':'image/png','Content-Length':String(output.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, noarchive','Content-Disposition':'inline; filename="document-preview.png"'}});
 }finally{active--;}
}
