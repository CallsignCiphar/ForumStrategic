import {eq,isNull,or,sql,and} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {notFound} from '@/server/http';
import {lockRoleManagement} from '@/server/role-management';
import {photoBytes} from '@/server/profile-photos';
export const GET=api<{id:string}>(async(req,{params})=>{
 const id=z.uuid().parse(params.id),user=await requireUser(req,'users.view');
 const authorize=()=>db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'users.view');if(actor.permissions.has('research.review'))throw notFound();const [row]=await tx.select({photo:schema.profilePhotos}).from(schema.profiles).innerJoin(schema.profilePhotos,eq(schema.profilePhotos.id,schema.profiles.photoId)).where(and(eq(schema.profiles.userId,id),eq(schema.profilePhotos.userId,id),or(isNull(schema.profilePhotos.expiresAt),sql`${schema.profilePhotos.expiresAt}>now()`)));if(!row)throw notFound();return row.photo;});
 const photo=await authorize(),bytes=await photoBytes(photo);if(!bytes)throw notFound();const latest=await authorize();if(latest.id!==photo.id)throw notFound();
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':photo.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}});
});
