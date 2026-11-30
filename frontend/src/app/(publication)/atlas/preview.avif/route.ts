import sharp from "sharp";
import {api} from "@/lib/api";
import {coveragePreviewSvg} from "@/lib/coverage-preview";

export const dynamic="force-dynamic";

const widths=new Map([["480",480],["640",640],["800",800]]);
const encodedPreviews=new Map<number,{svg:string;payload:Promise<Buffer>}>();

export async function GET(request:Request){
 const width=widths.get(new URL(request.url).searchParams.get("size")||"")??480;
 const svg=coveragePreviewSvg(await api.coverage());
 // One bounded entry per size. Resolve public coverage before comparing the artwork.
 let entry=encodedPreviews.get(width);
 if(entry?.svg!==svg){
  entry={svg,payload:sharp(Buffer.from(svg)).flatten({background:"#060b16"})
   .resize(width,width).avif({quality:48,effort:3}).toBuffer()};
  encodedPreviews.set(width,entry);
 }
 try{
  return new Response(new Uint8Array(await entry.payload),{headers:{
   "Content-Type":"image/avif","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
  }});
 }catch(error){
  if(encodedPreviews.get(width)===entry)encodedPreviews.delete(width);
  throw error;
 }
}
