import {z} from 'zod';
import {db} from '@/db/client';
import {api} from '@/server/route';
import {getUser} from '@/server/session';
import {notFound} from '@/server/http';
import {publicPhoto} from '@/server/public-profiles';
import {photoBytes,privatePhoto} from '@/server/profile-photos';
export const GET=api<{id:string}>(async(req,{params})=>{
 const id=z.uuid().parse(params.id),actor=await getUser(req);
 const authorize=async()=>{const available=await publicPhoto(id);if(available)return available;if(!actor)throw notFound();return db.transaction(tx=>privatePhoto(tx,actor,id));};
 const photo=await authorize(),bytes=await photoBytes(photo);if(!bytes)throw notFound();await authorize();
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':photo.mime,'Content-Length':String(bytes.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}});
});
