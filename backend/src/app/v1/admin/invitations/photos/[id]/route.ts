import {z} from 'zod';
import {api} from '@/server/route';
import {notFound} from '@/server/http';
import {invitationPhoto,photoBytes} from '@/server/profile-photos';
export const GET=api<{id:string}>(async(req,{params})=>{
 const id=z.uuid().parse(params.id),photo=await invitationPhoto(req,id),bytes=await photoBytes(photo);if(!bytes)throw notFound();await invitationPhoto(req,id);
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':photo.mime,'Content-Length':String(bytes.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}});
});
