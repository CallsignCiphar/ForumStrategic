import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import sharp from 'sharp';
import {MEDIA_DIR} from './media';
import {HttpError,notFound} from './http';
import type {PrivateFile} from './private-files';
const execute=promisify(execFile);let active=0;
const pending=new Map<string,Promise<Buffer>>();
export function documentPath(file:PrivateFile){
 if(!file.storageKey||!file.storageKey.startsWith(`documents/${file.id}/view.`))throw notFound();
 const full=path.resolve(MEDIA_DIR,file.storageKey),folder=path.resolve(MEDIA_DIR,'documents',file.id)+path.sep;
 if(!full.startsWith(folder))throw notFound();return full;
}
/** Rasterise only the scanned viewing copy; cache bytes without bypassing caller authorisation. */
export async function reportCover(file:PrivateFile){
 if(file.purpose!=='report'||file.status!=='ready'||file.deletedAt||file.mime!=='application/pdf')throw notFound();
 const full=documentPath(file),cache=path.join(path.dirname(full),'report-cover-v1.png');
 const cached=await fs.readFile(cache).catch(()=>null);if(cached)return cached;
 const existing=pending.get(file.id);if(existing)return existing;
 if(active>=2)throw new HttpError(503,'preview_busy','Report preview is busy. Please try again.');
 active++;
 const work=(async()=>{
  try{
   const result=await execute(process.env.PDFTOPPM_BIN||'pdftoppm',['-png','-singlefile','-f','1','-l','1','-scale-to','1754',full],{encoding:'buffer',timeout:20000,maxBuffer:16*1024*1024,killSignal:'SIGKILL'});
   const bytes=await sharp(result.stdout,{limitInputPixels:5000000}).resize(1240,1754,{fit:'contain',background:'#ffffff'}).png().toBuffer();
   // Cleanup may have removed this directory while rasterising. Never recreate expired files.
   await fs.writeFile(cache,bytes,{flag:'wx',mode:0o600}).catch(()=>{});return bytes;
  }catch{throw new HttpError(503,'preview_unavailable','The report cover could not be prepared. Please try again.');}
  finally{active--;pending.delete(file.id);}
 })();pending.set(file.id,work);return work;
}
export function reportCoverResponse(bytes:Buffer,privateView=false){return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/png','Content-Length':String(bytes.length),'Cache-Control':privateView?'private, no-store':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'}});}
